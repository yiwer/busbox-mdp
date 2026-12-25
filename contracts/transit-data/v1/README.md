# Transit Data API 1.0.0 候选联调包

本包提供协议主档的可执行示例。用于验证客户端、适配器和样例，尚未提供在线服务。业务行为见[规范](../../../docs/contracts/transit-data-v1.md)，HTTP 接口及字段见 [OpenAPI](openapi.json)。

## 从正式态开始

1. 读取 [source.json](examples/source.json)。此例的 `stop.update` 可用于 Live 和 W2，`pattern.replaceStops` 仅在工作空间可用。真实提供方可以按权限和能力收窄。
2. 用 [manifest.json](examples/manifest.json) 校验 [第 1 页](examples/page-1.json)和[第 2 页](examples/page-2.json)。校验原始字节，文件必须保留 UTF-8 和 LF。线路 `0001` 先后两次停靠 S12，RS1 和 RS3 分别引用两次停靠。
3. 单独加载 [W2 草稿](examples/workspace-W2/manifest.json)和[变化回执对应的事件](examples/workspace-W2/changes.json)。对照 [请求和响应](examples/exchange.json) 观察两个轨道。`Command[0]` 修正 W2 站名，`Command[1]` 演示如何在 Live 直接改同一站，`Command[2]` 在 W2 保留第二次途经，站序调整不改变 RS3 身份。三个命令分别从所见原快照开始，不能当成一组连续提交。
4. `ChangePage` 中先有 R18 发布再有 R19 日常维护。消费方保留发布目标 P3，不能按最后一条的类型覆盖整个时间段。

## 仅使用文件接入

可单独复制 [examples/readonly](examples/readonly/) 目录。用该目录的 [来源声明](examples/readonly/source.json) 和 [清单](examples/readonly/manifest.json) 校验 [第 1 页](examples/readonly/page-1.json) 与 [第 2 页](examples/readonly/page-2.json)。这个例子复用上面两页的字节，来源 ID 为 `file-a`，命名空间为 `import-2026`。它只提供 Live 完整快照，不提供增量游标或写入。核对授权范围、版本、摘要、数量及引用后才可确认采用。不得借用主样例的写能力或增量入口。

## 跟踪 W2 纠错和撤期

| 顺序 | 样例与检查 |
|---|---|
| 读取 | 从 W2 清单复制 `basis` 六项。核对来源、线网、命名空间、授权范围、快照和源修订，保留原 `context`、`expectedBindingRevision`、站点修订 `expectedRevision` |
| 预演与提交 | 对比 `Command[0]`、`Preview[0]` 和 `Submission[0]` 的原命令和预演依据。`previewDigest` 和 `approvalRef` 仅作结构示例，不能用于真实审批 |
| 发送后超时 | 调用 `GET /transit/v1/sources/city-a/commands/correction-106?namespace=city-a-2026`，命名空间取自原命令。依次读取 `Receipt` 数组，原号从结果未知、已受理到已应用。不得从 pending 回退 unknown，查回执期间不再发送写入 |
| 核对 | 对照 [W2-E4](examples/workspace-W2/changes.json)、[W2-4 清单](examples/workspace-W2/applied/manifest.json)和[结果页](examples/workspace-W2/applied/page-1.json)。S12 的名称和修订已更新，原始读取依据仍指向 W2-3。回执可省略 eventId，始终核对原命令、轨道、结果修订和实际变更。若回执给出 eventId，还须匹配事件 ID |
| 撤期 | 沿 W2-C4 游标接收 [W2-E5](examples/workspace-W2/discarded.json)，核对仅 W2 停止交付。重放事件不重复处理。撤期无需下载已关闭的草稿 |

## 离线校验

在工程根目录使用 Python 3.11 及以上和 `jsonschema` 4.18 至 4.x。OpenAPI 文档规范检查可使用 `openapi-spec-validator` 0.7.2。

```sh
python tools/transit-data/verify.py
python -m openapi_spec_validator contracts/transit-data/v1/openapi.json
```

[校验器](../../../tools/transit-data/verify.py)核对示例结构、页摘要、版本、停靠身份、命令轨道、回执、撤期和增量。还会单独检查读取依据与写入关键字段的必填性、字符串身份和六类写动作，避免仅凭正例漏掉约束放宽。测试采用固定日期，使用本地样例模拟服务端审批与依赖记录，不请求远端或执行写入。真实租户的鉴权、事务、回放、性能及来源联调须另行验收。

更新时先修改 `hbads-busbox` 的规范、OpenAPI、示例和校验器，验证后整体分发到两个应用。禁止在应用目录单独演进字段或枚举。
