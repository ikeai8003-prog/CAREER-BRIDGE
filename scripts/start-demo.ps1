<#
.SYNOPSIS
  Start the full Career Bridge stack for a demo: MySQL -> Spring (8080) -> Python AI (8000) -> Web (5173).

.DESCRIPTION
  - Skips any service whose port is already listening (so it is safe to re-run).
  - Waits for each health check before starting the next service.
  - Logs go to .demo/logs, process ids to .demo/pids.json (used by stop-demo.ps1).
  - Builds the Spring jar / creates the Python venv / installs npm packages only if missing.

.EXAMPLE
  .\scripts\start-demo.ps1
  .\scripts\start-demo.ps1 -ToolsDir D:\cb-tools -Lan     # -Lan: web reachable from phones on your Wi-Fi
#>
param(
  [string]$ToolsDir = (Join-Path $env:USERPROFILE "cb-tools"),
  [switch]$Lan
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$demoDir = Join-Path $root ".demo"
$logDir = Join-Path $demoDir "logs"
$pidFile = Join-Path $demoDir "pids.json"
New-Item -ItemType Directory -Force $logDir | Out-Null

$pids = @{}
if (Test-Path $pidFile) {
  (Get-Content $pidFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $pids[$_.Name] = $_.Value }
}
function Save-Pids { $pids | ConvertTo-Json | Set-Content $pidFile -Encoding utf8 }

function Write-Step([string]$msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Write-Ok([string]$msg) { Write-Host "    OK  $msg" -ForegroundColor Green }
function Write-Warn([string]$msg) { Write-Host "    !!  $msg" -ForegroundColor Yellow }

function Test-Port([int]$port) {
  [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Http([string]$url, [int]$timeoutSec, [string]$name) {
  $deadline = (Get-Date).AddSeconds($timeoutSec)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -eq 200) { Write-Ok "$name is up ($url)"; return }
    } catch { }
    Start-Sleep -Seconds 1
  }
  throw "$name did not become healthy within $timeoutSec s. See logs in $logDir"
}

function Start-Bg([string]$name, [string]$file, [string[]]$argList, [string]$workDir) {
  $out = Join-Path $logDir "$name.log"
  $err = Join-Path $logDir "$name.err.log"
  # Launch through cmd.exe WITHOUT -Redirect*: Start-Process then uses ShellExecute, so the server does not
  # inherit this script's console/pipe handles (otherwise callers such as VS Code tasks or CI hang until the
  # servers exit). cmd.exe writes the log files instead. stop-demo.ps1 kills the whole tree (taskkill /T).
  $cmdLine = "/d /s /c `"`"$file`" $($argList -join ' ') > `"$out`" 2> `"$err`"`""
  $p = Start-Process -FilePath "cmd.exe" -ArgumentList $cmdLine -WorkingDirectory $workDir -WindowStyle Hidden -PassThru
  $pids[$name] = $p.Id
  Save-Pids
  return $p
}

# ---------------------------------------------------------------- prerequisites
Write-Step "Checking prerequisites"
$java = $null
$jdk = Get-ChildItem $ToolsDir -Directory -Filter "jdk-17*" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($jdk) { $java = Join-Path $jdk.FullName "bin\java.exe"; $env:JAVA_HOME = $jdk.FullName }
elseif (Get-Command java -ErrorAction SilentlyContinue) { $java = (Get-Command java).Source }
if (-not $java) { throw "Java 17 not found (looked in $ToolsDir and PATH)." }
Write-Ok "Java: $java"

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { throw "Node.js not found on PATH." }
Write-Ok "Node: $node"

$aiEnv = Join-Path $root "ai-service-python\.env"
if (-not (Test-Path $aiEnv) -or -not (Select-String -Path $aiEnv -Pattern '^NVIDIA_API_KEY=.+' -Quiet)) {
  Write-Warn "NVIDIA_API_KEY missing in ai-service-python\.env - the AI Mentor will show 'not configured'."
} else { Write-Ok "NVIDIA key configured" }
if (-not (Test-Path (Join-Path $root "backend-spring\.env"))) {
  throw "backend-spring\.env missing. Run scripts\setup_mysql_db.ps1 first."
}

# ---------------------------------------------------------------- 1. MySQL
Write-Step "1/4 MySQL (3306)"
if (Test-Port 3306) { Write-Ok "already running" }
else {
  $mysqlDir = Get-ChildItem $ToolsDir -Directory -Filter "mysql-8*" -ErrorAction SilentlyContinue | Select-Object -First 1
  $ini = Join-Path $ToolsDir "my.ini"
  if (-not $mysqlDir -or -not (Test-Path $ini)) { throw "MySQL is not running and no portable MySQL found in $ToolsDir. Start your MySQL server." }
  Start-Bg "mysql" (Join-Path $mysqlDir.FullName "bin\mysqld.exe") @("--defaults-file=`"$ini`"", "--console") $mysqlDir.FullName | Out-Null
  $deadline = (Get-Date).AddSeconds(60)
  while (-not (Test-Port 3306)) { if ((Get-Date) -gt $deadline) { throw "MySQL did not start. See $logDir\mysql.err.log" }; Start-Sleep 1 }
  Write-Ok "started"
}

# ---------------------------------------------------------------- 2. Spring
Write-Step "2/4 Spring Boot API (8080)"
$springDir = Join-Path $root "backend-spring"
$jar = Join-Path $springDir "target\careerbridge-core-0.0.1-SNAPSHOT.jar"
if (Test-Port 8080) { Write-Ok "already running" }
else {
  if (-not (Test-Path $jar)) {
    Write-Host "    building jar (first run, a few minutes)..."
    Push-Location $springDir
    try { & .\mvnw.cmd -q -DskipTests package; if ($LASTEXITCODE -ne 0) { throw "Maven build failed" } } finally { Pop-Location }
  }
  Start-Bg "spring" $java @("-jar", "`"$jar`"") $springDir | Out-Null
  Wait-Http "http://127.0.0.1:8080/api/health" 150 "Spring"
}

# ---------------------------------------------------------------- 3. Python AI
Write-Step "3/4 Python AI service (8000)"
$aiDir = Join-Path $root "ai-service-python"
$py = Join-Path $aiDir ".venv\Scripts\python.exe"
if (Test-Port 8000) { Write-Ok "already running" }
else {
  if (-not (Test-Path $py)) {
    Write-Host "    creating Python venv and installing packages (first run)..."
    & python -m venv (Join-Path $aiDir ".venv")
    & $py -m pip install -q --disable-pip-version-check -r (Join-Path $aiDir "requirements.txt")
    if ($LASTEXITCODE -ne 0) { throw "pip install failed" }
  }
  Start-Bg "ai" $py @("-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000") $aiDir | Out-Null
  Wait-Http "http://127.0.0.1:8000/health" 60 "Python AI"
}

# ---------------------------------------------------------------- 4. Web client
Write-Step "4/4 Web app (5173)"
$clientDir = Join-Path $root "client"
$vite = Join-Path $root "node_modules\vite\bin\vite.js"
if (Test-Port 5173) { Write-Ok "already running" }
else {
  if (-not (Test-Path $vite)) {
    Write-Host "    installing npm packages (first run)..."
    Push-Location $root
    try { & npm install --no-audit --no-fund --loglevel=error; if ($LASTEXITCODE -ne 0) { throw "npm install failed" } } finally { Pop-Location }
  }
  $hostArg = if ($Lan) { "0.0.0.0" } else { "127.0.0.1" }
  Start-Bg "web" $node @("`"$vite`"", "--host", $hostArg, "--port", "5173", "--strictPort") $clientDir | Out-Null
  Wait-Http "http://127.0.0.1:5173/" 60 "Web app"
}
Wait-Http "http://127.0.0.1:5173/api/health" 10 "Web -> API proxy"

# ---------------------------------------------------------------- summary
Write-Host ""
Write-Host "Career Bridge is running" -ForegroundColor Green
Write-Host "  Web app : http://localhost:5173"
Write-Host "  API     : http://localhost:8080/api/health"
Write-Host "  AI      : http://localhost:8000/health"
Write-Host "  Demo    : use 'Demo login' -> Returner (Priya, career break) or Pregnant (Ananya)"
Write-Host "  Jobs    : no jobs yet? run  python scripts\seed_demo_jobs.py"
Write-Host "  Logs    : $logDir"
Write-Host "  Stop    : .\scripts\stop-demo.ps1"
