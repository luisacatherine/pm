# Stop the app on Windows.
docker rm -f pm | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Stopped"
