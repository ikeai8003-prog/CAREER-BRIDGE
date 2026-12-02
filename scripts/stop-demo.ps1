<#
.SYNOPSIS
  Stop the services started by start-demo.ps1 (only the processes it recorded in .demo/pids.json).
  MySQL is shut down cleanly with mysqladmin when it was started by start-demo.ps1.
#>
param([string]$ToolsDir = (Join-Path $env:USERPROFILE "cb-tools"))
$root = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $root ".demo\pids.json"
if (-not (Test-Path $pidFile)) { Write-Host "Nothing to stop (no .demo\pids.json)."; return }
$pids = Get-Content $pidFile -Raw | ConvertFrom-Json

foreach ($name in @("web", "ai", "spring")) {
  $id = $pids.$name
  if ($id -and (Get-Process -Id $id -ErrorAction SilentlyContinue)) {
    & taskkill.exe /PID $id /T /F | Out-Null   # /T also stops child processes (venv python launcher)
    Write-Host "stopped $name (pid $id)"
  }
}

if ($pids.mysql -and (Get-Process -Id $pids.mysql -ErrorAction SilentlyContinue)) {
  $mysqlDir = Get-ChildItem $ToolsDir -Directory -Filter "mysql-8*" -ErrorAction SilentlyContinue | Select-Object -First 1
  $admin = if ($mysqlDir) { Join-Path $mysqlDir.FullName "bin\mysqladmin.exe" } else { $null }
  if ($admin -and (Test-Path $admin)) {
    & $admin "-uroot" "--host=127.0.0.1" "shutdown" 2>$null
    if ($LASTEXITCODE -eq 0) { Write-Host "stopped mysql (clean shutdown)" }
    else { Write-Host "mysqladmin shutdown failed (root password set?). Stop MySQL manually." -ForegroundColor Yellow }
  }
}
Remove-Item $pidFile -Force
Write-Host "Done."
