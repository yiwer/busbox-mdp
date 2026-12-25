# 线网主数据实施索引

**03** 已完成独立前端的本地验收，见[阶段 A 记录](../../hbads-busbox/.scratch/transit-split/evidence/README.md)。先逐票查看前置条件和验收清单。P0 覆盖 01–27，P1 覆盖真实客户接入 28–30。此索引为分发时的计划，状态、执行记录和验收证据统一维护在[实施总表](../../hbads-busbox/.scratch/transit-split/spec.md)链接的工单原件。

## 应用主责

| 工单 | 阶段 | 前置 | 分诊 |
|---|---|---|---|
| [03 搭建可独立构建的线网主数据应用](../../hbads-busbox/.scratch/transit-split/issues/03-mdp-web.md) | A | - | ready-for-agent |
| [06 分离站线四类增量与净态计算](../../hbads-busbox/.scratch/transit-split/issues/06-network-view.md) | B | 01, 02 | ready-for-agent |
| [08 实现自有源的一致快照与查询接口](../../hbads-busbox/.scratch/transit-split/issues/08-mdp-provider.md) | B | 05, 06 | ready-for-agent |
| [11 提供站线变更流并衔接快照与增量](../../hbads-busbox/.scratch/transit-split/issues/11-source-changes.md) | C | 08 | ready-for-agent |
| [12 兼容原有直接编辑并实现受控写入和回执](../../hbads-busbox/.scratch/transit-split/issues/12-source-commands.md) | C | 08, 11 | ready-for-agent |
| [13 贯通仅主数据的建库、日常维护与独立发布](../../hbads-busbox/.scratch/transit-split/issues/13-mdp-only.md) | C | 03, 12 | ready-for-agent |

## 共享依赖与联调

| 工单 | 阶段 | 前置 | 分诊 |
|---|---|---|---|
| [01 建立拆分前的业务回归基线](../../hbads-busbox/.scratch/transit-split/issues/01-baseline.md) | A | - | ready-for-agent |
| [02 接入 Transit Data API v1 契约与兼容性检查](../../hbads-busbox/.scratch/transit-split/issues/02-contract-ci.md) | A | - | ready-for-agent |
| [05 按租户、线网和绑定确定可用应用与权限](../../hbads-busbox/.scratch/transit-split/issues/05-access-modes.md) | B | 01, 02 | ready-for-agent |
| [10 对比自有源和文件源的逐槽制作结果](../../hbads-busbox/.scratch/transit-split/issues/10-provider-consumer-parity.md) | B | 07, 08, 09 | ready-for-agent |
| [14 在同一事务协调七类增量、Live 检查和联合发布](../../hbads-busbox/.scratch/transit-split/issues/14-joint-publish.md) | C | 07, 10, 13 | ready-for-agent |
| [15 拆开主数据字段迁移和制作模板适配](../../hbads-busbox/.scratch/transit-split/issues/15-field-schema.md) | C | 14 | ready-for-agent |
| [24 统一两应用的审批、审计、Agent 与导入执行规则](../../hbads-busbox/.scratch/transit-split/issues/24-governance-parity.md) | D | 13, 14, 23 | ready-for-agent |
| [26 演练存量空间、在途批次与来源切换回退](../../hbads-busbox/.scratch/transit-split/issues/26-cutover-rehearsal.md) | E | 18, 24, 25 | ready-for-agent |
| [27 验证三种模式、旧客户端兼容与运行监测](../../hbads-busbox/.scratch/transit-split/issues/27-acceptance.md) | E | 26 | ready-for-agent |
| [30 按动作核验真实提案、写回与委托回执](../../hbads-busbox/.scratch/transit-split/issues/30-customer-write.md) | F | 23, 29 | needs-info |

票中未指明工程的 Rust、SQL、工具及旧控制台路径位于同级 `hbads-busbox`。应用前端目标为本目录的 `apps/web`。从[协议样例](../contracts/transit-data/v1/README.md)开始离线验证。客户资料、写回权限和真实回执另行验收。
