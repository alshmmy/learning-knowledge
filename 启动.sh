#!/usr/bin/env bash
# 学脉通 · 本地启动（生产模式，端口 3000）
set -u
cd "$(dirname "$0")"
PORT_NUM=3000
URL="http://127.0.0.1:${PORT_NUM}/"

if [ ! -d node_modules ]; then
  echo "首次运行，正在安装依赖…"
  npm install --no-audit --no-fund || exit 1
fi
needs_build=0
if [ ! -f dist/index.html ]; then
  needs_build=1
elif [ -n "$(find src index.html vite.config.ts server.ts -newer dist/index.html -print -quit 2>/dev/null)" ]; then
  needs_build=1
fi
if [ "$needs_build" = "1" ]; then
  echo "源码有更新或缺少构建产物，正在构建前端…"
  npm run build || exit 1
fi
if [ ! -f .env ]; then
  cp .env.example .env
  echo "已生成 .env（模型密钥可留空，不影响使用）"
fi

# 离线识题引擎（RapidOCR）：本地 CPU 推理，不需要任何 API Key
if command -v python3 >/dev/null 2>&1; then
  if ! python3 -c "import rapidocr_onnxruntime" >/dev/null 2>&1; then
    echo "首次运行：正在安装离线识题引擎（RapidOCR）…"
    python3 -m pip install --quiet rapidocr_onnxruntime \
      || echo "安装失败，将自动退回内置 Tesseract 引擎（识别率略低）"
  fi
fi

if curl -sf "$URL" >/dev/null 2>&1; then
  echo "服务已在运行：$URL"
else
  PORT="$PORT_NUM" setsid nohup env NODE_ENV=production ./node_modules/.bin/tsx server.ts > server.log 2>&1 < /dev/null &
  for i in $(seq 1 40); do
    curl -sf "$URL" >/dev/null 2>&1 && break
    sleep 0.5
  done
  echo "已启动：$URL（日志 server.log）"
fi

if command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1 || true; fi
