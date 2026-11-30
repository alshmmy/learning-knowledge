#!/usr/bin/env bash
# 学脉通 · 环境自检（macOS / Linux 通用）
# 用法：bash 诊断.sh     或指定端口：PORT=3100 bash 诊断.sh
# 把输出整段复制回来即可定位问题

cd "$(dirname "$0")" || exit 1

PORT_NUM="${PORT:-3000}"
BASE="http://127.0.0.1:${PORT_NUM}"
say() { printf '%s\n' "$*"; }

say "==== 1. 当前目录 ===="
pwd

say ""
say "==== 2. 版本信息 ===="
if [ -d .git ]; then
  git log --oneline -3 2>/dev/null
  git status --short 2>/dev/null | head -5
else
  say "非 git 目录（很可能是 ZIP 下载的副本，无法确认版本）"
fi

say ""
say "==== 3. 关键源码是否为新版 ===="
if [ -f src/components/VisualLabView.tsx ]; then
  say "OK  src/components/VisualLabView.tsx 存在（$(wc -c < src/components/VisualLabView.tsx | tr -d ' ') 字节）"
else
  say "缺失 src/components/VisualLabView.tsx → 这份源码是旧版，缺少公式可视化模块"
fi
if grep -q "公式可视化" src/components/TopBar.tsx 2>/dev/null; then
  say "OK  TopBar.tsx 含「公式可视化」导航项"
else
  say "TopBar.tsx 不含该导航项 → 源码是旧版"
fi

say ""
say "==== 4. 构建产物 ===="
if [ -f dist/index.html ]; then
  say "dist/index.html 修改时间：$(date -r dist/index.html '+%Y-%m-%d %H:%M:%S' 2>/dev/null || stat -c '%y' dist/index.html 2>/dev/null)"
  bundle=$(grep -o 'assets/index-[A-Za-z0-9_-]*\.js' dist/index.html 2>/dev/null | head -1)
  say "dist/index.html 引用的入口脚本：${bundle:-未找到（可能不是构建产物）}"
  if [ -n "${bundle}" ] && [ -f "dist/${bundle}" ]; then
    say "OK  该脚本文件存在"
  else
    say "异常：dist 里找不到该脚本文件 → 构建不完整，请重新 npm run build"
  fi
  if grep -q "indexMtime" dist/index.html 2>/dev/null || grep -q "nocache" dist/index.html 2>/dev/null; then
    say "OK  index.html 含最新守护逻辑"
  else
    say "index.html 为旧版守护逻辑 → 未重新构建"
  fi
else
  say "没有 dist 目录 → 还没构建过（运行 ./启动.sh 会自动构建）"
fi

say ""
say "==== 5. 服务响应头（关键：应为 no-store）===="
curl -sI --max-time 5 "${BASE}/" 2>/dev/null | grep -i -E "HTTP/|cache-control|content-type" || say "无法连接 ${BASE}"

say ""
say "==== 6. 健康检查（关键：应有 mode production 与 build）===="
curl -s --max-time 5 "${BASE}/api/health" 2>/dev/null || say "接口无响应"
say ""

say ""
say "==== 7. 端口与进程 ===="
if command -v lsof >/dev/null 2>&1; then
  pids=$(lsof -ti "tcp:${PORT_NUM}" -sTCP:LISTEN 2>/dev/null)
  if [ -n "${pids}" ]; then
    for p in ${pids}; do
      ps -o pid,etime,command -p "${p}" | tail -1
    done
  else
    say "端口 ${PORT_NUM} 无监听进程"
  fi
else
  say "没有 lsof 命令，跳过"
fi

say ""
say "==== 自检结束：把以上内容整段发回即可 ===="
