# Build and start the app on Windows.
Set-Location "$PSScriptRoot/.."

docker build -t pm .
if ($LASTEXITCODE -ne 0) { exit 1 }

docker rm -f pm 2>$null | Out-Null
docker run -d --name pm --env-file .env -p 127.0.0.1:8000:8000 pm | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Running at http://localhost:8000"
