# Pasa el backend a PostgreSQL: crea usuario y base, actualiza .env, aplica migraciones y seed.
# Uso (con "npm run dev" detenido):  powershell -ExecutionPolicy Bypass -File scripts\setup-postgres.ps1
param(
    [string]$Psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe',
    [int]$Port = 5432
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

# Contrasena aleatoria para el usuario de la aplicacion (solo queda en .env).
$password = [guid]::NewGuid().ToString('N')

$sql = @"
SELECT 'CREATE ROLE musicshop LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'musicshop')\gexec
ALTER ROLE musicshop CREATEDB PASSWORD '$password';
SELECT 'CREATE DATABASE musicshop OWNER musicshop' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'musicshop')\gexec
"@

Write-Host 'Escribe la contrasena del superusuario "postgres":'
$sql | & $Psql -h localhost -p $Port -U postgres -d postgres -v ON_ERROR_STOP=1 -q
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base. .env no se ha modificado.' }

$url = "DATABASE_URL=`"postgresql://musicshop:$password@localhost:$Port/musicshop?schema=public`""
$lines = @(Get-Content .env -Encoding UTF8 | Where-Object { $_ -notmatch '^\s*DATABASE_URL\s*=' }) + $url
[IO.File]::WriteAllLines((Join-Path $PWD '.env'), [string[]]$lines)
$env:DATABASE_URL = $null

npm run db:deploy
if ($LASTEXITCODE -ne 0) { throw 'Fallaron las migraciones.' }
npm run db:generate
if ($LASTEXITCODE -ne 0) { throw 'No se pudo generar el cliente Prisma (detén npm run dev y repite).' }
npm run db:seed
if ($LASTEXITCODE -ne 0) { throw 'Fallo el seed.' }

Write-Host 'Listo: el backend usa PostgreSQL. Arranca con: npm run dev'
