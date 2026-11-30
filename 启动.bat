@echo off
cd /d %~dp0
if not exist node_modules call npm install
set REBUILT=0
if not exist dist\index.html (
  call npm run build
  set REBUILT=1
) else (
  for /f %%i in ('powershell -NoProfile -Command "if (Get-ChildItem -Path src,index.html,vite.config.ts,server.ts -Recurse -File | Where-Object {$_.LastWriteTime -gt (Get-Item dist\index.html).LastWriteTime} | Select-Object -First 1) { 'dirty' }"') do (
    if "%%i"=="dirty" (
      call npm run build
      set REBUILT=1
    )
  )
)
if "%REBUILT%"=="1" (
  echo 源码有更新，正在关闭旧服务进程以加载新构建...
  for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do taskkill /F /PID %%p >nul 2>&1
)
set NODE_ENV=production
start "" http://127.0.0.1:3000/
echo 提示：如果浏览器仍显示旧界面，请在页面按 Ctrl+Shift+R 强制刷新。
call node_modules\.bin\tsx.cmd server.ts
