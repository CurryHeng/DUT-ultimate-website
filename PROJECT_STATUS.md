# 黑蚁飞盘队网站项目进度

最后更新于 2026-12-18。

## 当前部署

- 正式源码在 CurryHeng/dlut-ultimate-website 的 main。推送到 main 后自动测试并构建，GitHub Pages 通过 GitHub Actions 发布。线上提交可在 [revision.txt](https://curryheng.github.io/dlut-ultimate-website/revision.txt) 查看。
- 上海地域 CloudBase 共享环境中，飞盘项目单独使用 HTTP 云函数 frisbee-api、路由 /frisbee-api、表 public.frisbee_records 和私有存储桶 frisbee-media。原环境历史数据尚未迁入。
- 线上地址和二维码统一指向 https://curryheng.github.io/dlut-ultimate-website/ 。此前分发的旧二维码不会自动更新，请重新下载。
- 已启用 [公开副本与本地备份](docs/BACKUP.md)。CloudBase 请求失败时，主页从 Pages 加载最近发布的静态名册和图库。
- 本地验证覆盖 6 个页面构建、10 张二维码解码、公开字段筛选和备份完整性。发布记录见 [GitHub Actions](https://github.com/CurryHeng/dlut-ultimate-website/actions/workflows/deploy.yml)。

## 已完成功能

- 响应式七章节官网，保留横向切换并禁用手机纵向切页。
- Bilibili 历史、传盘方式和基础教程入口。
- 中国大陆可访问的官方规则链接及飞盘术语、英文口令、手势速查词典。
- 成员登记：真实姓名仅审核可见，昵称公开，入学/入社年份、头像和姓名唯一性校验。
- 成员、照片、首次比赛三类管理员审核流程。
- 公开图库和独立照片上传页；缩略图按原比例自适应显示，支持点击查看完整大图及在新窗口打开原图。
- 参加过正式比赛的同学可登记首次比赛；审核后进入“黑蚁飞盘队”分区并显示入队年份。
- 公开接口不返回真实姓名、内部成员 ID 或首次比赛备注。
- 后台提示首次比赛提交身份是否与成员申请时一致，身份不一致时须人工核实。
- 招新简版、官网、后台、照片上传和首次比赛共 10 张标准码/主题二维码。
- 官网首尾页已展示每周五固定活动、灵活约盘场地、体育打卡与赛事积分说明。
- `/recruit.html` 为“你好，新同学”招新简版，展示协会简介与 QQ 群号 `950881587`，且无需填写个人信息；未参加线下训练的同学先加入 QQ 群和微信群，完成一次训练后再登记加入社团。

## 维护约定

- 新功能从 main 单独开分支。只有经过审核的成员、照片和首次比赛记录可公开。真实姓名、管理员凭证和比赛备注不得公开。
- 修改站点地址时同步更新 scripts/site-urls.mjs、页面分享链接、工作流中的基础路径及云函数允许的来源。执行 npm run qrcodes:generate 重新生成并校验二维码。
- 发布前运行 npm run check。发布后运行 npm run verify:live，并检查管理员登录与审核队列。后端部署说明见 [PostgreSQL 部署](docs/FRISBEE_POSTGRES.md)。
