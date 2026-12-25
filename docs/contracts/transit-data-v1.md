# Transit Data API v1　统一站点线路数据接口规范

版本 **1.0.0 候选**，配套产品 v1.1。本文定义提供方与消费方的业务语义。[OpenAPI 3.1.1](../../contracts/transit-data/v1/openapi.json) 定义 HTTP 路径、请求、响应、必填项、枚举、长度和类型。[完整样例](../../contracts/transit-data/v1/examples/)可离线联调。v1 的 MUST、SHOULD、MAY 在下文分别用「必须」「建议」「可」表达。本版本规定目标行为，尚未开通线上端点。

## 1. 接入方和能力分级

**提供方**可以是自有主数据模块，或把上游接口、文件转换为本协议的服务端适配器。**消费方**是制作后端或经授权的其他业务应用。协议不交换站架、排位、模板、用户目录或内部审批凭据。自有源可在进程内实现同一组操作，不绕过授权、并发和审批。站线操作以外的发布、废弃、改期仍由各自拥有者处理。

| 模式 | 一次保存的边界 |
|---|---|
| `MDP-only` | 主数据平台向获准应用供数，独立校验站线，无制作依赖 |
| `joint` | 同库自有源的两个入口共用 Live 和原工作空间。站线命令写原轨道，排牌由本地模块保存。协调器在发布时复核七类增量、审批及影响，同一事务提交 |
| `external` | 写源端、接收固定版本和制作端采用分别记录。源端写成功而本地排牌失败时查原回执，按新快照重新预演排牌。不得宣称源端也已回滚 |

| 能力 | 必须实现 | 使用限制 |
|---|---|---|
| 基础读取 | `describe`、`openSnapshot`、`readPage`，支持 live | 文件适配器可由固定目录提供等价结果。缺失稳定身份、范围不完整或无法确认一致性时仅预览 |
| 查询扩展 | `search`、`resolve` 可分别声明 | 未实现时由制作端对已授权、完整的本地快照建索引 |
| 计划读取 | `listPlans` 和 workspace 或 plan 上下文 | 缺失则只展示正式态，或另行接收经确认的未来文件 |
| 增量 | `changes`、非空的 `afterCursor`、按修订取快照 | 仅推送通知不符合增量能力，回退为完整版本比对 |
| 提案或直写 | 每项声明可写轨道、模式及字段，必须实现 `previewChange`、`submitChange`、`getReceipt` | 无版本检查、幂等或可核验回执的来源禁止直写。只读来源允许本地记录纠错，不虚构源端提案成功 |

`describe` 返回 `sourceId`、`networkId`、身份命名空间 `namespace`、可见范围 `scopeRevision`、时区、坐标系、方位模式、字典及扩展定义修订、身份策略、能力、页大小和各类保留小时数。文件有效期取清单与本地绑定中更严格者。

**消费方先判断能做什么。** 开通权益、主体权限、来源授权和能力声明必须同时满足，配置、预演和提交时分别核对。能力收窄后保留原命令及回执供核对，禁止把准备好的直接写入改成提案，或将工作空间请求转发到 Live。

1. `features` 声明可选操作。`readContexts` 至少含 live。可读 workspace 或 plan 时须提供 `listPlans`，只读 live 的源不声明此能力。声明 `changes` 时游标留存须大于零，快照给出非空游标。
2. `writes=[]` 表示只读。申请写入的动作、轨道、方式及全部字段必须命中**同一条** `(action, contexts, modes, fields)`，且该轨道可读。提供任何写动作都须有正数回执留存期。只有提案能力时，用户明确选择提交建议，来源批准并返回生效结果前不视作已改。
3. 写回无法核实版本、权限、幂等或最终结果时关闭直写。若连建议都无法可靠登记和查询，降至本地记录或按授权导出纠错。缺少上游工作空间不影响本地直接排牌、试排或用已采用线网预制仅换牌目标。Agent 不得拆分批量操作绕过工作空间约束。

