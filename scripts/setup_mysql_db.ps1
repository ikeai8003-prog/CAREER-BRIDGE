<#
.SYNOPSIS
  One-step MySQL setup for the Career Bridge Spring backend (new installs).

.DESCRIPTION
  1. Creates the database and a dedicated app user (random password unless given).
  2. Loads the complete baseline schema (backend-spring/src/main/resources/db/baseline/career_bridge_schema.sql).
  3. Loads the doctor/hospital seed (seed_doctors.sql).
  4. Writes backend-spring/.env with DB credentials and a random JWT secret, ONLY if .env does not exist.

  Safe to re-run: tables use CREATE TABLE IF NOT EXISTS and the seed uses INSERT IGNORE / ON DUPLICATE KEY.
  It never drops tables or deletes data.

.EXAMPLE
  .\scripts\setup_mysql_db.ps1 -MysqlBin "C:\Program Files\MySQL\MySQL Server 8.4\bin" -RootPassword "secret"
#>
param(
  [string]$MysqlBin = "",
  [string]$MysqlHost = "127.0.0.1",
  [int]$Port = 3306,
  [string]$RootUser = "root",
  [string]$RootPassword = "",
  [string]$Database = "career_bridge",
  [string]$AppUser = "careerbridge",
  [string]$AppPassword = ""
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dbDir = Join-Path $root "backend-spring\src\main\resources\db"
$schema = Join-Path $dbDir "baseline\career_bridge_schema.sql"
$seed = Join-Path $dbDir "seed_doctors.sql"
$envFile = Join-Path $root "backend-spring\.env"

if ($Database -notmatch '^[A-Za-z0-9_]+$' -or $AppUser -notmatch '^[A-Za-z0-9_]+$') {
  throw "Database and AppUser may only contain letters, digits and underscore."
}
$mysql = if ($MysqlBin) { Join-Path $MysqlBin "mysql.exe" } else { "mysql" }
if (-not (Get-Command $mysql -ErrorAction SilentlyContinue)) { throw "mysql client not found. Pass -MysqlBin <folder containing mysql.exe>." }
foreach ($f in @($schema, $seed)) { if (-not (Test-Path $f)) { throw "Missing file: $f" } }

function New-Secret([int]$bytes) {
  $b = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  ($b | ForEach-Object { $_.ToString("x2") }) -join ""
}
if (-not $AppPassword) { $AppPassword = New-Secret 16 }

# Root password via env var so it never appears in the process list.
$env:MYSQL_PWD = $RootPassword
function Invoke-Sql([string]$sql, [string]$db = "") {
  $cliArgs = @("-u$RootUser", "-h$MysqlHost", "-P$Port", "--default-character-set=utf8mb4")
  if ($db) { $cliArgs += $db }
  $sql | & $mysql @cliArgs
  if ($LASTEXITCODE -ne 0) { throw "MySQL command failed (exit $LASTEXITCODE)." }
}

try {
  Write-Host "1/4 Creating database '$Database' and user '$AppUser'..."
  $pw = $AppPassword.Replace("'", "''")
  Invoke-Sql @"
CREATE DATABASE IF NOT EXISTS ``$Database`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$AppUser'@'localhost' IDENTIFIED BY '$pw';
CREATE USER IF NOT EXISTS '$AppUser'@'127.0.0.1' IDENTIFIED BY '$pw';
GRANT ALL PRIVILEGES ON ``$Database``.* TO '$AppUser'@'localhost';
GRANT ALL PRIVILEGES ON ``$Database``.* TO '$AppUser'@'127.0.0.1';
FLUSH PRIVILEGES;
"@

  Write-Host "2/4 Loading baseline schema..."
  Invoke-Sql (Get-Content $schema -Raw -Encoding UTF8) $Database

  Write-Host "3/4 Loading doctor/hospital seed..."
  Invoke-Sql (Get-Content $seed -Raw -Encoding UTF8) $Database

  if (Test-Path $envFile) {
    Write-Host "4/4 backend-spring\.env already exists - left unchanged. If '$AppUser' was just created, set DB_PASSWORD yourself."
  } else {
    Write-Host "4/4 Writing backend-spring\.env..."
    @"
DB_URL=jdbc:mysql://${MysqlHost}:$Port/${Database}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=$AppUser
DB_PASSWORD=$AppPassword
JWT_SECRET=$(New-Secret 32)
CLIENT_ORIGIN=http://localhost:5173
AI_SERVICE_URL=http://127.0.0.1:8000
AI_INTERNAL_KEY=$(New-Secret 16)
STORAGE_MODE=local
UPLOAD_DIR=./uploads
REDIS_ENABLED=false
KAFKA_ENABLED=false
"@ | Set-Content -Path $envFile -Encoding ascii
  }

  $count = ("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$Database';" | & $mysql "-u$RootUser" "-h$MysqlHost" "-P$Port" -N)
  Write-Host "Done. Tables in '$Database': $count"
} finally {
  Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
}
