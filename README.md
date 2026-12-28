# RustDeskRev 管理前端

Vue 3 管理界面，配套 [账号 API](https://github.com/WILSONowo/rustdesk-api/tree/rev)。包括注册审核、个人与共享通讯录、客户端下载与线路配置、连接诊断统计。

1.0.5 新增游戏串流和采集阶段分位数。诊断详情中的提交帧率表示应用提交给渲染层的频率，实际呈现帧率待采集。

## 构建

使用 Node.js 24 和 npm 11，在仓库根目录执行以下命令。为保持打包哈希一致，请使用 LF 换行。

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --test tests/*.mjs
npm run build
```

将 dist 目录中的内容放到 API 的 resources/admin 下，入口为 `/_admin/`。升级时核对 API 锁定的 Web 提交和文件清单。避免缓存后台 HTML 和用户接口。

基于 [rustdesk-api-web](https://github.com/lejianwen/rustdesk-api-web)。参阅[许可原文](LICENSE)和[上游说明](README.upstream.md)。
