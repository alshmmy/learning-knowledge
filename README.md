# 学脉通 · K12 双教材知识图谱与错题自适应系统

一个可在本地跑起来的 K12 全科学习 Web 应用：把知识图谱、前置诊断、分层练习、错题组卷和公式可视化放进同一条学习闭环里，数据保存在本机，不依赖外部账号。

- 前端：React 19 + TypeScript + Vite 8 + Tailwind CSS 4
- 后端：Express 4（`server.ts`，默认端口 3000，同时托管构建产物）
- 打包：PWA（可安装、离线缓存）+ 单文件离线版（`dist-offline/k12-offline.zip`）
- 数据：知识节点、题库、程序性题目以 TS 数据文件内置；错题与自建题目落盘到 `data/`

---

## 功能一览

| 模块 | 做什么 |
| --- | --- |
| 首页概览 | 学习驾驶舱：掌握度、待办、最近错题与快捷入口 |
| 知识图谱 | 双教材（人教等）知识节点网络，按学科/学段查看前置与后继关系 |
| 前置诊断 | 按知识点生成诊断题，定位薄弱环节并回写掌握度 |
| 学科练习 | 分层题库练习，含程序性（过程性）题目与即时反馈 |
| 公式可视化 | 三层可视化实验室（详见下一节） |
| 错题组卷 | 错题归档、筛选组卷、导出；支持拍照识题 |
| 学习报告 | 掌握度趋势与学科分布（`report` 路由） |
| 架构蓝图 | 系统结构说明页（`architecture` 路由） |

辅助能力：拍照识题（本地 OCR）、AI 讲解 / AI 出题（需配置模型密钥）、PWA 离线访问。

### 公式可视化实验室

导航第 5 项「公式可视化」，按三层组织：

| 层级 | 内容 | 接入方式 |
| --- | --- | --- |
| 基础层 | GeoGebra 计算器 / 3D、网络画板、理见 SeeScienceLab | iframe 内嵌 |
| 自研层 | 二次函数、三角形、圆的 JSXGraph 交互画板（参数滑块实时联动） | 本地 JS 库（MIT/LGPL），不依赖外部站点 |
| 高阶拓展 | 物理视界 PhyLens、Vectora、PhET | 新窗口外链（对方设置 `X-Frame-Options: SAMEORIGIN`，无法内嵌） |

Desmos 亦作为外链卡片提供——官方明确不支持被第三方 iframe 内嵌。

---

## 环境要求

- Node.js **20.19+ 或 22.12+**（Vite 8 的要求；代码里用到 `import.meta.dirname`，需 ≥ 20.11），实测 22.23.4 通过
- npm（或 bun，仓库内附 `bun.lock`）
- Python 3（可选，仅用于离线 OCR 引擎 RapidOCR；未安装时自动退回内置 Tesseract.js）

---

## 快速开始

**方式一：一键脚本（推荐）**

```bash
# macOS / Linux
./启动.sh

# Windows
启动.bat
```

脚本会自动完成：安装依赖 → 判断源码是否比构建产物新、必要时重建 → 生成 `.env` → 可选安装 RapidOCR → 启动服务 → 打印当前页面构建时间。停止服务用 `./停止.sh`。

**方式二：手动**

```bash
npm install
npm run build      # 生成 dist/（服务端托管）与 dist-offline/（单文件离线包）
npm run dev        # 等价于 tsx server.ts，端口 3000
```

打开 <http://127.0.0.1:3000/>。

**方式三：离线单文件**

解压 `dist-offline/k12-offline.zip`，双击 `index.html`，无需 Node 环境即可使用（此方式不含服务端 AI / OCR 接口）。

---

## 环境变量

复制 `.env.example` 为 `.env` 后按需填写，全部可留空——留空时以下功能不可用，其余模块照常工作。

| 变量 | 作用 | 必需 |
| --- | --- | --- |
| `DOUBAO_API_KEY` / `DOUBAO_MODEL` / `DOUBAO_VISION_MODEL` | 火山方舟豆包：AI 讲解、AI 出题、跨学科洞察、拍照识题理解 | 否 |
| `QWEN_API_KEY` / `QWEN_MODEL` / `QWEN_VISION_MODEL` | 阿里通义千问，能力同上（可作备用） | 否 |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` | DeepSeek 文本模型 | 否 |
| `KIMI_API_KEY` / `KIMI_MODEL` | Kimi（月之暗面） | 否 |
| `GEMINI_API_KEY` | Gemini（可选，仅国际网络环境） | 否 |
| `APP_URL` | 应用自身对外地址，用于自引用链接 | 否 |
| `PORT` | 覆盖服务端口，默认 3000 | 否 |

密钥只放服务端 `.env`（已被 `.gitignore` 排除），不要写进前端代码。

查看当前生效的模型：

```bash
curl http://127.0.0.1:3000/api/ai/providers
```

---

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` / `npm start` | 启动服务（`tsx server.ts`），默认 3000 |
| `npm run build` | `vite build` + 单文件打包 + 生成 `dist-offline/k12-offline.zip` |
| `npm run build:html` | 仅单文件离线包 |
| `npm run lint` | `tsc --noEmit` 类型检查 |
| `npm run preview` | Vite 预览已构建产物 |
| `npm run clean` | 删除 `dist` 与 `server.js` |

