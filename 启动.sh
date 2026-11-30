#!/usr/bin/env bash
# 学脉通 · 本地启动（生产模式，端口默认 3000）
# 兼容 macOS / Linux，不依赖 setsid、fuser 等仅在部分系统存在的命令

cd "$(dirname "$0")" || exit 1

PORT_NUM="${PORT:-3000}"
HOST_ADDR="${HOST:-127.0.0.1}"
URL="http://${HOST_ADDR}:${PORT_NUM}/"

say() { printf '%s\n' "$*"; }

# 结束占用本端口的旧服务（依次尝试 lsof / fuser / ss，适配 macOS 与 Linux）
stop_port_service() {
  if command -v lsof >/dev/null 2>&1; then
    # 只取 LISTEN 状态的进程，避免误杀连到本端口的浏览器客户端
    pids=$(lsof -ti "tcp:${PORT_NUM}" -sTCP:LISTEN 2>/dev/null || true)
    if [ -n "${pids}" ]; then
      kill ${pids} >/dev/null 2>&1 || true
      return 0
    fi
  fi
  if command -v fuser >/dev/null 2>&1; then
    if fuser -k -n tcp "${PORT_NUM}" >/dev/null 2>&1; then return 0; fi
  fi
  if command -v ss >/dev/null 2>&1; then
    pid=$(ss -ltnp 2>/dev/null | grep ":${PORT_NUM} " | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
    if [ -n "${pid}" ]; then
      kill "${pid}" >/dev/null 2>&1 || true
      return 0
    fi
  fi
  return 1
}

service_alive() { curl -sf --max-time 2 "${URL}" >/dev/null 2>&1; }

# 后端 tsx 可执行文件的定位（npm 生成的 .bin 在部分 npm 版本下是符号链接或 .cmd）
find_tsx() {
  if [ -x "./node_modules/.bin/tsx" ]; then
    printf '%s' "./node_modules/.bin/tsx"
    return 0
  fi
  if [ -f "./node_modules/tsx/dist/cli.mjs" ]; then
    printf '%s' "./node_modules/tsx/dist/cli.mjs"
    return 0
  fi
  return 1
}

start_service() {
  tsx_bin=$(find_tsx) || { say "未找到 tsx，请先执行 npm install"; exit 1; }
  case "${tsx_bin}" in
    *.mjs) cmd=(node "${tsx_bin}") ;;
    *) cmd=("${tsx_bin}") ;;
  esac
  if command -v setsid >/dev/null 2>&1; then
    PORT="${PORT_NUM}" HOST="${HOST_ADDR}" NODE_ENV=production \
      setsid nohup "${cmd[@]}" server.ts > server.log 2>&1 < /dev/null &
  else
    PORT="${PORT_NUM}" HOST="${HOST_ADDR}" NODE_ENV=production \
      nohup "${cmd[@]}" server.ts > server.log 2>&1 < /dev/null &
    disown >/dev/null 2>&1 || true
  fi
}

# ---------- 1. 依赖 ----------
if [ ! -d node_modules ]; then
  say "首次运行，正在安装依赖…"
  npm install --no-audit --no-fund || exit 1
fi

# ---------- 2. 构建 ----------
needs_build=0
if [ ! -f dist/index.html ]; then
  needs_build=1
elif [ -n "$(find src index.html vite.config.ts server.ts -newer dist/index.html -print -quit 2>/dev/null)" ]; then
  needs_build=1
fi
if [ "${needs_build}" = "1" ]; then
  say "源码有更新或缺少构建产物，正在构建前端…"
  npm run build || exit 1
fi

# ---------- 3. 环境变量 ----------
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
  else
    : > .env
  fi
  say "已生成 .env（模型密钥可留空，不影响使用）"
fi

# ---------- 4. 离线识题引擎（可选） ----------
if command -v python3 >/dev/null 2>&1; then
  if ! python3 -c "import rapidocr_onnxruntime" >/dev/null 2>&1; then
    say "首次运行：正在安装离线识题引擎（RapidOCR）…"
    python3 -m pip install --quiet rapidocr_onnxruntime \
      || say "安装失败，将自动退回内置 Tesseract 引擎（识别率略低）"
  fi
fi

# ---------- 5. 启动 / 重启 ----------
read_mode() {
  curl -sf --max-time 3 "http://${HOST_ADDR}:${PORT_NUM}/api/health" 2>/dev/null \
    | tr -d '\n' \
    | sed -n 's/.*"mode":"\([^"]*\)".*/\1/p'
}

read_stamp() {
  curl -sf --max-time 3 "http://${HOST_ADDR}:${PORT_NUM}/api/health" 2>/dev/null \
    | tr -d '\n' \
    | sed -n 's/.*"indexMtime":"\([^"]*\)".*/\1/p'
}

wait_ready() {
  i=0
  while [ "${i}" -lt 60 ]; do
    if service_alive; then return 0; fi
    sleep 0.5
    i=$((i + 1))
  done
  return 1
}

STAMP=$(read_stamp)
MODE=$(read_mode)

if service_alive; then
  if [ "${needs_build}" = "1" ]; then
    say "检测到端口 ${PORT_NUM} 上已有旧服务，正在重启以加载新构建…"
    stop_port_service || true
    sleep 1
    start_service
    wait_ready || { say "重启超时，请查看 server.log"; tail -n 20 server.log 2>/dev/null; exit 1; }
    STAMP=$(read_stamp)
  elif [ "${MODE}" != "production" ] || [ -z "${STAMP}" ]; then
    # 端口被别的程序占着（例如残留的开发模式进程），生产构建根本没在服务
    say "端口 ${PORT_NUM} 上运行的不是生产构建（模式：${MODE:-未知}），正在重启为生产模式…"
    stop_port_service || true
    sleep 1
    start_service
    wait_ready || { say "重启超时，请查看 server.log"; tail -n 20 server.log 2>/dev/null; exit 1; }
    STAMP=$(read_stamp)
  else
    say "服务已在运行：${URL}"
  fi
else
  start_service
  if wait_ready; then
    say "已启动：${URL}（日志 server.log）"
    STAMP=$(read_stamp)
  else
    say "启动超时，请查看 server.log"
    tail -n 20 server.log 2>/dev/null || true
    exit 1
  fi
fi

# ---------- 6. 构建信息与提示 ----------
if [ -n "${STAMP}" ]; then
  say "当前页面构建时间：${STAMP}"
else
  say "警告：未能读取构建信息，页面可能不是最新的生产构建，请检查 server.log"
fi
say "提示：如果浏览器仍显示旧界面，请按 Ctrl+Shift+R 强制刷新（浏览器缓存的旧页面会指向已删除的旧脚本）。"

# ---------- 7. 打开浏览器 ----------
if command -v open >/dev/null 2>&1; then
  open "${URL}" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "${URL}" >/dev/null 2>&1 || true
fi

exit 0
