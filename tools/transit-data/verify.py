"""Offline contract checks. Run with Python 3.11+ and jsonschema 4.18+."""
from collections import Counter
from copy import deepcopy
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "contracts/transit-data/v1"
EXAMPLES = BASE / "examples"
IDENTITY = ("sourceId", "networkId", "namespace", "scopeRevision")
READ_BASIS = (*IDENTITY, "snapshotId", "sourceRevision")
PREPARED = ("commandId", "expectedBindingRevision", "basis", "context")


def unique_dict(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError(f"duplicate JSON key {k}")
        result[k] = v
    return result


def load(path):
    return json.loads(path.read_bytes(), object_pairs_hook=unique_dict)


def require(condition, message):
    if not condition:
        raise ValueError(message)


API = load(BASE / "openapi.json")
SCHEMAS = API["components"]["schemas"]
EXCHANGE = load(EXAMPLES / "exchange.json")
VALIDATORS = {}
RECEIPT_PARAMS = API["paths"].get("/sources/{sourceId}/commands/{commandId}", {}).get("get", {}).get("parameters", [])


def validate(name, value):
    if name not in VALIDATORS:
        schema = {"components": API["components"], "$ref": f"#/components/schemas/{name}"}
        VALIDATORS[name] = Draft202012Validator(schema, format_checker=FormatChecker())
    errors = list(VALIDATORS[name].iter_errors(value))
    if errors:
        raise ValueError(f"{name} {errors[0].json_path} {errors[0].message}")


def verify_v1_fields(schemas):
    """Positive fixtures cannot detect a field silently becoming optional."""
    def required(name, definition, keys):
        for key in keys:
            require(key in definition.get("required", []) and key in definition.get("properties", {}),
                    f"{name}.{key} must be required")

    for name, keys in {"ReadBasis": READ_BASIS, "Stop": ("stopId",), "Line": ("lineId",),
                       "RoutePattern": ("lineId", "routePatternId"), "RouteStop": ("routeStopId", "stopId")}.items():
        required(name, schemas[name], keys)
        for key in keys:
            require(schemas[name]["properties"][key].get("type") == "string", f"{name}.{key} must be string")
    for name in ("Preview", "Receipt"):
        required(name, schemas[name], PREPARED)
    actions = {"stop.update", "line.update", "pattern.update", "pattern.replaceStops",
               "line.setStatus", "pattern.setStatus"}
    for branch in schemas["Command"]["oneOf"]:
        required("Command", branch, (*PREPARED, "expectedRevision", "mode", "reason", "action", "target", "patch"))
        action = branch["properties"]["action"].get("const")
        require(action in actions, f"unexpected or duplicate Command.action {action}")
        actions.remove(action)
    require(not actions, f"missing Command.action {sorted(actions)}")


def verify_api():
    require(API["info"]["version"] == "1.0.0", "unexpected Transit Data API version")
    verify_v1_fields(SCHEMAS)
    for schema in SCHEMAS.values():
        Draft202012Validator.check_schema(schema)
    op_ids = []
    for path, methods in API["paths"].items():
        for operation in methods.values():
            op_ids.append(operation["operationId"])
            for param in operation["parameters"]:
                if param["in"] == "path":
                    require("{" + param["name"] + "}" in path and param["required"], path)
            for entry in [*operation["responses"].values(), operation.get("requestBody", {})]:
                for media in entry.get("content", {}).values():
                    name = media["schema"]["$ref"].split("/")[-1]
                    require(name in SCHEMAS, name)
                    require(name in EXCHANGE or name in {"Source", "Page", "Manifest"}, name)
    expected = {"describe", "listPlans", "openSnapshot", "readPage", "search",
                "resolve", "changes", "previewChange", "submitChange", "getReceipt"}
    require(set(op_ids) == expected and len(op_ids) == len(expected),
            f"v1 operation drift: missing {sorted(expected - set(op_ids))}, "
            f"unexpected {sorted(set(op_ids) - expected)}, duplicates {[k for k,v in Counter(op_ids).items() if v > 1]}")
    required = {(p["in"], p["name"]) for p in RECEIPT_PARAMS if p.get("required")}
    require({("query", "namespace"), ("path", "sourceId"), ("path", "commandId")} <= required,
            "receipt key must include the original namespace")


def check_receipt_lookup(command, params):
    for item in RECEIPT_PARAMS:
        if item["in"] not in {"query", "path"}:
            continue
        key = item["name"]
        require(key in params and Draft202012Validator(item["schema"]).is_valid(params[key]),
                f"invalid receipt lookup {key}")
        expected = command["commandId"] if key == "commandId" else command["basis"][key]
        require(params[key] == expected, f"wrong original receipt {key}")


def check_submit_response(status, receipt):
    response = API["paths"]["/sources/{sourceId}/commands"]["post"]["responses"][str(status)]
    schema = response["content"]["application/json"]["schema"]
    validator = Draft202012Validator({"components": API["components"], **schema})
    require(validator.is_valid(receipt), f"receipt status in HTTP {status}")


def verify_manifest(manifest, page_bytes, source):
    validate("Source", source)
    require(API["info"]["version"] == source["protocolVersion"], "version drift")
    validate("Manifest", manifest)
    for key in IDENTITY:
        require(manifest[key] == source[key], f"source mismatch {key}")
    require(manifest["context"]["kind"] in source["readContexts"], "unsupported read track")
    require(("changes" in source["features"]) == (manifest["afterCursor"] is not None),
            "cursor capability mismatch")
    require(datetime.fromisoformat(manifest["createdAt"]) <
            datetime.fromisoformat(manifest["expiresAt"]), "expired at issuance")
    require(manifest["coverage"] == "full", "partial snapshot")
    digests = [sha256(data).hexdigest() for data in page_bytes]
    require(digests == manifest["pageDigests"], "page checksum")
    combined = "".join(d + "\n" for d in digests).encode("ascii")
    require(sha256(combined).hexdigest() == manifest["contentDigest"], "manifest checksum")


def index(rows, key):
    result = {row[key]: row for row in rows}
    require(len(result) == len(rows), f"duplicate {key}")
    return result


def verify_graph(manifest, pages):
    for i, page in enumerate(pages, 1):
        validate("Page", page)
        require(page["page"] == i and ("catalog" in page) == (i == 1), "page / catalog")
        for key in ("snapshotId", "sourceRevision"):
            require(page[key] == manifest[key], "mixed snapshot")
    stops = index([row for p in pages for row in p["stops"]], "stopId")
    lines = index([row for p in pages for row in p["lines"]], "lineId")
    patterns = index([row for p in pages for row in p["patterns"]], "routePatternId")
    occurrences = index([r for p in patterns.values() for r in p["stops"]], "routeStopId")
    require({p["lineId"] for p in patterns.values()} == set(lines), "line references")
    require({"stops": len(stops), "lines": len(lines), "patterns": len(patterns),
             "routeStops": len(occurrences)} == manifest["counts"], "counts")
    for p in patterns.values():
        pair = p.get("pairedPatternId")
        if pair is not None:
            require(pair in patterns and pair != p["routePatternId"]
                    and patterns[pair]["lineId"] == p["lineId"]
                    and patterns[pair].get("pairedPatternId") == p["routePatternId"], "pair")
        seen = Counter()
        for seq, rs in enumerate(p["stops"], 1):
            require(rs["stopId"] in stops, "dangling stop")
            seen[rs["stopId"]] += 1
            require((seq, seen[rs["stopId"]]) == (rs["seq"], rs["pass"]), "seq / pass")
    return {"manifest": manifest, "stops": stops, "lines": lines, "patterns": patterns}


def read_snapshot(path, request, source):
    validate("OpenSnapshotRequest", request)
    manifest = load(path / "manifest.json")
    data = [(path / f"page-{i + 1}.json").read_bytes()
            for i in range(len(manifest["pageDigests"]))]
    verify_manifest(manifest, data, source)
    require(request["context"] == manifest["context"], "snapshot track")
    if "atRevision" in request:
        require(request["atRevision"] == manifest["sourceRevision"], "snapshot revision")
    pages = [json.loads(raw, object_pairs_hook=unique_dict) for raw in data]
    return verify_graph(manifest, pages), pages, data


def aggregate(cmd, view):
    target = cmd["target"]
    if "stopId" in target:
        entity = view["stops"].get(target["stopId"])
    else:
        entity = view["lines"].get(target["lineId"])
    require(entity is not None, "missing target")
    return entity


def check_command(cmd, source, binding, view, agent=False):
    validate("Command", cmd)
    require(cmd["expectedBindingRevision"] == binding, "stale binding")
    for key in IDENTITY:
        require(source[key] == view["manifest"][key], f"command source mismatch {key}")
    require(cmd["context"] == view["manifest"]["context"], "wrong command track")
    require(cmd["basis"] == {k: view["manifest"][k] for k in READ_BASIS}, "wrong read basis")
    require(any(w["action"] == cmd["action"] and cmd["context"]["kind"] in w["contexts"]
                and cmd["mode"] in w["modes"] and set(cmd["patch"]) <= set(w["fields"])
                for w in source["writes"]), "unsupported write")
    target = cmd["target"]
    require(cmd["expectedRevision"] == aggregate(cmd, view)["rev"], "stale aggregate revision")
    if "routePatternId" in target:
        pattern = view["patterns"].get(target["routePatternId"])
        require(pattern is not None and pattern["lineId"] == target["lineId"], "wrong pattern")
    if cmd["action"] == "pattern.replaceStops":
        require(not agent or cmd["context"]["kind"] == "workspace", "agent requires workspace")
        old = index(pattern["stops"], "routeStopId")
        rows = cmd["patch"]["stops"]
        new = index([s for s in rows if "clientRef" in s], "clientRef")
        for row in new.values():
            stop = view["stops"].get(row["stopId"])
            require(stop is not None and stop["status"] == "active", "invalid new stop")
        existing = index([s for s in rows if "routeStopId" in s], "routeStopId")
        for key, row in existing.items():
            require(key in old and row["stopId"] == old[key]["stopId"], "reused occurrence")


def check_current(cmd, current, original_dependencies, current_dependencies):
    """Simulate the provider's dependency check, not a global Live revision lock."""
    manifest = current["manifest"]
    require(cmd["context"] == manifest["context"], "closed or changed track")
    require(all(cmd["basis"][k] == manifest[k] for k in IDENTITY), "changed access")
    require(cmd["expectedRevision"] == aggregate(cmd, current)["rev"], "changed target")
    require(original_dependencies and original_dependencies == current_dependencies,
            "changed or unverified dependencies")


def verify_submission(submit, command, preview, approval, now):
    validate("Submission", submit)
    validate("Preview", preview)
    require(submit["command"] == command, "changed command")
    for k in ("previewId", "previewDigest"):
        require(submit[k] == preview[k], k)
    require(all(command[k] == preview[k] for k in PREPARED), "preview target")
    require(now < datetime.fromisoformat(preview["expiresAt"]), "expired preview")
    if preview["approvalRequired"]:
        require("approvalRef" in submit and approval is not None, "approval required")
        require(all(approval[k] == submit[k] for k in ("approvalRef", "previewId", "previewDigest")),
                "wrong approval")
        require(now < datetime.fromisoformat(approval["expiresAt"]), "expired approval")


def check_receipts(command, receipts):
    """A lost acknowledgement is investigated under the original ID, never resubmitted."""
    previous = None
    for receipt in receipts:
        validate("Receipt", receipt)
        require(receipt["sourceId"] == command["basis"]["sourceId"]
                and all(receipt[k] == command[k] for k in PREPARED), "wrong receipt")
        if previous is not None:
            require(datetime.fromisoformat(previous["updatedAt"]) <=
                    datetime.fromisoformat(receipt["updatedAt"]), "out of order receipt")
            require(previous["status"] != "pending" or receipt["status"] != "unknown",
                    "accepted command reverted to unknown")
            if previous["status"] in {"applied", "rejected", "conflict"}:
                require(previous == receipt, "changed terminal receipt")
        previous = receipt
    require(previous is not None, "missing receipt")
    return previous


def verify_applied_stop(command, receipt, event, result):
    require(receipt["status"] == "applied" and command["action"] == "stop.update",
            "not an applied stop correction")
    manifest = result["manifest"]
    require(all(manifest[k] == command["basis"][k] for k in IDENTITY), "wrong result source")
    require(event["sourceId"] == receipt["sourceId"] == command["basis"]["sourceId"]
            and ("eventId" not in receipt or event["eventId"] == receipt["eventId"])
            and event.get("commandId") == command["commandId"] == receipt["commandId"]
            and {"kind": "stop", "id": command["target"]["stopId"]} in event["changed"]
            and event["context"] == command["context"] == manifest["context"] == receipt["context"]
            and event["sourceRevision"] == receipt["sourceRevision"] == manifest["sourceRevision"],
            "receipt, event or snapshot mismatch")
    row = aggregate(command, result)
    require(row["rev"] == receipt["resultRevision"]
            and all(row.get(k) == value for k, value in command["patch"].items()),
            "correction not reflected in result")


def check_events(manifest, pages):
    """One authorized feed, starting at the snapshot. Replays do not rewind it."""
    cursor = manifest["afterCursor"]
    require(cursor is not None, "snapshot has no incremental cursor")
    revision = manifest["sourceRevision"]
    context = manifest["context"]
    plan_id = context.get("workspaceId", context.get("planId"))
    closed = False
    accepted = {}
    seen = {}
    triggers = []
    for page in pages:
        validate("ChangePage", page)
        require(page["sourceId"] == manifest["sourceId"], "wrong feed source")
        require(page["scopeRevision"] == manifest["scopeRevision"], "scope changed")
        start = page["fromCursor"]
        if start in accepted:
            require(accepted[start] == page, "changed page on replay")
            continue
        require(start == cursor, "cursor gap")
        if page["nextCursor"] == start:
            require(not page["events"] and not page["hasMore"], "cursor stalled")
            continue
        require(page["nextCursor"] not in accepted, "cursor rewind")
        for event in page["events"]:
            require(event["sourceId"] == manifest["sourceId"], "wrong event source")
            event_id = event["eventId"]
            if event_id in seen:
                require(seen[event_id] == event, "event collision")
                continue
            require(not closed and event["context"] == context, "wrong or closed event track")
            require(revision == event["parentRevision"], "revision gap")
            revision = event["sourceRevision"]
            seen[event_id] = event
            if event["kind"] == "plan.published":
                triggers.append(("published", event["planId"]))
            elif event["kind"] in {"plan.rescheduled", "plan.discarded"}:
                require(event["planId"] == plan_id, "wrong plan identity")
                closed = event["kind"] == "plan.discarded"
                triggers.append(("discarded" if closed else "rescheduled", plan_id))
        accepted[start] = page
        cursor = page["nextCursor"]
    return triggers


def main():
    verify_api()
    source = load(EXAMPLES / "source.json")
    for name, cases in EXCHANGE.items():
        for case in cases:
            validate(name, case)
    live_request, ws_request, _ = EXCHANGE["OpenSnapshotRequest"]
    current, pages, data = read_snapshot(EXAMPLES, live_request, source)
    workspace = EXAMPLES / "workspace-W2"
    draft, ws_pages, _ = read_snapshot(workspace, ws_request, source)
    readonly = EXAMPLES / "readonly"
    file_source = load(readonly / "source.json")
    file_view, file_pages, file_data = read_snapshot(readonly, live_request, file_source)
    file_manifest = file_view["manifest"]
    require(not file_source["writes"] and not file_source["features"]
            and file_source["readContexts"] == ["live"] and file_manifest["afterCursor"] is None,
            "read-only fixture should support just the Live snapshot")
    require(file_data == data and file_manifest["sourceId"] != current["manifest"]["sourceId"],
            "read-only sample must preserve the same two pages under its own source")
    manifest = current["manifest"]
    ws_manifest = draft["manifest"]
    require(manifest["snapshotId"] != ws_manifest["snapshotId"], "snapshot reused")
    require(any(item["context"] == ws_manifest["context"] and item["status"] == "active"
                and item["revision"] == ws_manifest["sourceRevision"]
                for item in EXCHANGE["PlanPage"][0]["items"]), "missing workspace revision")
    ws, live, order = EXCHANGE["Command"]
    check_command(ws, source, "binding-3", draft)
    check_command(order, source, "binding-3", draft, agent=True)
    check_command(live, source, "binding-3", current)
    submit = EXCHANGE["Submission"][0]
    preview = EXCHANGE["Preview"][0]
    now = datetime.fromisoformat("2026-12-24T08:02:00+08:00")
    # Fixed records stand in for the server-side approval and dependency stores.
    approval = {"approvalRef": "approval-106", "previewId": "preview-106",
                "previewDigest": "a" * 64, "expiresAt": "2026-12-24T08:08:00+08:00"}
    require(now < datetime.fromisoformat(preview["expiresAt"]) <=
            datetime.fromisoformat(ws_manifest["expiresAt"]), "preview validity")
    verify_submission(submit, ws, preview, approval, now)
    dependencies = {"parentOrder": ["W1", "W2"], "nameRules": "v1", "affectedStops": ["S12"]}
    check_current(ws, draft, dependencies, dependencies)
    unrelated = deepcopy(current)
    unrelated["manifest"].update(snapshotId="new-live", sourceRevision="new-live-rev")
    unrelated["stops"]["S14"].update(rev="stop-18", name="体育中心")
    live_deps = {"nameRules": "v1", "affectedStops": ["S12"]}
    check_current(live, unrelated, live_deps, live_deps)
    require(ws["context"]["kind"] == "workspace" and live["context"]["kind"] == "live",
            "fixture lost a track")
    original = draft["patterns"][order["target"]["routePatternId"]]["stops"]
    require(order["patch"]["stops"][-1]["routeStopId"] == "RS3"
            and original[-1]["routeStopId"] == "RS3" and original[-1]["pass"] == 2,
            "loop identity")
    ws_feed = load(workspace / "changes.json")
    require(not check_events(ws_manifest, [ws_feed]), "draft triggered release")
    receipts = EXCHANGE["Receipt"]
    lookup = {"sourceId": "city-a", "commandId": "correction-106", "namespace": "city-a-2026"}
    check_receipt_lookup(ws, lookup)
    receipt = check_receipts(ws, receipts)
    require([item["status"] for item in receipts] == ["unknown", "pending", "applied"], "receipt scenario")
    check_submit_response(202, receipts[1])
    check_submit_response(200, receipt)
    updated = ws_feed["events"][0]
    applied, result_pages, _ = read_snapshot(workspace / "applied", {
        "context": receipt["context"], "atRevision": receipt["sourceRevision"]}, source)
    verify_applied_stop(ws, receipt, updated, applied)
    without_event_id = {k: v for k, v in receipt.items() if k != "eventId"}
    check_receipts(ws, [without_event_id])
    verify_applied_stop(ws, without_event_id, updated, applied)
    require(applied["stops"]["S12"]["name"] != current["stops"]["S12"]["name"],
            "workspace change leaked into live")
    discarded = load(workspace / "discarded.json")
    require(check_events(ws_manifest, [ws_feed, discarded, discarded]) == [("discarded", "W2")],
            "discard was lost or executed twice")
    require(check_events(applied["manifest"], [discarded]) == [("discarded", "W2")],
            "discard after resuming at receipt snapshot")
    first, second = EXCHANGE["ChangePage"]
    overlap = dict(second, events=first["events"] + second["events"])
    repeated = dict(first, events=first["events"] * 2)
    for feed in ([first, second], [repeated, second], [first, overlap],
                 [first, first, second, first, second]):
        require(check_events(manifest, feed) == [("published", "P3")], "lost or repeated release")
    both = deepcopy(source)
    both["writes"][-1]["contexts"].append("live")
    direct_order = dict(order, context=live["context"], basis=live["basis"],
                        expectedRevision=current["lines"]["L1"]["rev"])
    check_command(direct_order, both, "binding-3", current)
    live_only = deepcopy(source)
    live_only["writes"][0]["contexts"] = ["live"]
    damaged = deepcopy(pages)
    damaged[-1]["patterns"][0]["stops"][-1]["pass"] = 1
    missing = deepcopy(pages)
    missing[-1]["patterns"][0]["stops"][0]["stopId"] = "absent"
    first_gap = deepcopy(first)
    first_gap["events"][0]["parentRevision"] = "R16"
    gap = deepcopy(second)
    gap["events"][0]["parentRevision"] = "R17"
    collision = deepcopy(second)
    collision["events"][0]["eventId"] = first["events"][0]["eventId"]
    changed = deepcopy(order)
    changed["patch"]["stops"][-1]["stopId"] = "S14"
    foreign = deepcopy(order)
    foreign["patch"]["stops"][-1]["routeStopId"] = "RS6"  # same stop, another pattern
    wrong_pattern = dict(order, target={"lineId": "L1", "routePatternId": "P2"})
    missing_line = dict(order, target={"lineId": "absent", "routePatternId": "P1"})
    wrong_line_rev = dict(order, expectedRevision=current["lines"]["L1"]["rev"])
    wrong_stop_rev = dict(ws, expectedRevision=current["stops"]["S12"]["rev"])
    partial_access = dict(source, scopeRevision="visible-2")
    file_write = dict(live, basis={key: file_manifest[key] for key in READ_BASIS})
    proposals = dict(source, writes=[dict(source["writes"][0], modes=["proposal"])])
    validate("Source", proposals)
    check_command(dict(ws, mode="proposal"), proposals, "binding-3", draft)
    late = deepcopy(ws_feed)
    late.update(fromCursor="W2-C5", nextCursor="W2-C6")
    late["events"][0].update(eventId="late", parentRevision="W2-5", sourceRevision="W2-6")
    mixed = dict(discarded, events=[dict(discarded["events"][0], planId="P3")])
    wrong_plan = dict(discarded, events=[dict(discarded["events"][0],
                      context={"kind": "workspace", "workspaceId": "W3"}, planId="W3")])
    weak_basis = deepcopy(SCHEMAS)
    weak_basis["ReadBasis"]["required"].remove("namespace")
    numeric_id = deepcopy(SCHEMAS)
    numeric_id["Stop"]["properties"]["stopId"]["type"] = "integer"
    fewer_actions = deepcopy(SCHEMAS)
    fewer_actions["Command"]["oneOf"].pop()
    invalid = [
        ("optional original namespace", verify_v1_fields, weak_basis),
        ("numeric stop identity", verify_v1_fields, numeric_id),
        ("removed write operation", verify_v1_fields, fewer_actions),
        ("missing receipt namespace", check_receipt_lookup, ws,
         {k: v for k, v in lookup.items() if k != "namespace"}),
        ("same ID after namespace reset", check_receipt_lookup, ws, dict(lookup, namespace="city-a-2027")),
        ("same ID under different source", check_receipt_lookup, ws, dict(lookup, sourceId="other")),
        ("accepted to unknown", check_receipts, ws,
         [receipts[1], dict(receipts[0], updatedAt="2026-12-24T08:04:59+08:00")]),
        ("wrong optional event ID", verify_applied_stop, ws, dict(receipt, eventId="other"), updated, applied),
        ("wrong command without event ID", verify_applied_stop, ws, without_event_id,
         dict(updated, commandId="other"), applied),
        ("file with incremental cursor", verify_manifest, dict(file_manifest, afterCursor="C17"),
         file_data, file_source),
        ("file under wrong source", verify_manifest, file_manifest, file_data, source),
        ("missing incremental cursor", verify_manifest, dict(manifest, afterCursor=None), data, source),
        ("pending not terminal", check_submit_response, 200, receipts[1]),
        ("applied not pending", check_submit_response, 202, receipt),
        ("reversed receipt order", check_receipts, ws, receipts[::-1]),
        ("stale approval digest", verify_submission, submit, ws, preview,
         dict(approval, previewDigest="b" * 64), now),
        ("stale preview binding", verify_submission, submit, ws,
         dict(preview, expectedBindingRevision="binding-2"), approval, now),
        ("missing read basis", validate, "Command", {k: v for k, v in ws.items() if k != "basis"}),
        ("wrong namespace", check_command, dict(ws, basis=dict(ws["basis"], namespace="other")),
         source, "binding-3", draft),
        ("cross-track snapshot", check_command, dict(ws, basis=live["basis"]), source, "binding-3", draft),
        ("mismatched base revision", check_command, dict(ws, basis=dict(ws["basis"], sourceRevision="W2-1")),
         source, "binding-3", draft),
        ("old target after preview", check_current, ws, applied, dependencies, dependencies),
        ("changed parent order", check_current, ws, draft, dependencies, dict(dependencies, parentOrder=["W2"])),
        ("unverified dependencies", check_current, live, unrelated, live_deps, None),
        ("read-only source write", check_command, file_write, file_source, "binding-3", file_view),
        ("proposal only", check_command, ws, proposals, "binding-3", draft),
        ("missing cursor retention", validate, "Source", dict(source, cursorRetentionHours=0)),
        ("missing receipt retention", validate, "Source", dict(source, receiptRetentionHours=0)),
        ("undeclared plan read", validate, "Source", dict(source, features=["changes"])),
        ("write unavailable track", validate, "Source", dict(source, readContexts=["live", "plan"])),
        ("cross-track preview", verify_submission, submit, ws, dict(preview, basis=live["basis"]), approval, now),
        ("expired preview", verify_submission, submit, ws, dict(preview, expiresAt=now.isoformat()), approval, now),
        ("expired approval", verify_submission, submit, ws, preview, dict(approval, expiresAt=now.isoformat()), now),
        ("wrong approval", verify_submission, dict(submit, approvalRef="approval-99"), ws, preview, approval, now),
        ("wrong receipt", check_receipts, ws, [dict(receipt, basis=live["basis"])]),
        ("unknown with results", validate, "Receipt", dict(receipt, status="unknown")),
        ("changed terminal receipt", check_receipts, ws, [receipt, dict(receipt, resultRevision="changed")]),
        ("wrong result", verify_applied_stop, ws, receipt, updated, draft),
        ("discard wrong target", check_events, ws_manifest, [ws_feed, mixed]),
        ("discard wrong track", check_events, ws_manifest, [ws_feed, wrong_plan]),
        ("discard as deletion", validate, "Event", dict(discarded["events"][0], deleted=updated["changed"])),
        ("late update after discard", check_events, ws_manifest, [ws_feed, discarded, late]),
        ("release from draft", validate, "Event", dict(first["events"][0], context=ws["context"])),
        ("release missing target", validate, "Event", {k: v for k, v in first["events"][0].items() if k != "planId"}),
        ("wrong event track", validate, "Event", dict(updated, context=live["context"])),
        ("missing catalog", validate, "Page", {k: v for k, v in pages[0].items() if k != "catalog"}),
        ("line bbox", validate, "SearchRequest", {"kind": "line", "bbox": {"west": 1, "east": 2, "north": 4, "south": 3}}),
        ("missing context", validate, "Command", {k: v for k, v in ws.items() if k != "context"}),
        ("mixed contexts", validate, "Command", dict(ws, context={"kind": "live", "workspaceId": "W2"})),
        ("plan write", validate, "Command", dict(ws, context={"kind": "plan", "planId": "P3"})),
        ("scope injection", validate, "Command", dict(ws, tenantId="other")),
        ("unknown patch", validate, "Command", dict(ws, patch={"id": "new"})),
        ("missing revision", validate, "Receipt", dict(EXCHANGE["Receipt"][0], status="applied")),
        ("stale binding", check_command, ws, source, "binding-4", draft),
        ("workspace fallback", check_command, ws, live_only, "binding-3", draft),
        ("wrong track", check_command, dict(wrong_stop_rev, basis=live["basis"]), source, "binding-3", current),
        ("stale stop", check_command, wrong_stop_rev, source, "binding-3", draft),
        ("stale line", check_command, wrong_line_rev, source, "binding-3", draft),
        ("wrong pattern", check_command, wrong_pattern, source, "binding-3", draft),
        ("missing line", check_command, missing_line, source, "binding-3", draft),
        ("cross-pattern occurrence", check_command, foreign, source, "binding-3", draft),
        ("command scope", check_command, ws, partial_access, "binding-3", draft),
        ("agent live reorder", check_command, direct_order, both, "binding-3", current, True),
        ("changed context", verify_submission, dict(submit, command=live), ws, preview, approval, now),
        ("missing approval", verify_submission, {k:v for k,v in submit.items() if k != "approvalRef"},
         ws, preview, approval, now),
        ("changed occurrence", check_command, changed, source, "binding-3", draft),
        ("incomplete file", verify_manifest, manifest, data[:-1], source),
        ("partial scope", verify_manifest, dict(manifest, coverage="partial"), data, source),
        ("changed scope", verify_manifest, dict(manifest, scopeRevision="visible-2"), data, source),
        ("wrong pass", verify_graph, manifest, damaged),
        ("dangling stop", verify_graph, manifest, missing),
        ("mixed snapshot", verify_graph, manifest, ws_pages),
        ("wrong start cursor", check_events, manifest, [second]),
        ("first parent", check_events, manifest, [first_gap]),
        ("changed scope mid-feed", check_events, manifest,
         [first, dict(second, scopeRevision="visible-2")]),
        ("cursor gap", check_events, manifest, [first, dict(second, fromCursor="C20")]),
        ("replayed cursor with changed events", check_events, manifest, [first, first_gap]),
        ("cursor rewind", check_events, manifest, [first, dict(second, nextCursor="C17")]),
        ("event collision", check_events, manifest, [first, collision]),
        ("revision gap", check_events, manifest, [first, gap]),
    ]
    for label, fn, *args in invalid:
        try:
            fn(*args)
        except ValueError:
            continue
        raise AssertionError(f"expected rejection: {label}")
    page_count = sum(map(len, (pages, ws_pages, result_pages, file_pages)))
    # Four manifests, two source descriptions, two W2 event pages.
    print(f"OK: {len(API['paths'])} paths, {len(SCHEMAS)} schemas, "
          f"{sum(map(len, EXCHANGE.values())) + 8 + page_count} example payloads, "
          f"{len(invalid)} rejection cases; offline only.")


if __name__ == "__main__":
    main()
