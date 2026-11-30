@echo off
cd /d %~dp0
if not exist node_modules call npm install
if not exist dist call npm run build
set NODE_ENV=production
start "" http://127.0.0.1:3000/
call node_modules\.bin\tsx.cmd server.ts
