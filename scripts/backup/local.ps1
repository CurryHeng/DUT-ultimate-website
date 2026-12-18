param(
    [ValidateSet('Backup','Verify','Restore')] [string]$Mode = 'Backup',
    [string]$Root = 'D:\DlutUltimate-Backups',
    [string]$RecoveryFile,
    [string]$Destination,
    [string]$Snapshot
)
$ErrorActionPreference = 'Stop'
$homeDir = Join-Path $env:LOCALAPPDATA 'DlutUltimate'
function Read-BackupSecret([string]$Name) {
    $secret = Get-Content -LiteralPath (Join-Path $homeDir "$Name.dpapi") | ConvertTo-SecureString
    [System.Net.NetworkCredential]::new('', $secret).Password
}
if ($Mode -eq 'Restore' -and !$Destination) { throw 'Choose a new folder for -Destination' }
if ($Mode -eq 'Backup' -and $RecoveryFile) { throw 'Recovery keys are only for verification or restore' }
$nodeFile = Join-Path $PSScriptRoot 'node-path.txt'
$node = if (Test-Path $nodeFile) { Get-Content $nodeFile } else { (Get-Command node.exe).Source }
try {
    $env:ARCHIVE_KEY = if ($RecoveryFile) { (Get-Content -LiteralPath $RecoveryFile -Raw).Trim() } else { Read-BackupSecret 'archive-key' }
    if ($Mode -eq 'Backup') {
        $env:CB_ACCESS = Read-BackupSecret 'api_key'
        $env:VITE_FRISBEE_API = 'https://basketball-d2gqfnno6445cd25f-1563337457.ap-shanghai.app.tcloudbase.com/frisbee-api'
    }
    if (!$Destination) { $Destination = '-' }
    & $node "$PSScriptRoot\local.mjs" $Root $Mode $Destination $Snapshot
    if ($LASTEXITCODE) { throw 'Frisbee archive operation failed' }
} finally {
    $env:ARCHIVE_KEY = $null
    $env:CB_ACCESS = $null
}
