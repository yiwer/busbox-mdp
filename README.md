# Busbox MDP · 线网主数据平台

面向线网运营员和数据管理员。平台维护站点、线路、走向与每次停靠，可独立供数，也能与同库的站牌应用共同发布调整。

- [应用需求与验收](docs/PRD.md)
- [提供方架构与迁移顺序](docs/architecture.md)
- [实施票与共享依赖](docs/tasks.md)
- [Transit Data API v1 联调包](contracts/transit-data/v1/README.md)
- [离线原型](../hbads-busbox/.scratch/transit-split/prototype.html) · 选「独立供数」核对单独开通时的工作空间和发布，或按[演练指南](../hbads-busbox/.scratch/transit-split/rehearsal.md)检查跨应用返回

## 本地运行

在本应用根目录执行以下命令。开发地址为 `http://localhost:5177`。同源代理默认连接 `http://127.0.0.1:8082`，可在启动前通过 `BB_API_URL` 指定后端。实际登录和操作需要可用的同源服务。

```powershell
python tools/transit-data/verify.py
Set-Location apps/web
npm.cmd ci
npm.cmd test
npm.cmd run build
npx.cmd astryx doctor --built dist
npm.cmd run dev
```

前端使用本目录的 `packages/api-client` 快照，构建输出为 `apps/web/dist`。未指定轨道时按 Live 直接操作，`?track=W2` 选择指定工作空间，也兼容 `workspaceId` 和 `workspace_id`。冲突或空参数会报错。

站点、线路、编辑器、基础资料和工作空间已迁入。独立供数入口暂为占位，发布链路见工单 13。当前应用不加载排牌、模板或制版页面。

共享 Rust 后端和[阶段 A 验收记录](../hbads-busbox/.scratch/transit-split/evidence/README.md)在同级 `hbads-busbox`。过渡期保留原控制台入口。
