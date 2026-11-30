@echo off
cd /d %~dp0
if not exist node_modules call npm install
if not exist dist\index.html (
  call npm run build
) else (
  for /f %%i in ('powershell -NoProfile -Command "if (Get-ChildItem -Path src,index.html,vite.config.ts,server.ts -Recurse -File | Where-Object {$_.LastWriteTime -gt (Get-Item dist\index.html).LastWriteTime} | Select-Object -First 1) { 'dirty' }"') do (
    if "%%i"=="dirty" call npm run build
  )
)
set NODE_ENV=production
start "" http://127.0.0.1:3000/
call node_modules\.bin\tsx.cmd server.ts
