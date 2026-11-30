#!/usr/bin/env bash
# 停止本地服务（方括号写法可避免 pgrep 匹配到脚本自身）
pids=$(pgrep -f "[t]sx server.ts" || true)
if [ -n "$pids" ]; then kill $pids 2>/dev/null && echo "已停止"; else echo "没有运行中的服务"; fi
