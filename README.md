# 拾光 —— 基于 uni-app + uniCloud 的校园失物招领平台

> 移动开发技术综合实验项目（uni-app Vue 2 + uniCloud 支付宝云），支持 **H5** 与 **微信小程序** 双端运行。

## 功能亮点
- **7 大核心页面**：首页（公告/类型切换/8 分类宫格/信息流）、检索结果（关键词+四维组合筛选+分页去重锁+四态呈现）、物品详情（轮播图/浏览量自增/云端手机号脱敏/抢占认领弹窗）、发布与编辑（寻物/招领双类型动态切换并清空差异字段/多图云存储）、我的发布（状态筛选/二次确认关闭与重开/导出 UTF-8 BOM CSV）、我的收藏（本地持久化+JSON 损坏自动降级）、我的（游客浏览+弹窗式 JWT 登录注册/足迹/缓存管理/设备网络实时监控）。
- **数据一致性与安全**：
  - 4 个云数据库集合（`items`、`categories`、`claims`、`users`）DB Schema 权限全部为 `false`，禁止前端直连。
  - 认领采用云端单条条件原子更新（`where({ _id, status: 'open' })`），并发冲突返回 `409` 并引导改交普通线索；写线索失败时按 `claimedBy` 自动回滚。
  - 线索手机号在云端按身份脱敏下发，未公开联系方式云端隐藏。
  - 已关闭物品支持 7 天从公共广场隐藏、30 天由定时云函数 `cleanup-closed-items` 自动清理。

## 原型设计
- **Pixso 公开原型**：https://pixso.cn/app/design/qIb_kS2uP2oHtzzmdp9ixw?showQuickFrame=true&new=1&icon_type=1&page-id=0%3A1

## 快速运行
1. 使用 **HBuilderX** 打开本项目目录，关联自己的 uniCloud 服务空间（支付宝云）。
2. 先右键上传公共模块 `uniCloud-alipay/cloudfunctions/common/shiguang-auth`，再上传全部云函数与数据库 Schema。
3. 在云端运行 `init-seed` 云函数初始化 8 个分类、16 条示例物品、3 条线索及 2 个测试账号（`20240001` / `20240002`，密码 `123456`）。
4. 在 HBuilderX 中运行至 **Chrome（H5）** 或 **微信开发者工具（微信小程序模拟器）**（`manifest.json` 中 `mp-weixin.appid` 已脱敏留空，运行小程序时请使用测试号或个人 AppID）。