# 名册和图库备份

## 日常审核

通过审核后，官网优先显示 CloudBase 的最新记录。GitHub Actions 计划在每周日 22:00（北京时间）读取匿名公开接口，更新 `public-data` 分支的 `archive/snapshot.json` 和 `archive/media`。定时检查发现新版本或上次发布未完成时会重新部署。推送 `main` 时直接使用分支中已有的副本。

- 成员公开字段包括昵称、入学和入社年份、分组、入队年份及头像。图库包括照片、说明、日期及署名。图片转为 WebP 并去掉原始元数据。请审核照片画面和文字中是否有不宜公开的信息。
- GitHub 不接收本地私有备份、临时下载地址、管理员会话或恢复密钥。撤下记录后，下一次成功同步会更新当前版本。曾发布的内容可能保留在 Git 历史和他人下载的副本中。
- 重要活动结束或紧急撤下资料后，点击审核后台的 GitHub 链接，选择 **Run workflow** 和 `main`。检查 [运行记录](https://github.com/CurryHeng/dlut-ultimate-website/actions/workflows/deploy.yml) 中的 sync、build 和 pages。后台显示的是上次内容发生变化的时间。GitHub 同步只更新公开副本，如需立即保存私有记录和原图，请另行触发电脑备份。手动执行不影响每周计划。
- [GitHub 定时任务](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)可能延迟。公开仓库连续 60 天没有活动时可能自动停用，届时到 Actions 重新启用工作流。

## 停用 CloudBase 前

1. 处理剩余审核，运行一次工作流并对照后台人数、照片数及 [公开副本](https://github.com/CurryHeng/dlut-ultimate-website/tree/public-data/archive)。确认电脑备份成功。两次备份之间被撤销或删除的信息可能没有留档。
2. 在 GitHub 仓库 Settings → Secrets and variables → Actions → Variables 新建仓库变量 `STATIC_ONLY`，值为 `true`。再运行一次工作流。纯静态版只展示公开副本，暂停在线登记、上传及管理。恢复后端后删除该变量并重新发布。
3. 未切换时，公开列表请求报错或超时也会读取 Pages 副本。若云端正常返回空列表，会按已撤下全部内容处理。到期前请主动切换，防止云端数据清空后同步出空列表。
4. 如不再使用云端，在 Windows 任务计划程序中禁用 `DlutUltimate-Backup`。已有本地快照会保留。

## Windows 电脑

在已配置本机 CloudBase 凭据的电脑上，审核脚本后运行 `./scripts/backup/install.ps1` 可安装或升级。依赖 Node.js 22.21 或 24、npm 和 Windows PowerShell。云端凭据保存在当前账户的 `%LOCALAPPDATA%\DlutUltimate\api_key.dpapi`，更新凭据后重新安装。安装程序会复制受 Windows DPAPI 保护的凭据到仅当前用户和 SYSTEM 可读的 `D:\DlutUltimate-BackupTool`。计划任务从该目录运行，与 Git 工作区分离。

每周日 22:30（电脑本地时间）执行。关机、未登录或离线时无法拉取新数据。任务允许在错过计划时间后补跑，请检查最近一次结果。重要活动后可在 Windows 任务计划程序中选中 `DlutUltimate-Backup` 并点击“运行”，也可以在 PowerShell 中查看结果或手动触发。

```powershell
Get-ScheduledTaskInfo DlutUltimate-Backup
Get-Content D:\DlutUltimate-Backups\status.json
Start-ScheduledTask DlutUltimate-Backup
```

检查时间为 UTC。确认 `ok` 为 true 且时间最近。公开副本在 `public\archive`，变化时另存历史清单。私有目录 `private` 中按版本保存飞盘队成员、身份去重记录、活动照片和首次比赛记录，并保存这些记录引用的原图。包含尚未审核的记录。范围不含登录会话、管理员密码、无关联的存储对象或其他项目。历史快照不会自动删除，请留意磁盘空间。

## 密钥和恢复

私有文件使用 AES-256-GCM。每个文件包含 12 字节随机数、16 字节认证标签和密文。解密会验证文件内容及其对应的文件名或原始路径。当前 Windows 账户可自动使用密钥。请保护此账户，避免同一账户下运行不可信程序。

首次安装生成的 `%LOCALAPPDATA%\DlutUltimate\Recovery\frisbee-key.txt` 是可直接使用的恢复密钥。把它转存到离线介质或密码管理器并验证可用。请另外备份整个 `D:\DlutUltimate-Backups`，将恢复密钥与备份分开保管，切勿提交到 Git。丢失密钥且无法使用原账户时，将无法恢复私有文件。

```powershell
# 当前电脑校验最新快照，不写出明文
& D:\DlutUltimate-BackupTool\local.ps1 -Mode Verify
# 换电脑后，在源码目录安装恢复依赖，按实际位置替换盘符
npm.cmd ci --prefix scripts/backup --ignore-scripts
./scripts/backup/local.ps1 -Mode Verify -Root E:\DlutUltimate-Backups -RecoveryFile F:\frisbee-key.txt
./scripts/backup/local.ps1 -Mode Restore -Root E:\DlutUltimate-Backups -RecoveryFile F:\frisbee-key.txt -Destination E:\Frisbee-Restored
```

恢复目录必须尚不存在，且应位于受保护的本地路径。可增加 `-Snapshot` 指定 private 目录中的时间戳文件名。恢复会输出明文 `records.json` 和按存储路径排列的原图，不会改写云数据库。不要把恢复目录放在网站、Git 仓库或网盘同步目录中。
