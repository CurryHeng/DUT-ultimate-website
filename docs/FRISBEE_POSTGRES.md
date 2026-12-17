# 在 CloudBase PostgreSQL 环境部署飞盘后端

此方案使用云函数 V2、Node.js 24 和 PostgreSQL，适合把飞盘后端部署到已有的上海地域环境。使用文档数据库的站点可继续按照 [原部署文档](CLOUDBASE_DEPLOYMENT.md) 操作。

## 初始化资源

1. 确认目标环境中没有其他服务占用 `frisbee-api`、`public.frisbee_records`、`public.frisbee_commit` 和 `frisbee-media`。在 CloudBase SQL 编辑器执行 [初始化脚本](../scripts/frisbee-postgres.sql)。脚本会设置表和存储过程的权限，创建私有存储桶。已有同名桶时请核对其私有状态及存储访问策略。
2. 开启用户名密码登录，创建 `frisbee_admin` 用户，记录该用户的 UID。管理员登录会同时校验账号密码和 UID。同一时间只保留一个管理员会话，有效期为四小时。
3. 在部署进程中设置以下环境变量。请通过本机凭证管理工具或 CI 密钥注入敏感值，避免将实际值提交到仓库。

| 变量 | 用途 |
| --- | --- |
| `VITE_CLOUDBASE_ENV_ID` | 目标环境 ID |
| `FRISBEE_ORIGIN` | 允许的浏览器来源，例如 `https://example.github.io`，不含路径或末尾斜杠 |
| `CLOUDBASE_APIKEY` | 服务端 API Key，仅由云函数访问数据库和存储时使用 |
| `PUBLISH_KEY` | 用于验证管理员登录的 Publishable Key |
| `ADMIN_UID` | 上一步创建的管理员 UID |

## 打包与部署

首次创建函数时，在项目根目录运行 `npm ci` 并登录 CloudBase。使用 PowerShell 运行下列命令。打包脚本从 `scripts/frisbee/package-lock.json` 安装 Node SDK 4 依赖，构建目录位于 `.cloudbase`。

```powershell
$cli = (Resolve-Path node_modules/.bin/tcb.cmd).Path
$release = ./scripts/prepare-frisbee.ps1 | Select-Object -Last 1
Push-Location $release
try {
    & $cli fn deploy frisbee-api --httpFn -e $env:VITE_CLOUDBASE_ENV_ID
} finally {
    Pop-Location
}
```

在 HTTP 网关为该函数添加独立路由 `/frisbee-api`，保留其他应用的路由与权限。允许访问的浏览器来源需要与 `FRISBEE_ORIGIN` 一致。函数自行验证管理员会话，并处理跨域预检。

## 日常更新

本仓库的 [发布工作流](../.github/workflows/deploy.yml) 在推送至 `main` 后测试并打包，比较线上版本与当前版本的函数源码、依赖及打包脚本。只有这些文件变更或手动运行工作流时才尝试更新 `frisbee-api`。更新使用 `fn code update`，保留函数环境变量、路由及数据库。数据库迁移和服务端密钥轮换需单独处理。

GitHub 的 `cloudbase-production` 部署环境仅允许 `main`。工作流只在更新函数的步骤读取该环境的 `CLOUDBASE_API_KEY`。该密钥能访问整个共享环境，请留意对工作流、依赖和部署脚本的修改。没有配置密钥时，工作流保留云端函数，继续发布前端。配置密钥后，在 Actions 中选择 **Deploy website → Run workflow → main**，即可同步当前函数。

也可以在本机登录 CloudBase，进入上述打包目录后执行 `& $cli fn code update frisbee-api -e $env:VITE_CLOUDBASE_ENV_ID`。发布后从仓库根目录运行 `node --env-file=.env.production scripts/check-frisbee-api.mjs`，检查公开列表和审核权限。

## 验收

向路由发送 JSON 格式的 POST 请求。访客请求包含 `action`、`payload` 和 `visitor`，其中 `visitor` 是客户端随机生成的 32 字节小写十六进制字符串，仅用于关联投稿。管理员通过 `login` 提交用户名和密码，后续请求将返回的令牌放在 `session` 字段中。

- 访客可以调用 `listMembers` 和 `listPhotos`，不能调用 `listPending`。
- 提交成员或照片后，审核通过前仅管理员能看到。图片通过一小时有效的临时签名链接展示。
- 退出登录后，原会话应无法调用 `adminStatus`。

上面的命令只更新后端。本站生产构建已在 `.env.production` 选择 HTTP 接口。Vite 在设置了 `VITE_FRISBEE_API` 时使用 `frisbee-client.js`，未设置时保留原事件云函数客户端。