## 2. HTTP 约定

基础地址为 `/transit/v1/sources/{sourceId}`。下表均为相对路径。使用 HTTPS、UTF-8、JSON 和 [OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html) 的 [JSON Schema 2020-12](https://json-schema.org/draft/2020-12) 语义。拒绝重复 JSON 键、非有限数、超范围数据及未知写字段。时间戳必须含时区偏移，日期为当地运营日 `YYYY-MM-DD`。时区使用 IANA 名称，日期永远不自动触发发布。

| 方法与路径 | 操作 | 参数与正常结果 |
|---|---|---|
| GET 基础地址 | `describe` | 200 Source，能力随服务端授权范围收窄 |
| GET `/plans` | `listPlans` | 可选 cursor、pageSize。200 PlanPage。列举授权可见方案和空间，按日期、顺序及稳定 ID 分页 |
| POST `/snapshots` | `openSnapshot` | OpenSnapshotRequest，含 context、可选 atRevision 与 pageSize。200 Manifest。无法精确读取旧修订时返回 410 |
| GET `/snapshots/{snapshotId}/pages/{page}` | `readPage` | 页码从 1 起，200 Page。每次重试返回相同字节 |
| POST `/snapshots/{snapshotId}/search` | `search` | kind 选 stop 或 line，可传关键词、站点 bbox 和 cursor。200 SearchPage |
| POST `/snapshots/{snapshotId}/resolve` | `resolve` | items 传 1–100 个类型化 ID，includePassing 控制是否取站点全部途经。200 Resolved |
| GET `/changes?after={cursor}` | `changes` | after 必填，limit 可选。200 ChangePage，after 为排他起点 |
| POST `/change-previews` | `previewChange` | Command。200 Preview，只预演，返回影响、警告、摘要及有效期 |
| POST `/commands` | `submitChange` | Submission。200 返回已登记的终态回执，202 返回 pending 或 unknown。受理前拒绝返回 Problem |
| GET `/commands/{commandId}?namespace={namespace}` | `getReceipt` | 必填查询参数 namespace 取自原命令的 basis.namespace。200 Receipt，按原来源、命名空间和命令 ID 查结果，不重复执行 |

每次 HTTP 请求携带 `X-Request-Id` 和针对目标资源的 Bearer 授权，提交另传 `Idempotency-Key`，其值与 `command.commandId` 相同。凭据由服务端获取。请求体不得指定生效租户、代理身份或权限。资源 ID 和游标只能用于发放它们的租户、来源、可见范围和上下文。跨应用使用受众匹配的委托，禁止将用户会话直接发给第三方，见[认证架构](../../../hbads-busbox/docs/architecture/02-auth-multitenancy-gentenantauth.md)及 [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.10)。

单页默认取 100 与来源上限中的较小值，显式请求 1–500 且不超过来源公布上限，超限报 422。快照页按 stops、lines、patterns 顶层记录总数计算，目录和嵌套停靠不计页大小。查询结果先做全半角兼容检索，站点按名称、方位、ID，线路按名称、编号、ID 稳定排序。bbox 为来源坐标系中的闭合矩形，西≤东、南≤北，仅适用于站点。游标绑定查询条件和版本，nextCursor 为 null 表示列表结束。解析单条线路包含该线全部走向、停靠和对应站点，解析停靠返回所属走向、线路及站点。已授权但缺失的请求键列入 missing，范围外对象不泄露详情。超过响应集合上限时返回 422，改用完整快照，禁止截断。

## 3. 轨道、身份与并发

| 上下文 | 精确请求示例 | 语义 |
|---|---|---|
| 正式态 | `{"kind":"live"}` | 读取当前或所点名的正式修订。明确写入时现行有效，保留日常维护的静默规则 |
| 可编辑空间 | `{"kind":"workspace","workspaceId":"W2"}` | 所在链到 W2 的合并净态，写入只落 W2 增量。必须是已授权的活跃空间 |
| 只读方案 | `{"kind":"plan","planId":"P3"}` | 读取该方案的固定版本。plan 不能作为 direct 或 proposal 的命令目标。可留本地纠错记录，另选获准的可写轨道时须重新预演 |

快照及命令必须显式给出 context。后续操作从快照、游标或命令继承，禁止客户端另传轨道覆盖。`workspaceId` 属于上游，制作端独立排牌空间 ID 不可代入。joint 才共用一个 ID。没有上游草稿能力时，允许本地排牌增量及纠错记录，须等未来线网数据到位才可进行该次线网调整的正式预制。禁止在保存 W2 时改写 Live，即使来源只允许 Live。

对照 [Live 快照](../../contracts/transit-data/v1/examples/manifest.json)与 [W2 快照](../../contracts/transit-data/v1/examples/workspace-W2/manifest.json)，同站 S12 的所见站点修订分别为 `stop-17` 与 `W2-stop-3`。两个轨道共享业务身份，版本令牌不能混用。W2 提交后的[草稿事件](../../contracts/transit-data/v1/examples/workspace-W2/changes.json)推进 W2-3 到 W2-4，不能推进 Live 游标。

**兼容原有直接修改。** 旧 `/api/v2` 的 `track`、查询 `workspaceId` 或 `workspace_id` 及 `baseRev` 由本地适配器解析。保留旧接口约定的缺省 Live 及合法人工直改。显式无效或冲突参数返回 400。新 v1 不继承缺省值。Agent 批量、站序、重排仍强制工作空间，人工按原操作权限执行。轨道关闭、上游重排、绑定切换、版本变化后旧确认均不得改投。详见[双轨迁移与冲突场景](../../../hbads-busbox/docs/architecture/11-transit-master-and-signage.md)。

| 身份或修订 | 作用域与比较方式 |
|---|---|
| `sourceId / networkId / namespace` | 租户服务端登记来源、线网和 ID 命名空间。重置外部编号必须换 namespace 并核对映射 |
| `scopeRevision` | Source、Manifest、ChangePage 必须带当前授权数据范围的不透明标识。范围、可见字段或过滤规则变更时换修订，废止旧游标及审批。即使两次都是 full，范围不同时也禁止从差集推断删除，须重建基线并人工核对 |
| `expectedBindingRevision` | 制作侧在预演、审批、发送与采用前核验的绑定版本。提供方在命令中保留该值，第三方不负责决定本地绑定 |
| `basis`（ReadBasis） | 从原始 Manifest 逐项复制 `sourceId`、`networkId`、`namespace`、`scopeRevision`、`snapshotId`、`sourceRevision`。Command、Preview 和 Receipt 均须携带同一份读取依据、顶层 context 和 expectedBindingRevision |
| `sourceRevision` | 确定来源上下文内一次可重读的完整视图，含所依赖的父链、字典和规则。按相等性比较，禁止推测数值顺序 |
| `rev / expectedRevision` | 实体和所见版本。站点命令比较 Stop.rev，所有线路及走向命令比较 Line.rev。子走向、路径站变化必须使线路令牌变化。自有适配器还校验现有走向级 baseRev |
| `snapshotId` | 不可变读取会话，过期可按相同修订重取，不能偷偷使用最新态 |
| `workspaceId / planId` | 一个运营调整的稳定身份。对外发布事件须给出 planId，所有适配器发布时必须将原 workspaceId 作为 planId。上游 ID 不同则保留二者映射并规范化为同一 ID，无法证明对应关系时禁止自动核销原预制目标。移期不换 ID，同日允许多个目标 |
| `targetVersionId` | 仅由制作端持有。joint 沿用原 UUID，external 将命名空间内的方案映射到本地稳定目标。同一方案预制与发布只映射一次 |

业务 ID 均为区分大小写的非空字符串，含前导零的编号和大整数不得转为 JS Number。路径参数使用 OpenAPI 声明的安全字符集。映射键为租户、来源、namespace、实体类型、外部 ID，内部使用 UUID。跨来源重绑须人工确认，保持历史区间及依据。`stable` 表示来源保障稳定，`mapped` 表示适配器已建立持久映射。多解不能分配一个看似稳定的临时 ID 后直接生产。

### 3.1 旧视图怎样继续编辑

**先找回原视图，再判断本次改动是否仍成立。** 每次预演和首次提交，由适配器依据授权会话和路径查原快照登记，逐项匹配 `basis` 与 `context`，核验主体可用范围、有效绑定和原对象的 `expectedRevision`。服务端用自己的记录校验，调用者不能靠改请求内容选择租户、切换源或扩大范围。分页、查询和回执沿用固定引用。已过期或不足以复核的读取依据不可用于新写入。

| 此后发生了什么 | 处理方式 |
|---|---|
| Live 改了无关站点，当前 S12、名称唯一性、引用与影响未变 | 即使全网 sourceRevision 已前进，能够证明本次依赖不变即可按原目标提交。不得把整张线网的版本作为所有单站动作的写锁 |
| 当前站点已改，或同一线路下有人修改走向或路径站 | 复核所见聚合与当前聚合的修订，返回 `REVISION_CONFLICT` 和可见差异。重新读取、预演、批准 |
| W2 继承的站序、上游顺序、引用或审批影响发生变化 | 对照原快照保存的父链、前序净态和本动作涉及的对象、目录规则及依赖。按原合并规则重算。无关字段可自动合入，相关依赖或影响已变、无法证明等价时返回 `PREVIEW_STALE`，不得覆盖 |
| 原轨道关闭、切源、范围收窄或失去写能力 | 停止发送并显示原目标及可处理的原因。旧授权不可重用。范围变化须先按 §5 重建。仅保留仍获准查看的输入 |
| 原快照过期或只能读旧修订 | 能按原修订重取时生成新快照及新预演。历史版本只用作核对依据，写命令始终在所选可写轨道当前头部执行条件更新。不能复核则返回 410，改由用户重新选定可验证的目标 |

## 4. 字段、类型和业务不变量

OpenAPI 的 required 列表规定必填项。省略字段表示未提供，显式 null 仅出现在允许为空的位置，空数组表示已知无项。来源未提供的能力在 Catalog.unavailableFields 用 `模型.字段` 列出。制作模板引用缺项时显示依赖位置并阻断受影响目标。字段标签按语言取值，逻辑判断依据稳定 code。

| 模型 | 关键字段与校验 |
|---|---|
| Stop | stopId、rev、name、direction、status、extraProperties。directionMode=orientation 使用 east/south/west/north/none/depot，code 模式保留 `"0"`。可带 labels、position、regionId、roadCode、platformTypeCode 和地标/地铁结果 transfers。active 或 disabled，不能为停用站新增停靠 |
| Line | lineId、rev、name、number、status、extraProperties。名称与管理编号分别唯一。companyId 指向目录。fare 按票制、售票制和金额表达，金额为两位小数字符串，自有模型转换为精确十进制。flat 只填下限，tiered 上下限均有且不倒置，free 两者为空。每线至少一个走向 |
| RoutePattern | routePatternId、lineId、rev、name、directionKindCode、patternTypeCode、status 和有序 stops。名称同线唯一。pairedPatternId 同线、非自身、双向互指。线路或走向任一 suspended 则有效状态停运。scheduled 使用升序、不重复的当地 HH:mm，interval 使用间隔说明。首末站显示名未提供时取首末停靠站名 |
| RouteStop | routeStopId、stopId、seq、pass、extraProperties。每次停靠独立 ID。seq 从 1 连续，pass 为此物理站在本走向第几次出现。重排、属性变更保留 ID。换物理站、复制和跨走向粘贴生成新身份，删除前处理可见、隐藏和克隆引用 |
| Catalog | 第 1 页携带完整公司、区划、码表、字段定义、同线唯一规则和缺项清单。引用在整个快照内闭合。地标与换乘由源或适配器按 [ADR-0003](../../../hbads-busbox/docs/adr/0003-spatial-auto-snap-landmarks-no-manual-binding.md) 派生，消费端按走向仲裁一次。坐标系只允许 GCJ-02、WGS-84、BD-09，保留原始坐标，标准化为 GCJ-02 时记转换版本，禁止重复纠偏 |
| FieldDef | 按 stop、line、routeStop 分域，文本、数值、单选、字符串列表分别用 text、number、select、string_list。select 必须给出码表分类。未声明或禁用键不可新写。禁用历史值保留。字典或字段破坏性变化按依赖暂停模板，禁止改写历史 Schema |

形如 `S去 → X → S回` 的环线去掉第一次 S 后，末次 pass 由 2 变成 1，仍是原 routeStopId。只有站名和站序的来源先用原版本、有序邻站及方向唯一还原，歧义交由运营员逐项核对。

## 5. 全量快照、文件包和增量衔接

[只读文件包](../../contracts/transit-data/v1/examples/readonly/)独立提供 source.json、manifest.json 和两份页面文件。此来源只提供 Live 完整快照，`features=[]`、`writes=[]`、`afterCursor=null`，可以据此排牌和制作。接入时用该文件包自己的 Source 检查清单和页面。与其他源的内容摘要相同不能证明身份、授权或写能力相同。

1. 读 [source.json](../../contracts/transit-data/v1/examples/source.json) 并打开指定轨道的快照。来源在同一一致性点生成 [manifest.json](../../contracts/transit-data/v1/examples/manifest.json)，包含范围、修订、坐标系、目录版本、总数、页摘要和该时点后的 afterCursor。文件包使用相同文件名和 `page-1.json` 到 `page-N.json`。没有原生版本的文件由适配器生成批号和摘要，不能宣称上游已发布。
2. N 为 pageDigests 长度，至少一页。对每页 HTTP 内容解压后的原始 UTF-8 字节计算 SHA-256，写为 64 位小写十六进制，包含原有换行，禁止先解析再序列化。按页号把每个摘要加一个 LF 后拼接，对该 ASCII 字节串再计算 SHA-256 得到 contentDigest。该摘要只检验内容一致性，身份和范围由授权及清单绑定校验。
3. 页内 snapshotId、sourceRevision、页号必须匹配。每种实体只出现一次。第 1 页含 Catalog，其余页省略。允许跨页引用。全部下载后复核四类数量、ID、类型和引用。`coverage=partial`、缺页、访问范围变化、来源重置或过期时不得推导删除或切换正式指针。保持上一已采用版本，向用户说明原因。
4. 按租户、来源、命名空间、授权范围和完整 `context` 保存最后接收修订及游标。原子登记本地候选和接收起点，按 afterCursor 衔接 `changes`。无增量能力时 afterCursor 为 null，只能比较同一范围的完整快照。接收与采用分开推进。按历史修订重取时保留该版目录、方位与规则，不得套用现行目录。无法重取或游标过期时重新建基线并补核中间发布。
5. **每条订阅仅接收自身轨道。** 制作端持续跟踪 Live，并给参与制作的各 workspace 或 plan 单独建基线。通过 `listPlans` 对账新增、关闭和遗漏的计划。正式发布在 Live 流中按 planId 找回同一制作目标。不得把 W2 的游标、父修订或排牌空间 ID 用到 Live。流中首个新事件的 parentRevision 必须与该轨道已接收修订相同。只有轨道创建事件可用空父修订，必须先建立该轨道的完整快照才能继续。
6. `ChangePage` 按交付顺序返回。仅无事件且 `hasMore=false` 的空页可保持游标。重复页和重复事件不回退游标。先持久化接收记录，再推进游标，按租户、来源、namespace 和 eventId 去重。同号异内容或同一份重放页内容冲突时报警。父修订不连续时暂停该轨道采用并补拉，禁止通过丢弃中间发布、撤期或改期追平。推送只作为唤醒。
7. changed/deleted 仅用于定位。按 context + sourceRevision 重新取得候选，fullRefresh 为真时重新核对整个范围。删除保留失效映射。采用前复核绑定、基线、时效、冲突、模板依赖、审批和排位，事务内提交采用指针、排牌、审计和制作侧事件。

| 事件种类 | 轨道和必备信息 | 制作动作 |
|---|---|---|
| `live.corrected`、`catalog.changed` | live，修订与受影响对象 | 核对漂移、字典和模板兼容性，禁止仅凭同步自动入池 |
| `workspace.changed`、`plan.changed` | workspace 或 plan，固定方案修订 | 重算相应预演或预制，不覆盖正式态 |
| `plan.published` | live，planId、effectiveDate、发布后的正式修订 | 关联原方案，确认采用后与上次基线逐牌比较，可见变化才产生相应意图 |
| `plan.rescheduled`、`plan.discarded` | 原 workspace 或 plan，planId。改期另含 effectiveDate | 移期保留目标并重审下游。撤期使对应目标失效，保留历史交付，撤期无需下载已关闭空间 |

**撤期优先阻止误交付。** 一旦收到来自已验证订阅且可对应目标的撤期，即使正在补齐缺口，也要先暂停相关锁批和交付。身份不确定时暂停可能受影响的范围，不能推断其他期一并作废。对账通过后按原轨道 ID 与 planId 一致性确认撤期，登记终态、作废该目标并复核下游。撤期事件不携带实体删除或全量刷新，不能据此删除站点、排位或历史成品。已关闭轨道的迟到消息和写入回执仅供核对，不恢复目标。旧批次正式提交前再次核对。

例如 [exchange.json](../../contracts/transit-data/v1/examples/exchange.json) 中 R18 发布、R19 勘误必须先后对账。若仅剩 R19 快照且无法核对 R18，登记待核实并阻止相关交付。来源完全没有发布信号时，由有权人选择特定快照，显式确认制作目标。

## 6. 受控写入

v1 面向制作场景的改错和调线。建库、整线新增、删除物理站、字典迁移和工作空间生命周期由自有主数据界面或上游办理。支持下列六类动作，提供方可按能力进一步收窄。

| action | target | patch |
|---|---|---|
| `stop.update` | stopId | 站名、方位、坐标、状态、码表引用、扩展等可写字段 |
| `line.update` | lineId | 线路名称、编号、公司、结构化票价、线路级扩展等 |
| `pattern.update` | lineId + routePatternId | 走向名称、类型、方向、时刻及始末站展示等，不含停靠列表 |
| `pattern.replaceStops` | lineId + routePatternId | 仅 stops，按期望顺序列出全部停靠。原停靠带 routeStopId 和原 stopId，新停靠带唯一 clientRef 与 stopId。源端派生 seq、pass，在回执 assignedIds 给出新 ID |
| `line.setStatus` | lineId | status 为 running 或 suspended |
| `pattern.setStatus` | lineId + routePatternId | 同上，独立维护走向状态。复运检查容量，超容阻断相关牌制版 |

字段 patch 缺省保留，合法 null 清空，嵌套对象和数组整体替换，extraProperties 例外，按键合并且 null 删除指定可清除键。空修改、越权字段、跨层级键、错误配对及未解决引用须拒绝。可写字段以顶层 patch 键为单位，扩展键还逐个校验。线路写入以 Line.rev 覆盖整个聚合，双向编辑须双方版本一致，由主数据操作原子完成。

```json
{
  "commandId": "correction-106",
  "expectedBindingRevision": "binding-3",
  "basis": {
    "sourceId": "city-a",
    "networkId": "net-1",
    "namespace": "city-a-2026",
    "scopeRevision": "visible-1",
    "snapshotId": "snap-W2-3",
    "sourceRevision": "W2-3"
  },
  "context": {"kind": "workspace", "workspaceId": "W2"},
  "expectedRevision": "W2-stop-3",
  "mode": "direct",
  "reason": "核对公告后修正站名",
  "action": "stop.update",
  "target": {"stopId": "S12"},
  "patch": {"name": "人民广场站"}
}
```

### 6.1 预演、审批和首次提交

1. 提供方按 §3.1 复核读取依据，保存预演记录。该记录绑定规范化完整命令、真人及代理、原授权范围、相关父链、目录、依赖修订和影响。返回 `previewId`、`previewDigest`、`approvalRequired` 与 `expiresAt`。预演不得改变站线。到期时间不得晚于原快照失效时间。联合模式的制作影响由本地协调器补充。
2. 首次提交携带完整原命令、预演 ID 和原摘要。服务端取回自己的预演记录，比对原主体、命令内容及影响。若需审批，再核实 `approvalRef` 指向已批准、未过期、匹配本次预演且未被其他动作使用的记录。客户端不能自行认定免批。审批通过不替代当前权限。目标、修订、范围或影响已变时须重新准备并使用新命令 ID。
3. 受理与实际写入可能相隔较久。首次受理前核验调用者授权、绑定、能力和预演时效。异步审批不能无限延长原执行授权。若提供方尚未执行，待执行时仍须核验有效的执行依据、目标状态和相关版本。过期、关闭或不再获准时终止并给出回执。外部已提交的事实由源端裁定，制作端本地切源不会撤销在途操作。
4. 幂等按租户、来源、命名空间和 commandId 区分，绑定原主体及完整命令。已受理的重试先按当前查阅权限查原记录，再决定是否需要新执行。相同命令只返回原回执，不因预演过期重复执行或重新消费审批。同号异内容返回 409。提供方在本地事务登记事实、回执、审计及可靠事件。不能保证时关闭直写。

### 6.2 超时与回执

`submitChange` 的 200 或 202 只说明服务器返回了回执。`getReceipt` 取得任一状态时均返回 200。每次回执须匹配原来源、命令、轨道、绑定修订和 `basis`。权限收窄后只向仍获准的主体提供核对所需内容。

查询时在当前授权的租户内按原 `sourceId + namespace + commandId` 精确定位，并核对原主体。查询参数 `namespace` 必须且仅能提供一次，省略、空值或非法值返回 400。编号重置后仍以原命名空间查单，不能默认使用当前命名空间。原记录已过留存期返回 410，未找到或无权查阅时按 §7 处理。即使新命名空间存在相同命令号，也不得跨空间检索或返回替代回执。

| 状态或情况 | 制作端处理 |
|---|---|
| 发送超时，未收到响应 | 本地记为待核实，按上述原键调用 `getReceipt`。超时、暂时查不到或新源同号都不能证明原命令未执行。禁止改投和盲重发 |
| `unknown` / `pending` | 前者尚不能确定是否受理，后者已受理等待处理。两者都不带执行结果。unknown 可前进至 pending 或直接到终态。pending 只可保持或进入终态，即使收到时间更新的 unknown 也要保留 pending 并记录异常。退避回查，超过留存期转人工。无权查阅时停止自动核对并通知责任人 |
| `applied` | 返回实体 `resultRevision` 与执行后视图 `sourceRevision`，原 `basis.sourceRevision` 不变。只在实际写入后返回。若创建新停靠，按每个 clientRef 返回唯一 assignedIds。回执的 `eventId` 可省略，增量事件本身始终有 eventId |
| `conflict` / `rejected` | 保留 message。冲突须重读差异，拒绝须先处理原因。需要再次发起时重新预演，使用新命令 ID |

三个终态 applied、conflict、rejected 对同一命令不可互转。过期或乱序回执不回退状态。`applied` 只代表对应轨道的写入结果。制作端显示“已修改，待同步”，用原上下文和结果修订读取快照，核对实体修订和变更。已收到但未采用时保留两份版本指针，工作空间保存不会发布 Live。

支持增量的来源在写入结果事件中带 `commandId`。回执与事件先后均可，在原来源、命名空间和可见范围内核对命令 ID、完整 context、结果 sourceRevision、目标实体及其结果修订。回执带 eventId 时再核对其与事件 ID 相等。缺少可选 eventId 不能跳过其他核对。无增量能力时按结果修订回读完整快照。只对账一次，禁止从同步事件发起第二次写回。

### 6.3 可复现的工作空间操作

1. 在 [W2-3](../../contracts/transit-data/v1/examples/workspace-W2/manifest.json) 读 S12，按上例预演。取得批准后提交 `correction-106`。假设发送后连接中断，调用 `GET /transit/v1/sources/city-a/commands/correction-106?namespace=city-a-2026`。
2. [exchange.json](../../contracts/transit-data/v1/examples/exchange.json) 的 Receipt 数组依次演示同号查到 unknown、pending、applied。对应[增量](../../contracts/transit-data/v1/examples/workspace-W2/changes.json)把 W2 从 W2-3 推进到 W2-4。按[结果清单](../../contracts/transit-data/v1/examples/workspace-W2/applied/manifest.json)回读[结果页](../../contracts/transit-data/v1/examples/workspace-W2/applied/page-1.json)，仅 W2 的 S12 变为「人民广场站」，站点修订为 `W2-stop-4`。Live 仍为「人民广场」。
3. 收到 [W2 撤期](../../contracts/transit-data/v1/examples/workspace-W2/discarded.json)，确认 planId 与 workspaceId 均为 W2，停止该目标交付。重放同页或迟到的成功回执均不能复活目标，也不影响同日 P3。

## 7. 失败、观察与升级

错误返回 `application/problem+json`，沿用 [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)，扩展 code、requestId、retryable、currentRevision 和 errors[].pointer。不得在详情披露其他租户、原始凭据或第三方内部地址。首次使用未支持的能力需在发起请求前提示。

| HTTP | 代表代码 | 消费方处置 |
|---|---|---|
| 400 / 422 | INVALID_CONTEXT、INVALID_FIELD、UNSUPPORTED_CAPABILITY、INVALID_REFERENCE、RESULT_TOO_LARGE | 定位错误字段，修正请求或切换读取方式 |
| 401 / 403 / 404 | UNAUTHENTICATED、FORBIDDEN、APPROVAL_REQUIRED、NOT_FOUND | 重新授权、按原目标申请审批或核对对象，不回落 Live |
| 409 | BINDING_CHANGED、WORKSPACE_CLOSED、REVISION_CONFLICT、PREVIEW_STALE、IN_USE、IDEMPOTENCY_CONFLICT | 重新读取差异、处置引用并重新预演。幂等号冲突须人工核对 |
| 410 | SNAPSHOT_EXPIRED、CURSOR_EXPIRED、REVISION_GONE、RECEIPT_EXPIRED | 重取、补齐或人工对账，禁止跳过发布 |
| 429 / 503 / 504 | RATE_LIMITED、SOURCE_UNAVAILABLE、SOURCE_TIMEOUT | 只读请求按 Retry-After 或有上限的退避重试，写请求先核对回执 |

接入配置须声明允许的数据集、最大可接受数据年龄、轮询间隔和超时、命令回执保存期、目录版本及回退负责人。记录可用性、上次成功时间、接收与采用差距、未决命令、错序与身份歧义。相关目标过期或有效性不可确认时暂停新锁批和正式交付。冻结回放使用本地不可变归档。

路径以主版本区分，首版协议值固定 1.0.0。新增可选能力、字段先更新契约和兼容样例，再由两端明确支持。未知写操作、事件及语义变化禁止推断。破坏性变化发布新主版本，旧绑定保留原协议至验收切换。运行 [离线验证](../../tools/transit-data/verify.py) 后仍须进行[真实接入验收](../../../hbads-busbox/.scratch/transit-split/spec.md)。
