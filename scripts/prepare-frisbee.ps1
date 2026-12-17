# Package the HTTP function only. No cloud writes.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root ('.cloudbase/frisbee-' + [guid]::NewGuid().ToString('N'))
$fn = Join-Path $out 'cloudfunctions/frisbee-api'
New-Item -Path $fn -ItemType Directory -Force | Out-Null
Push-Location $root
try {
    foreach ($name in 'index.js', 'validation.cjs', 'http.cjs', 'login.cjs', 'postgres.cjs') {
        Copy-Item -LiteralPath "cloudfunctions/member-api/$name" -Destination $fn
    }
    [IO.File]::WriteAllText("$fn/scf_bootstrap", "#!/bin/bash`nexec node index.js`n")
    Copy-Item -LiteralPath 'scripts/frisbee/package.json', 'scripts/frisbee/package-lock.json' -Destination $fn
    Copy-Item -LiteralPath 'scripts/frisbee.cloudbaserc.json' -Destination "$out/cloudbaserc.json"
    Push-Location $fn
    try {
        if ($IsLinux) {
            chmod 755 scf_bootstrap
            if ($LASTEXITCODE) { throw 'Cannot mark scf_bootstrap executable' }
        }
        $npm = if ($env:OS -eq 'Windows_NT') { 'npm.cmd' } else { 'npm' }
        & $npm ci --omit=dev --ignore-scripts --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'Dependency installation failed' }
        if (Get-ChildItem -LiteralPath node_modules -Attributes ReparsePoint) {
            throw 'Unexpected linked dependency in the function package'
        }
        foreach ($file in Get-ChildItem -File -Include *.js, *.cjs -Path ./*) {
            node --check $file.FullName
            if ($LASTEXITCODE) { throw "Syntax error in $file" }
        }
    } finally {
        Pop-Location
    }
    Write-Output $out
} finally {
    Pop-Location
}
