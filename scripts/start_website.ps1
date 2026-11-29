# Start the TableTalk website: database, build the pages, then the web server.
# Usage (from the project folder):  powershell -ExecutionPolicy Bypass -File scripts\start_website.ps1
$root = Split-Path -Parent $PSScriptRoot
& "$PSScriptRoot\start_db.ps1"

Push-Location "$root\web"
if (-not (Test-Path "node_modules")) { npm install }
npm run build
$built = $LASTEXITCODE
Pop-Location
if ($built -ne 0) { Write-Host "The website could not be built. See the error above."; exit 1 }

$python = "$root\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) { $python = "python" }
Write-Host ""
Write-Host "Open http://localhost:8000 in your browser. Press Ctrl+C here to stop."
Push-Location $root
& $python -m api.server
Pop-Location
