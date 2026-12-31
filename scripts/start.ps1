# Build and start the app on Windows.
Set-Location "$PSScriptRoot/.."

docker build -t pm .
if ($LASTEXITCODE -ne 0) { exit 1 }

docker rm -f pm 2>$null | Out-Null
docker run -d --name pm --env-file .env -v pm-data:/data -p 127.0.0.1:8000:8000 pm | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

# Wait until the app responds.
foreach ($attempt in 1..30) {
    try {
        Invoke-WebRequest -UseBasicParsing http://localhost:8000/api/health | Out-Null
        Write-Host "Running at http://localhost:8000"
        exit 0
    } catch {
        Start-Sleep -Seconds 1
    }
}

Write-Host "The app did not respond. Run 'docker logs pm' to see why."
exit 1
