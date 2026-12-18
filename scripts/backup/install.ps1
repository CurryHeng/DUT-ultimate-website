# Install from a reviewed checkout. Scheduled jobs never execute scripts in the Git working tree.
$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'DlutUltimate'
$tool = 'D:\DlutUltimate-BackupTool'
$root = 'D:\DlutUltimate-Backups'
$user = [Security.Principal.WindowsIdentity]::GetCurrent()
function New-FrisbeeFolder([string]$Path) {
    New-Item -Path $Path -ItemType Directory -Force | Out-Null
    & icacls.exe $Path /inheritance:r /grant:r "*$($user.User.Value):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE) { throw 'Could not secure local folder' }
}
if (!(Test-Path "$homeDir\api_key.dpapi")) { throw 'Missing CloudBase credential for current Windows account' }
New-FrisbeeFolder $tool
New-FrisbeeFolder $root
if (!(Test-Path "$homeDir\archive-key.dpapi")) {
    if ((Test-Path "$root\private") -or (Test-Path "$homeDir\Recovery\frisbee-key.txt")) { throw 'Existing vault: recover the key first' }
    New-FrisbeeFolder "$homeDir\Recovery"
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $key = [Convert]::ToBase64String($bytes)
    ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString | Set-Content "$homeDir\archive-key.dpapi" -Encoding Ascii
    [IO.File]::WriteAllText("$homeDir\Recovery\frisbee-key.txt", $key)
    $key = $null
}
# The non-elevated Task Scheduler process cannot access this PC's EFS profile folder.
# Copy only DPAPI-wrapped credentials to the account-restricted tool folder.
foreach ($name in 'archive-key.dpapi','api_key.dpapi') {
    [IO.File]::WriteAllBytes("$tool\$name", [IO.File]::ReadAllBytes("$homeDir\$name"))
}
foreach ($name in 'public.mjs','vault.mjs','local.mjs','local.ps1','package.json','package-lock.json') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $tool
}
(Get-Command node.exe).Source | Set-Content "$tool\node-path.txt" -Encoding Ascii
npm.cmd ci --prefix $tool --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE) { throw 'Backup dependency installation failed' }
$exe = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"
$action = New-ScheduledTaskAction -Execute $exe -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ""$tool\local.ps1"""
$repeat = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(30) -RepetitionInterval (New-TimeSpan -Minutes 30)
$login = New-ScheduledTaskTrigger -AtLogOn -User $user.Name
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 25)
$principal = New-ScheduledTaskPrincipal -UserId $user.Name -LogonType Interactive -RunLevel Limited
$task = 'DlutUltimate-Backup'
Register-ScheduledTask -TaskName $task -Action $action -Principal $principal -Trigger @($repeat,$login) -Settings $settings -Force | Out-Null
Start-ScheduledTask -TaskName $task
