@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3789 -TimeoutSec 2 | Out-Null } catch { Start-Process -FilePath node -ArgumentList 'server.js' -WindowStyle Hidden; Start-Sleep -Seconds 1 }"
start "" http://127.0.0.1:3789
