@echo off
setlocal
cd /d "%~dp0"
title Little Supermarket
powershell.exe -NoProfile -Command "$url='http://127.0.0.1:5174/'; function Test-GameServer {try{return (New-Object Net.WebClient).DownloadString($url+'ready') -eq 'Little Supermarket'}catch{return $false}}; if(!(Test-GameServer)){$node=(Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source; if(!$node){$root=(Get-AppxPackage 'OpenAI.CodexPrimaryRuntime*' | Select-Object -First 1).InstallLocation; if($root){$node=Join-Path $root 'dependencies\node\bin\node.exe'}}; if($node -and (Test-Path -LiteralPath $node)){Start-Process -FilePath $node -WorkingDirectory (Get-Location).Path -ArgumentList 'server/play.mjs' -WindowStyle Hidden; Start-Sleep -Milliseconds 900}}; if(Test-GameServer){Start-Process $url;exit 0};exit 1"
if errorlevel 1 start "" "%~dp0Little-Supermarket.html"
