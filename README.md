# BLACK ANTS 飞盘队网站

[官网](https://curryheng.github.io/DUT-ultimate-website/) · [审核后台](https://curryheng.github.io/DUT-ultimate-website/admin.html) · [发布记录](https://github.com/CurryHeng/DUT-ultimate-website/actions/workflows/deploy.yml)

黑蚁飞盘队网站在 [Hyhyhyyy/DUT-ultimate-website](https://github.com/Hyhyhyyy/DUT-ultimate-website) 的基础上持续完善。感谢 Hyhyhyyy 和所有参与网站建设的队友！

原 CloudBase 环境到期后，为了让队员们能继续使用成员登记、照片上传等功能，网站后端已迁至 CurryHeng 提供的 CloudBase 体验版环境。

日常开发从 `main` 创建分支，PR 的目标选择 `CurryHeng/DUT-ultimate-website:main`。推送或合并到 `main` 后，GitHub Actions 运行测试并发布 GitHub Pages。工作流只在本仓库的 `main` 上部署。旧 `gh-pages` 分支保留为历史版本。

线上接口为 CloudBase HTTP 云函数 `frisbee-api`，使用 PostgreSQL 和私有存储桶。工作流会检查云函数包，配置部署环境密钥后还会自动更新有改动的函数代码。见 [后端部署](docs/FRISBEE_POSTGRES.md) 和 [项目状态](PROJECT_STATUS.md)。

已审核的名册与图库每周日 22:00（北京时间）同步到 `public-data` 分支。重要活动后可从审核后台手动同步。参见[静态展示、电脑备份与恢复](docs/BACKUP.md)。

## 本地运行

```bash
npm ci
npm run dev
```

开发模式默认可离线预览。需要联调时，在 `.env.development.local` 中设置 `VITE_FRISBEE_API` 为允许本地来源的测试接口。生产构建从 `.env.production` 读取公开接口地址。请勿将凭证写入任何 `VITE_*` 变量。

## 常用命令

```bash
npm run dev          # 本地开发
npm run check        # 单元测试 + 生产构建
npm run qrcodes:generate
npm run verify:live  # 校验 Pages 页面、规则资料和二维码
npm run preview      # 预览生产构建
```

## 云端数据流

0. 招新二维码进入 `/recruit.html`；该页面不包含表单，不收集个人信息。未参加过线下训练的同学先加入 QQ 群和微信群，参加一次训练后再使用成员登记。
1. 访客提交审核用真实姓名、公开昵称、入学年份、入社年份和压缩头像。浏览器随机标识只用于关联投稿。
2. `frisbee-api` 校验资料，通过数据库事务登记唯一的姓名、昵称和待审核记录。
3. 单管理员在 `/admin.html` 审核。
4. 只有 `approved` 记录会显示在公开名册，公开接口不会返回真实姓名。
5. 数据库和云存储禁止浏览器直接读写，所有操作均经过云函数。
6. 队友从 `/photos.html` 提交日常照片，管理员在同一后台审核后发布到主站图库。
7. 参加过正式比赛的已公开成员从 `/debut.html` 登记首次比赛；后台会提示提交身份是否与成员申请一致，管理员核实后，该成员进入“黑蚁飞盘队”分区并仅公开入队年份。

招新简版、官网、审核后台、照片上传页和首次比赛登记页的主题海报、标准二维码及下载入口位于 `/qrcodes.html`。

原有文档数据库方案见 [旧版部署文档](docs/CLOUDBASE_DEPLOYMENT.md)。该文档中的整站部署命令不适用于当前 Pages 站点。