构建产物与依赖不入库：`.gitignore` 已排除 `node_modules/`、`dist/`、`dev-dist/`、`*.log`、`.env*`。**从 GitHub 下载的副本不含 `dist`，首次启动会自动构建。**

---

## 目录结构

```
learning-knowledge/
├─ server.ts              # Express 服务：19 个接口 + 静态托管 + OCR + AI 代理
├─ vite.config.ts         # Vite / PWA / 单文件打包配置
├─ 启动.sh / 启动.bat      # 一键启动（自动安装、构建、重启）
├─ 停止.sh                # 停止本地服务
├─ src/
│  ├─ App.tsx             # 路由与页面装配
│  ├─ components/         # 各视图（TopBar、KnowledgeGraphView、VisualLabView…）
│  ├─ data/               # 内置知识节点、题库、程序性题目
│  ├─ server/             # 服务端模块（本地 OCR、试卷结构化）
│  ├─ hooks/ utils/ types/
├─ scripts/pack-offline.mjs  # 离线单文件打包
├─ tools/ocr/             # RapidOCR worker
├─ public/                # PWA 图标等静态资源
├─ data/                  # 运行时数据：mistakes-db.json、custom-questions-db.json、tessdata/
└─ dist-offline/          # 离线单文件产物（已提交，便于直接分发）
```

---

## 常见问题

**先跑自检**

遇到任何"页面打不开 / 看不到新功能 / 服务起不来"，先执行：

```bash
bash 诊断.sh
```

它会打印当前目录、版本、关键文件、构建产物、响应头、健康检查与端口进程，把输出整段发回即可定位问题。

**改了代码，页面却还是旧的？**

这是最常见的坑，本项目已内置两道保险：

1. `启动.sh` 会比较 `src/`、`index.html`、`vite.config.ts`、`server.ts` 与 `dist/index.html` 的修改时间，源码更新就自动重建；重建后会主动结束占用 3000 的旧进程再启动，避免"旧进程继续服务旧页面"。
2. 服务端 `/api/health` 返回当前构建信息，可用来核对页面是不是新包：

```bash
curl http://127.0.0.1:3000/api/health
# {"ok":true,"build":{"indexMtime":"2026-11-30T13:30:39.878Z","bundle":"index-C3VS9CF_.js"},...}
```

若两者都对得上但界面仍是旧的，就是浏览器 PWA 缓存：在页面按 `Ctrl+Shift+R` 强刷；或 F12 → Application → Service Workers → Unregister 后刷新。

**页面停在「正在启动「学脉通」学习系统…」或提示脚本未能挂载**

典型原因是浏览器缓存了旧版 `index.html`：旧 HTML 指向的脚本文件名在当前构建里已不存在，请求返回 404，页面自然无法挂载。本项目已做三层处理：

1. 服务端对 `index.html` 返回 `Cache-Control: no-store`，不再缓存页面骨架；
2. 页面内置守护逻辑，3 秒内未挂载会**自动带随机参数重载一次**绕过缓存；
3. 仍失败时把真实原因（如"入口脚本加载失败：…"）直接显示在页面上，便于定位。

手动兜底：`Ctrl+Shift+R` 强刷；或在开发者工具 → Application → Service Workers 点 Unregister 后刷新。

**端口 3000 被占用**

```bash
# macOS / Linux：找到并结束占用进程
lsof -ti tcp:3000 | xargs kill
# 或直接换端口
PORT=3100 ./启动.sh
```

**Windows 上 `启动.bat` 卡住或报 tsx 不存在**

先单独执行 `npm install` 确认依赖装全；脚本走的是 `node_modules\.bin\tsx.cmd`，依赖缺失时该文件不存在。

**拍照识题识别率低**

安装本地 OCR 引擎可显著提升：`python3 -m pip install rapidocr_onnxruntime`，装好后重启服务。未安装时自动使用 Tesseract.js（识别率略低但可用）。

**AI 功能点了没反应**

`/api/ai/providers` 全为 `false` 说明没有配置任何密钥，属预期行为；按「环境变量」一节填好并重启即可。

---

## 第三方可视化平台说明

- GeoGebra、网络画板、理见 SeeScienceLab：通过官方 iframe 嵌入分享页面
- JSXGraph：本地引入开源库（MIT / LGPL 双协议），画板代码在本仓库内
- PhyLens、Vectora、PhET、Desmos：以新窗口外链方式引用

本项目仅作非商用的学习与教学用途，未抓取或再分发上述平台的课件资源；如需商用或批量分发，请自行向各平台确认授权。

内置知识节点与题库为教学自建内容，供学习参考，不构成对应教材官方内容。
