import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import JSZip from 'jszip';
import { createWorker } from 'tesseract.js';
import compression from 'compression';
import { structurePaper, textToOcrLines } from './src/server/paperStructurer';
import { recognizeWithRapidOcr } from './src/server/localOcr';

dotenv.config();

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Allow compressed base64 mistake photos & PDF/Word documents up to 14MB
app.use(express.json({ limit: '14mb' }));
// gzip：主包 1.8MB → 约 500KB，弱网/平板首屏明显更快
app.use(
  compression({
    threshold: 1024,
    level: 6,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    },
  })
);

// ================= Server-Side Mistake Database (JSON File Store) =================
const DATA_DIR = path.resolve(__dirname, 'data');
const MISTAKES_DB_PATH = path.join(DATA_DIR, 'mistakes-db.json');
const CUSTOM_QUESTIONS_DB_PATH = path.join(DATA_DIR, 'custom-questions-db.json');

interface StoredCustomQuestion {
  id: string;
  type: 'choice' | 'multi_choice' | 'fill_blank' | 'judge';
  stage: 'primary' | 'junior' | 'senior';
  gradeLabel: string;
  subject: string;
  knowledgeNodeId: string;
  title: string;
  stem: string;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  correctJudge?: boolean;
  correctAnswers?: string[];
  blankPlaceholder?: string;
  blankUnit?: string;
  difficulty: '基础' | '进阶' | '压轴';
  analysis: string;
  defaultDiagnostic: {
    problemType: string;
    errorPoint: string;
    rootCauseNodeId: string;
    rootCauseReason: string;
  };
  extensionQuestionIds: string[];
  source: 'doubao' | 'custom';
  createdAt: string;
  edition?: 'shanghai' | 'renjiao' | 'general';
  district?: string;
  examYear?: string;
  examType?: string;
  photoDataUrl?: string;
}

interface StoredMistakeRecord {
  id: string;
  questionId: string;
  selectedOptionIndex?: number;
  userAnswerDisplay: string;
  timestamp: string;
  errorType: string;
  problemPoint: string;
  errorPoint: string;
  linkedFoundationNodeId: string;
  rootCauseReason: string;
  personalNote: string;
  retryCount: number;
  consecutiveCorrect: number;
  status: 'unmastered' | 'reviewing' | 'mastered';
  photoDataUrl?: string;
  isCustomUpload?: boolean;
  customQuestion?: {
    id: string;
    type: 'choice' | 'multi_choice' | 'fill_blank' | 'judge';
    stage: 'primary' | 'junior' | 'senior';
    gradeLabel: string;
    subject: string;
    knowledgeNodeId: string;
    title: string;
    stem: string;
    correctAnswers?: string[];
    analysis: string;
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readMistakesDb(): StoredMistakeRecord[] {
  ensureDataDir();
  if (!fs.existsSync(MISTAKES_DB_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(MISTAKES_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** 原子写：先写临时文件再 rename，避免进程中断留下半截 JSON 损坏数据 */
function writeJsonAtomic(filePath: string, data: unknown) {
  ensureDataDir();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function writeMistakesDb(records: StoredMistakeRecord[]) {
  writeJsonAtomic(MISTAKES_DB_PATH, records);
}

function isSafeImageDataUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 5_500_000;
}

function readCustomQuestionsDb(): StoredCustomQuestion[] {
  ensureDataDir();
  if (!fs.existsSync(CUSTOM_QUESTIONS_DB_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(CUSTOM_QUESTIONS_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCustomQuestionsDb(records: StoredCustomQuestion[]) {
  writeJsonAtomic(CUSTOM_QUESTIONS_DB_PATH, records);
}

const VALID_SUBJECTS = new Set([
  'math',
  'chinese',
  'english',
  'physics',
  'chemistry',
  'biology',
  'history',
  'geography',
  'politics',
  'science',
]);

function sanitizeCustomQuestionPayload(
  raw: Record<string, unknown>
): { ok: true; record: StoredCustomQuestion } | { ok: false; error: string } {
  const stem = typeof raw.stem === 'string' ? raw.stem.trim().slice(0, 3000) : '';
  if (!stem) {
    return { ok: false, error: '题目题干不能为空。' };
  }

  const qType: StoredCustomQuestion['type'] =
    raw.type === 'choice' ||
    raw.type === 'multi_choice' ||
    raw.type === 'fill_blank' ||
    raw.type === 'judge'
      ? raw.type
      : 'choice';

  const stage: StoredCustomQuestion['stage'] =
    raw.stage === 'primary' || raw.stage === 'junior' || raw.stage === 'senior'
      ? raw.stage
      : 'junior';

  const subject =
    typeof raw.subject === 'string' && VALID_SUBJECTS.has(raw.subject.trim())
      ? raw.subject.trim()
      : 'math';

  const knowledgeNodeId =
    typeof raw.knowledgeNodeId === 'string' &&
    /^[a-z0-9_]{3,64}$/i.test(raw.knowledgeNodeId.trim())
      ? raw.knowledgeNodeId.trim()
      : 'jun_math_eq';

  const gradeLabel =
    typeof raw.gradeLabel === 'string' && raw.gradeLabel.trim()
      ? raw.gradeLabel.trim().slice(0, 24)
      : '通用年级';

  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 140)
      : '家长拍照录入题目';

  const difficulty: StoredCustomQuestion['difficulty'] =
    raw.difficulty === '基础' || raw.difficulty === '进阶' || raw.difficulty === '压轴'
      ? raw.difficulty
      : '进阶';

  const analysis =
    typeof raw.analysis === 'string' && raw.analysis.trim()
      ? raw.analysis.trim().slice(0, 2000)
      : '请结合题目条件与关联知识点公式逐步推导验证。';

  let safePhotoDataUrl: string | undefined;
  if (raw.photoDataUrl !== undefined && raw.photoDataUrl !== '') {
    if (!isSafeImageDataUrl(raw.photoDataUrl)) {
      return {
        ok: false,
        error: '原题照片格式不支持或超过 5MB 限制（仅允许 JPG/PNG/WebP）。',
      };
    }
    safePhotoDataUrl = raw.photoDataUrl;
  }

  const options =
    Array.isArray(raw.options) && (qType === 'choice' || qType === 'multi_choice')
      ? raw.options
          .filter((o): o is string => typeof o === 'string')
          .map((o) => o.trim().slice(0, 400))
          .filter(Boolean)
          .slice(0, 5)
      : undefined;

  if ((qType === 'choice' || qType === 'multi_choice') && (!options || options.length < 2)) {
    return { ok: false, error: '选择题至少需要提供 2 个有效选项。' };
  }

  const correctIndex =
    qType === 'choice' && options
      ? Math.max(0, Math.min(options.length - 1, Number(raw.correctIndex) || 0))
      : undefined;

  const correctIndices =
    qType === 'multi_choice' && options && Array.isArray(raw.correctIndices)
      ? Array.from(
          new Set(
            raw.correctIndices
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 0 && n < options.length)
          )
        ).sort((a, b) => a - b)
      : undefined;

  const correctJudge =
    qType === 'judge'
      ? typeof raw.correctJudge === 'boolean'
        ? raw.correctJudge
        : true
      : undefined;

  const correctAnswers =
    qType === 'fill_blank'
      ? (Array.isArray(raw.correctAnswers) ? raw.correctAnswers : [raw.correctAnswers])
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim().slice(0, 300))
          .filter(Boolean)
          .slice(0, 6)
      : undefined;

  if (qType === 'fill_blank' && (!correctAnswers || correctAnswers.length === 0)) {
    return { ok: false, error: '填空题必须至少填写一个参考答案。' };
  }

  const rawDiag =
    raw.defaultDiagnostic && typeof raw.defaultDiagnostic === 'object'
      ? (raw.defaultDiagnostic as Record<string, unknown>)
      : {};

  const safeId =
    typeof raw.id === 'string' && /^[A-Za-z0-9_-]{4,80}$/.test(raw.id.trim())
      ? raw.id.trim()
      : `q_scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const edition =
    raw.edition === 'shanghai' || raw.edition === 'renjiao' || raw.edition === 'general'
      ? raw.edition
      : undefined;
  const district =
    typeof raw.district === 'string' && raw.district.trim()
      ? raw.district.trim().slice(0, 24)
      : undefined;
  const examYear =
    typeof raw.examYear === 'string' && raw.examYear.trim()
      ? raw.examYear.trim().slice(0, 12)
      : undefined;
  const examType =
    typeof raw.examType === 'string' && raw.examType.trim()
      ? raw.examType.trim().slice(0, 24)
      : undefined;

  return {
    ok: true,
    record: {
      id: safeId,
      type: qType,
      stage,
      gradeLabel,
      subject,
      knowledgeNodeId,
      title,
      stem,
      options,
      correctIndex,
      correctIndices,
      correctJudge,
      correctAnswers,
      blankPlaceholder:
        typeof raw.blankPlaceholder === 'string'
          ? raw.blankPlaceholder.trim().slice(0, 80)
          : undefined,
      blankUnit:
        typeof raw.blankUnit === 'string' ? raw.blankUnit.trim().slice(0, 24) : undefined,
      difficulty,
      analysis,
      defaultDiagnostic: {
        problemType:
          typeof rawDiag.problemType === 'string' && rawDiag.problemType.trim()
            ? rawDiag.problemType.trim().slice(0, 80)
            : '拍照录入题目错因分析',
        errorPoint:
          typeof rawDiag.errorPoint === 'string' && rawDiag.errorPoint.trim()
            ? rawDiag.errorPoint.trim().slice(0, 500)
            : '请核对关键步骤与公式适用前提。',
        rootCauseNodeId:
          typeof rawDiag.rootCauseNodeId === 'string' &&
          /^[a-z0-9_]{3,64}$/i.test(rawDiag.rootCauseNodeId.trim())
            ? rawDiag.rootCauseNodeId.trim()
            : knowledgeNodeId,
        rootCauseReason:
          typeof rawDiag.rootCauseReason === 'string' && rawDiag.rootCauseReason.trim()
            ? rawDiag.rootCauseReason.trim().slice(0, 400)
            : '建议结合对应知识点图谱巩固前置基础。',
      },
      extensionQuestionIds: [],
      source: raw.source === 'doubao' ? 'doubao' : 'custom',
      createdAt:
        typeof raw.createdAt === 'string' && raw.createdAt.trim()
          ? raw.createdAt.trim().slice(0, 32)
          : new Date().toISOString().slice(0, 16).replace('T', ' '),
      edition,
      district,
      examYear,
      examType,
      photoDataUrl: safePhotoDataUrl,
    },
  };
}

// ================= Domestic Chinese AI & Gemini Gateway =================
type AiProviderId = 'doubao' | 'qwen' | 'deepseek' | 'kimi' | 'gemini';

interface DomesticProviderConfig {
  id: Exclude<AiProviderId, 'gemini'>;
  label: string;
  endpoint: string;
  apiKey: string | undefined;
  textModel: string;
  visionModel?: string;
  secretEnvName: string;
}

function getDomesticProviders(): Record<Exclude<AiProviderId, 'gemini'>, DomesticProviderConfig> {
  return {
    doubao: {
      id: 'doubao',
      label: '豆包 Doubao（火山方舟）',
      endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      apiKey: process.env.DOUBAO_API_KEY?.trim(),
      textModel: process.env.DOUBAO_MODEL?.trim() || 'doubao-1-5-pro-32k-250115',
      visionModel: process.env.DOUBAO_VISION_MODEL?.trim() || 'doubao-1-5-vision-pro-32k-250115',
      secretEnvName: 'DOUBAO_API_KEY',
    },
    qwen: {
      id: 'qwen',
      label: '通义千问 Qwen（阿里云）',
      endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      apiKey: process.env.QWEN_API_KEY?.trim(),
      textModel: process.env.QWEN_MODEL?.trim() || 'qwen-plus',
      visionModel: process.env.QWEN_VISION_MODEL?.trim() || 'qwen-vl-max',
      secretEnvName: 'QWEN_API_KEY',
    },
    deepseek: {
      id: 'deepseek',
      label: 'DeepSeek（深度求索）',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      apiKey: process.env.DEEPSEEK_API_KEY?.trim(),
      textModel: process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
      secretEnvName: 'DEEPSEEK_API_KEY',
    },
    kimi: {
      id: 'kimi',
      label: 'Kimi（月之暗面）',
      endpoint: 'https://api.moonshot.cn/v1/chat/completions',
      apiKey: process.env.KIMI_API_KEY?.trim(),
      textModel: process.env.KIMI_MODEL?.trim() || 'moonshot-v1-8k',
      secretEnvName: 'KIMI_API_KEY',
    },
  };
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callOpenAiCompatibleProvider(
  cfg: DomesticProviderConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: unknown }[],
  options?: { useVision?: boolean; jsonMode?: boolean }
): Promise<string> {
  if (!cfg.apiKey) {
    throw new Error(
      `服务端未配置 ${cfg.label} 密钥（${cfg.secretEnvName}）。请在环境变量 / Secrets 面板中添加 ${cfg.secretEnvName} 后使用。`
    );
  }
  const model = options?.useVision ? cfg.visionModel || cfg.textModel : cfg.textModel;

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: 0.4,
  };
  if (options?.jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const upstream = await fetch(cfg.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`${cfg.label} 接口返回错误 (${upstream.status})：${errText.slice(0, 220)}`);
  }

  const data = (await upstream.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error(`${cfg.label} 未返回有效文本内容`);
  }
  return content;
}

// ================= Health & AI Provider Status =================
// 当前正在对外提供服务的构建信息，用来一眼确认"页面到底是新包还是旧包"
function readBuildStamp() {
  try {
    const distDir = path.resolve(__dirname, 'dist');
    const indexFile = path.join(distDir, 'index.html');
    const stat = fs.statSync(indexFile);
    let bundle: string | null = null;
    try {
      bundle =
        fs
          .readdirSync(path.join(distDir, 'assets'))
          .filter((f) => /^index-.*\.js$/.test(f))
          .sort()[0] ?? null;
    } catch {
      bundle = null;
    }
    return { indexMtime: stat.mtime.toISOString(), bundle };
  } catch {
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  const providers = getDomesticProviders();
  res.json({
    ok: true,
    mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    build: readBuildStamp(),
    providers: {
      doubao: Boolean(providers.doubao.apiKey),
      qwen: Boolean(providers.qwen.apiKey),
      deepseek: Boolean(providers.deepseek.apiKey),
      kimi: Boolean(providers.kimi.apiKey),
      gemini: Boolean(createGeminiClient()),
    },
  });
});

// ================= Local Offline OCR Engine (Tesseract + Ghostscript) =================
const TESSDATA_DIR = path.join(DATA_DIR, 'tessdata');
let ocrWorkerPromise: Promise<Awaited<ReturnType<typeof createWorker>>> | null = null;
let ocrQueue: Promise<unknown> = Promise.resolve();

async function getOcrWorker() {
  if (!ocrWorkerPromise) {
    const hasLocalTrainedData = fs.existsSync(
      path.join(TESSDATA_DIR, 'chi_sim.traineddata.gz')
    );
    ocrWorkerPromise = createWorker('chi_sim', 1, {
      ...(hasLocalTrainedData ? { langPath: TESSDATA_DIR, gzip: true } : {}),
      cachePath: path.join(os.tmpdir(), 'xuematong-tesscache'),
    });
  }
  return ocrWorkerPromise;
}

function cleanOcrExamText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
    .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
    .replace(/(?:^|\n)\s*([A-D])\s*[．.、。]\s*/gm, '\n$1. ')
    .replace(/[ \t]+([A-D])\s*[．.、]\s*/g, '  $1. ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function recognizeImageBufferWithTesseract(buf: Buffer): Promise<string> {
  const run = ocrQueue.then(async () => {
    const worker = await getOcrWorker();
    const result = await worker.recognize(buf);
    return cleanOcrExamText(result?.data?.text ?? '');
  });
  ocrQueue = run.catch(() => {});
  return run;
}

app.get('/download/k12-offline.html', (_req, res) => {
  const offlineHtmlPath = path.resolve(__dirname, 'dist-offline', 'index.html');
  if (!fs.existsSync(offlineHtmlPath)) {
    res
      .status(404)
      .type('text/plain; charset=utf-8')
      .send('离线单文件版尚未构建，请先运行 npm run build:html。');
    return;
  }
  res.download(offlineHtmlPath, '学脉通-点我直接打开.html');
});

app.get('/download/k12-offline.zip', (_req, res) => {
  const offlineZipPath = path.resolve(__dirname, 'dist-offline', 'k12-offline.zip');
  if (!fs.existsSync(offlineZipPath)) {
    res
      .status(404)
      .type('text/plain; charset=utf-8')
      .send('离线压缩包尚未构建，请先运行 npm run build:html。');
    return;
  }
  res.download(offlineZipPath, '学脉通-手机电脑离线包.zip');
});

app.get('/offline', (req, res) => {
  const ua = String(req.headers['user-agent'] || '').toLowerCase();
  const isWeChatOrQQ = /micromessenger|qq\//.test(ua);
  const offlineZipExists = fs.existsSync(
    path.resolve(__dirname, 'dist-offline', 'k12-offline.zip')
  );
  const offlineHtmlExists = fs.existsSync(
    path.resolve(__dirname, 'dist-offline', 'index.html')
  );

  res.type('html').send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>下载离线包 / 安装到桌面 · 学脉通</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px 16px 40px;
      background: #f7f8fa;
      color: #0f172a;
      font-family: 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, -apple-system, sans-serif;
    }
    .card {
      max-width: 480px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 22px 20px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
    }
    h1 { font-size: 18px; margin: 0 0 6px; color: #0f172a; }
    .sub { font-size: 13px; color: #64748b; line-height: 1.5; margin: 0 0 18px; }
    .warn {
      background: #fffbeb;
      border: 1px solid #fde68a;
      color: #92400e;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 13px;
      line-height: 1.6;
      margin-bottom: 16px;
    }
    .btn {
      display: block;
      width: 100%;
      text-align: center;
      text-decoration: none;
      padding: 12px 16px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 10px;
    }
    .btn-primary { background: #1d4ed8; color: #ffffff; }
    .btn-secondary { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .btn-ghost { background: #f8fafc; color: #334155; border: 1px solid #e2e8f0; }
    .guide {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      font-size: 12.5px;
      color: #475569;
      line-height: 1.7;
    }
    .guide b { color: #0f172a; }
  </style>
</head>
<body>
  <div class="card">
    <h1>学脉通 · 102知识点 50,800题离线包（含上教版 / 人教版）</h1>
    <p class="sub">内置小学到高中全学科 102 个知识点与 50,800 道分级题目（含上教版与人教版双教材题库），支持自动拍照识题与 Word/PDF 批量导入、零配置使用。</p>
    ${
      isWeChatOrQQ
        ? `<div class="warn"><b>当前正在微信/QQ内打开：</b>微信内置窗口会限制直接下载或保存桌面图标。请点击右上角 <b>···</b>，选择 <b>在默认浏览器打开（Safari / 华为浏览器）</b> 后再操作！</div>`
        : ''
    }
    <a class="btn btn-primary" href="/">1. 直接进入应用（可添加到手机桌面离线用）</a>
    ${
      offlineZipExists
        ? `<a class="btn btn-secondary" href="/download/k12-offline.zip" download="学脉通-手机电脑离线包.zip">2. 下载离线压缩包（.zip）</a>`
        : ''
    }
    ${
      offlineHtmlExists
        ? `<a class="btn btn-ghost" href="/download/k12-offline.html" download="学脉通-点我直接打开.html">3. 下载单文件版（.html，免解压直接用）</a>`
        : ''
    }
    <div class="guide">
      <b>苹果手机（Safari）：</b>点击按钮 1 进入后，点底部「分享」图标 → <b>添加到主屏幕</b>，即可像 App 一样桌面点开且断网可用。<br/>
      <b>华为手机（华为浏览器）：</b>进入后点底部菜单 → <b>添加到桌面 / 安装应用</b>；或下载离线包解压后用「华为浏览器」打开 <code>.html</code>。<br/>
      <b>电脑：</b>下载后直接双击 <code>.html</code> 即可使用。
    </div>
  </div>
</body>
</html>`);
});

app.get('/api/ai/providers', (_req, res) => {
  const providers = getDomesticProviders();
  res.json({
    providers: [
      { id: 'doubao', label: providers.doubao.label, configured: Boolean(providers.doubao.apiKey), supportsVision: true },
      { id: 'qwen', label: providers.qwen.label, configured: Boolean(providers.qwen.apiKey), supportsVision: true },
      { id: 'deepseek', label: providers.deepseek.label, configured: Boolean(providers.deepseek.apiKey), supportsVision: false },
      { id: 'kimi', label: providers.kimi.label, configured: Boolean(providers.kimi.apiKey), supportsVision: false },
      { id: 'gemini', label: 'Gemini（海外通道）', configured: Boolean(createGeminiClient()), supportsVision: true },
    ],
  });
});

// ================= Mistake Database CRUD Routes =================
app.get('/api/mistakes', (_req, res) => {
  const records = readMistakesDb();
  res.json({ mistakes: records });
});

app.post('/api/mistakes', (req, res) => {
  const body = req.body ?? {};
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  const stem = typeof body.stem === 'string' ? body.stem.trim().slice(0, 2000) : '';
  const stage = ['primary', 'junior', 'senior'].includes(body.stage) ? body.stage : 'junior';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : 'math';
  const gradeLabel = typeof body.gradeLabel === 'string' ? body.gradeLabel.trim().slice(0, 30) : '通用年级';
  const userAnswerDisplay =
    typeof body.userAnswerDisplay === 'string' ? body.userAnswerDisplay.trim().slice(0, 300) : '拍照错题';
  const correctAnswer =
    typeof body.correctAnswer === 'string' ? body.correctAnswer.trim().slice(0, 300) : '';
  const errorType =
    typeof body.errorType === 'string' && body.errorType.trim()
      ? body.errorType.trim().slice(0, 80)
      : '拍照上传错题';
  const errorPoint =
    typeof body.errorPoint === 'string' && body.errorPoint.trim()
      ? body.errorPoint.trim().slice(0, 500)
      : '待结合知识点进一步剖析错因';
  const linkedFoundationNodeId =
    typeof body.linkedFoundationNodeId === 'string' && body.linkedFoundationNodeId.trim()
      ? body.linkedFoundationNodeId.trim()
      : 'pri_math_ratio';
  const rootCauseReason =
    typeof body.rootCauseReason === 'string' && body.rootCauseReason.trim()
      ? body.rootCauseReason.trim().slice(0, 400)
      : '建议对照关联基础知识点进行巩固练习';
  const analysis =
    typeof body.analysis === 'string' && body.analysis.trim()
      ? body.analysis.trim().slice(0, 1000)
      : '请结合错因分析与标准答案进行重做巩固。';
  const personalNote =
    typeof body.personalNote === 'string' ? body.personalNote.trim().slice(0, 500) : '';

  if (!stem && !isSafeImageDataUrl(body.photoDataUrl)) {
    res.status(400).json({ error: '请至少填写错题内容或上传一张错题照片。' });
    return;
  }

  let safePhotoDataUrl: string | undefined;
  if (body.photoDataUrl !== undefined) {
    if (!isSafeImageDataUrl(body.photoDataUrl)) {
      res.status(400).json({ error: '上传的图片格式不受支持或体积超过限制（仅支持 5MB 以内的 JPG/PNG/WebP）。' });
      return;
    }
    safePhotoDataUrl = body.photoDataUrl;
  }

  const now = new Date();
  const timestamp = now.toISOString().slice(0, 16).replace('T', ' ');
  const customQuestionId = `q_custom_${Date.now()}`;
  const mistakeId = `m_custom_${Date.now()}`;

  const newRecord: StoredMistakeRecord = {
    id: mistakeId,
    questionId: customQuestionId,
    userAnswerDisplay,
    timestamp,
    errorType,
    problemPoint: rootCauseReason,
    errorPoint,
    linkedFoundationNodeId,
    rootCauseReason,
    personalNote,
    retryCount: 0,
    consecutiveCorrect: 0,
    status: 'unmastered',
    photoDataUrl: safePhotoDataUrl,
    isCustomUpload: true,
    customQuestion: {
      id: customQuestionId,
      type: 'fill_blank',
      stage,
      gradeLabel,
      subject,
      knowledgeNodeId: linkedFoundationNodeId,
      title: title || '拍照上传错题',
      stem: stem || '（见上传错题照片）',
      correctAnswers: correctAnswer ? [correctAnswer] : ['参考解析'],
      analysis,
    },
  };

  const existing = readMistakesDb();
  writeMistakesDb([newRecord, ...existing]);
  res.status(201).json({ mistake: newRecord });
});

app.patch('/api/mistakes/:id', (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  const records = readMistakesDb();
  const idx = records.findIndex((r) => r.id === id);
  if (idx === -1) {
    res.status(404).json({ error: '未找到对应的服务端错题记录。' });
    return;
  }

  const current = records[idx];
  const updated: StoredMistakeRecord = {
    ...current,
    personalNote:
      typeof body.personalNote === 'string'
        ? body.personalNote.slice(0, 500)
        : current.personalNote,
    retryCount:
      typeof body.retryCount === 'number' ? body.retryCount : current.retryCount,
    consecutiveCorrect:
      typeof body.consecutiveCorrect === 'number'
        ? body.consecutiveCorrect
        : current.consecutiveCorrect,
    status:
      body.status === 'unmastered' ||
      body.status === 'reviewing' ||
      body.status === 'mastered'
        ? body.status
        : current.status,
  };
  records[idx] = updated;
  writeMistakesDb(records);
  res.json({ mistake: updated });
});

app.delete('/api/mistakes/:id', (req, res) => {
  const { id } = req.params;
  const records = readMistakesDb();
  const next = records.filter((r) => r.id !== id);
  if (next.length === records.length) {
    res.status(404).json({ error: '错题记录不存在。' });
    return;
  }
  writeMistakesDb(next);
  res.json({ ok: true });
});

// ================= Parent Scanned / Custom Question Bank CRUD =================
app.get('/api/custom-questions', (_req, res) => {
  const questions = readCustomQuestionsDb();
  res.json({ questions });
});

app.post('/api/custom-questions', (req, res) => {
  const body = req.body ?? {};
  const rawList: unknown[] = Array.isArray(body.questions)
    ? body.questions.slice(0, 200)
    : [body];

  const existing = readCustomQuestionsDb();
  const existingMap = new Map(existing.map((q) => [q.id, q]));
  const saved: StoredCustomQuestion[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const validated = sanitizeCustomQuestionPayload(item as Record<string, unknown>);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    existingMap.set(validated.record.id, validated.record);
    saved.push(validated.record);
  }

  if (saved.length === 0) {
    res.status(400).json({ error: '请提供至少一道有效题目。' });
    return;
  }

  const merged = Array.from(existingMap.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  writeCustomQuestionsDb(merged);
  res.status(201).json({ questions: saved, total: merged.length });
});

app.delete('/api/custom-questions/:id', (req, res) => {
  const { id } = req.params;
  if (!/^[A-Za-z0-9_-]{3,80}$/.test(id)) {
    res.status(400).json({ error: '无效的题目编号。' });
    return;
  }
  const existing = readCustomQuestionsDb();
  const next = existing.filter((q) => q.id !== id);
  if (next.length === existing.length) {
    res.status(404).json({ error: '未找到对应的自定义题目。' });
    return;
  }
  writeCustomQuestionsDb(next);
  res.json({ ok: true });
});

// ================= Batch Word (.docx) / PDF Document Text & Question Extraction =================
app.post('/api/parse-document', async (req, res) => {
  const { fileName = '', fileBase64 = '', availableNodes, editionHint = 'shanghai' } = req.body ?? {};
  if (typeof fileName !== 'string' || typeof fileBase64 !== 'string' || !fileBase64) {
    res.status(400).json({ error: '请上传有效的 PDF / Word(.docx) / TXT 题库文件。' });
    return;
  }

  const ext = path.extname(fileName).toLowerCase();
  if (!['.pdf', '.docx', '.txt', '.md'].includes(ext)) {
    res.status(400).json({ error: '仅支持 .pdf、.docx、.txt、.md 格式文件（旧版 .doc 请另存为 .docx 或 PDF）。' });
    return;
  }

  const rawBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
    res.status(400).json({ error: '文件内容编码无效。' });
    return;
  }

  const buf = Buffer.from(rawBase64, 'base64');
  if (buf.byteLength === 0 || buf.byteLength > 10 * 1024 * 1024) {
    res.status(400).json({ error: '文件大小不能超过 10MB。' });
    return;
  }

  try {
    if (ext === '.txt' || ext === '.md') {
      res.json({ text: buf.toString('utf-8'), isScannedPdf: false, pageCount: 1 });
      return;
    }

    if (ext === '.docx') {
      const zip = await JSZip.loadAsync(buf);
      const docXml = zip.file('word/document.xml');
      if (!docXml) {
        res.status(400).json({ error: '未在 .docx 文件中找到正文内容。' });
        return;
      }
      const xml = await docXml.async('string');
      const text = xml
        .replace(/<\/w:p>/gi, '\n')
        .replace(/<\/w:tc>/gi, '  ')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      res.json({ text, isScannedPdf: false, pageCount: 1 });
      return;
    }

    // .pdf extraction using pdfjs-dist legacy build
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buf),
      useSystemFonts: true,
      disableFontFace: true,
    });
    const pdfDoc = await loadingTask.promise;
    const maxPages = Math.min(pdfDoc.numPages, 30);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();
      const strings: string[] = [];
      let lastY: number | null = null;
      for (const item of content.items as Array<{ str?: string; transform?: number[] }>) {
        if (!item.str) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          strings.push('\n');
        }
        strings.push(item.str);
        lastY = y;
      }
      pageTexts.push(strings.join(' ').replace(/[ ]+\n/g, '\n'));
    }

    const combinedText = pageTexts.join('\n').trim();
    const nonSpaceLen = combinedText.replace(/\s+/g, '').length;

    if (nonSpaceLen >= 40) {
      const safeEdition1 =
        editionHint === 'renjiao'
          ? 'renjiao'
          : editionHint === 'general'
          ? 'general'
          : 'shanghai';
      const structured = structurePaper(textToOcrLines(combinedText), { editionHint: safeEdition1 });
      res.json({
        text: combinedText,
        questions: structured.questions,
        detected: structured.detected,
        warnings: structured.warnings,
        isScannedPdf: false,
        engineUsed: 'pdf-text-struct',
        pageCount: pdfDoc.numPages,
      });
      return;
    }

    // Scanned image PDF: try Gemini native PDF OCR if configured
    const safeEdition =
      editionHint === 'renjiao'
        ? 'renjiao'
        : editionHint === 'general'
        ? 'general'
        : 'shanghai';
    const ai = createGeminiClient();
    if (ai) {
      const nodeHints = Array.isArray(availableNodes)
        ? availableNodes
            .slice(0, 65)
            .map((n: { id?: string; title?: string }) => `${String(n.id || '')}:${String(n.title || '')}`)
            .join('; ')
        : '';
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: 'application/pdf', data: rawBase64 } },
            {
              text: `请把这份扫描版试卷 PDF 中的所有题目批量识别为 JSON：{ "questions": [ { "type": "choice"|"multi_choice"|"fill_blank"|"judge", "title": "...", "stem": "...", "options": ["..."], "correctIndex": 0, "correctIndices": [0,1], "correctJudge": true, "correctAnswers": ["..."], "knowledgeNodeId": "从列表选", "difficulty": "基础"|"进阶"|"压轴", "edition": "${safeEdition}", "analysis": "...", "errorPoint": "..." } ] }。可选节点：${nodeHints}`,
            },
          ],
        },
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        text: '',
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
        isScannedPdf: true,
        ocrUsed: true,
        engineUsed: 'gemini',
        pageCount: pdfDoc.numPages,
      });
      return;
    }

    // Local zero-config scanned PDF OCR fallback using Ghostscript + Tesseract
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xuematong-pdf-'));
    try {
      const pdfFilePath = path.join(tmpDir, 'input.pdf');
      fs.writeFileSync(pdfFilePath, buf);
      await execFileAsync(
        '/usr/bin/gs',
        [
          '-dNOPAUSE',
          '-dBATCH',
          '-sDEVICE=png16m',
          '-r200',
          '-dFirstPage=1',
          '-dLastPage=6',
          `-sOutputFile=${path.join(tmpDir, 'page-%02d.png')}`,
          pdfFilePath,
        ],
        { timeout: 35000 }
      );
      const renderedPages = fs
        .readdirSync(tmpDir)
        .filter((f) => /^page-\d+\.png$/i.test(f))
        .sort();

      const pageBuffers = renderedPages.map((pageFile) =>
        fs.readFileSync(path.join(tmpDir, pageFile))
      );
      let ocrLines: ReturnType<typeof textToOcrLines> = [];
      const rapidPages = await recognizeWithRapidOcr(
        pageBuffers.map((b) => b.toString('base64'))
      );
      let ocrEngine = 'rapidocr';
      if (rapidPages && rapidPages.some((p) => p.length > 0)) {
        ocrLines = rapidPages.flat();
      } else {
        ocrEngine = 'tesseract';
        const ocrPageTexts: string[] = [];
        for (const pageBuf of pageBuffers) {
          const pageTxt = await recognizeImageBufferWithTesseract(pageBuf);
          if (pageTxt) ocrPageTexts.push(pageTxt);
        }
        ocrLines = textToOcrLines(ocrPageTexts.join('\n\n').trim());
      }

      const safeEdition2 =
        editionHint === 'renjiao'
          ? 'renjiao'
          : editionHint === 'general'
          ? 'general'
          : 'shanghai';
      const scanStructured = structurePaper(ocrLines, { editionHint: safeEdition2 });
      res.json({
        text: '',
        questions: scanStructured.questions,
        detected: scanStructured.detected,
        warnings: scanStructured.warnings,
        isScannedPdf: true,
        ocrUsed: true,
        engineUsed: 'scanned-pdf-struct',
        ocrEngine,
        pageCount: pdfDoc.numPages,
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '文档解析失败';
    res.status(400).json({ error: `文档解析失败：${msg}` });
  }
});

// ================= Paper Photo OCR -> Batch Interactive Electronic Questions =================
app.post('/api/ai/ocr-question', async (req, res) => {
  const {
    imageBase64,
    imagesBase64,
    provider = 'doubao',
    availableNodes,
    editionHint = 'shanghai',
  } = req.body ?? {};

  const imageList: string[] = Array.isArray(imagesBase64)
    ? imagesBase64.filter((img): img is string => isSafeImageDataUrl(img)).slice(0, 6)
    : isSafeImageDataUrl(imageBase64)
    ? [imageBase64]
    : [];

  if (imageList.length === 0) {
    res.status(400).json({ error: '请上传有效的 JPG/PNG/WebP 试卷或作业照片（每张 5MB 以内）。' });
    return;
  }

  const safeEdition =
    editionHint === 'renjiao'
      ? 'renjiao'
      : editionHint === 'general'
      ? 'general'
      : 'shanghai';
  const providers = getDomesticProviders();
  const nodeHints = Array.isArray(availableNodes)
    ? availableNodes
        .slice(0, 65)
        .map((n: { id?: string; title?: string; subject?: string }) =>
          `${String(n.id || '')}:${String(n.title || '')}`
        )
        .join('; ')
    : '';

  const systemPrompt = `你是精通上海沪教版/上教版、人教版及全国K12教研的纸质试卷批量电子化专家。请把用户拍摄的全部试卷照片中的每一道题目批量识别并转化为可在软件中作答与自动批改的结构化 JSON（所有照片里的全部题目合并放入 questions 数组）。
必须严格输出 JSON 对象：{ "questions": [ { "type": "choice"|"multi_choice"|"fill_blank"|"judge", "title": "简短标题（含考点）", "stem": "完整清晰题干（含数学符号如 x²、√、π、∠ 等，去掉冗余选项字母）", "options": ["选项A内容","选项B内容","选项C内容","选项D内容"], "correctIndex": 0, "correctIndices": [0,1], "correctJudge": true, "correctAnswers": ["填空标准答案"], "stage": "primary"|"junior"|"senior", "gradeLabel": "如七年级/九年级/高一", "subject": "math|chinese|english|physics|chemistry|biology|history|geography|politics|science", "knowledgeNodeId": "从列表中选最匹配ID", "difficulty": "基础"|"进阶"|"压轴", "edition": "${safeEdition}", "district": "若图片可见上海某区名如徐汇区/浦东新区等则填入，否则留空", "examYear": "若可见年份如2025则填入", "examType": "若可见一模/二模/期末/期中则填入", "analysis": "详细分步解题解析", "errorPoint": "常见易错点提示", "rootCauseReason": "考察前置底层知识点说明" } ] }。
可选知识点ID列表：${nodeHints}`;

  try {
    const geminiAi = createGeminiClient();
    const useGemini =
      provider !== 'local' &&
      ((provider === 'gemini' && Boolean(geminiAi)) ||
        (!providers.doubao.apiKey && !providers.qwen.apiKey && Boolean(geminiAi)));

    if (useGemini && geminiAi) {
      const imageParts = imageList.map((dataUrl) => ({
        inlineData: {
          mimeType: dataUrl.split(';')[0].replace('data:', ''),
          data: dataUrl.split(',')[1],
        },
      }));
      const response = await geminiAi.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [...imageParts, { text: systemPrompt }],
        },
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ...parsed, engineUsed: 'gemini', pageCount: imageList.length });
      return;
    }

    const cfg =
      provider === 'qwen' && providers.qwen.apiKey
        ? providers.qwen
        : providers.doubao.apiKey
        ? providers.doubao
        : providers.qwen;

    if (provider !== 'local' && cfg.apiKey) {
      const raw = await callOpenAiCompatibleProvider(
        cfg,
        [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: `请把这 ${imageList.length} 张纸质试卷照片中的全部题目批量识别为电子练习题 JSON（只返回 JSON）：` },
              ...imageList.map((url) => ({ type: 'image_url', image_url: { url } })),
            ],
          },
        ],
        { useVision: true, jsonMode: true }
      );
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      res.json({ ...parsed, engineUsed: cfg.id, pageCount: imageList.length });
      return;
    }

    // ---- 零配置离线引擎：RapidOCR（本地 ONNX 模型）→ 版面重建 → 自动切题 → 知识点/难度/答案推断 ----
    // 全程不需要 API Key：用户只上传照片，第二步由服务端自动完成，直接进第三步勾选入库
    const base64Images = imageList.map((u) => (u.includes(',') ? u.split(',')[1] : u));
    let structured: ReturnType<typeof structurePaper> | null = null;
    let ocrEngine = 'rapidocr';

    const rapidPages = await recognizeWithRapidOcr(base64Images);
    if (rapidPages && rapidPages.some((p) => p.length > 0)) {
      const allLines = rapidPages.flat();
      structured = structurePaper(allLines, { editionHint: safeEdition });
    } else {
      ocrEngine = 'tesseract';
      const extractedPages: string[] = [];
      for (const dataUrl of imageList) {
        const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        const imgBuf = Buffer.from(base64Part, 'base64');
        const txt = await recognizeImageBufferWithTesseract(imgBuf);
        if (txt) extractedPages.push(txt);
      }
      const joined = extractedPages.join('\n\n').trim();
      structured = joined ? structurePaper(textToOcrLines(joined), { editionHint: safeEdition }) : null;
      if (structured && structured.questions.length > 0) {
        res.json({
          questions: structured.questions,
          detected: structured.detected,
          warnings: structured.warnings,
          text: joined,
          engineUsed: 'local-ocr-struct',
          ocrEngine,
          pageCount: imageList.length,
        });
        return;
      }
      res.json({
        text: extractedPages.join('\n\n').trim(),
        engineUsed: 'local-ocr',
        ocrEngine,
        pageCount: imageList.length,
      });
      return;
    }

    if (!structured || structured.questions.length === 0) {
      res.status(400).json({
        error:
          '未能从图片中切分出题目。请确认画面完整、字迹清晰（尽量只拍题目区域，避免手写答案压住题干），或改用 PDF/Word 原件。',
      });
      return;
    }

    res.json({
      questions: structured.questions,
      detected: structured.detected,
      warnings: structured.warnings,
      text: '',
      engineUsed: 'local-ocr-struct',
      ocrEngine,
      pageCount: imageList.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '识图转换失败';
    res.status(400).json({ error: msg });
  }
});

// ================= Domestic AI Photo OCR + Mistake Extraction =================
app.post('/api/ai/ocr-mistake', async (req, res) => {
  const { imageBase64, provider = 'doubao', availableNodes } = req.body ?? {};
  if (!isSafeImageDataUrl(imageBase64)) {
    res.status(400).json({ error: '请上传有效的 JPG/PNG/WebP 错题照片（5MB以内）。' });
    return;
  }

  const providers = getDomesticProviders();
  const nodeHints = Array.isArray(availableNodes)
    ? availableNodes.slice(0, 30).map((n: { id: string; title: string; subject: string }) => `${n.id}:${n.title}`).join('; ')
    : '';

  const systemPrompt = `你是中国K12全科教研识图专家。请识别照片中的题目，提取题干、判断学段(primary/junior/senior)和学科(math/chinese/english/physics/chemistry/biology/history/geography/politics/science)，找出学生手写或标记的错误做法（若未看出则给出常见易错点），给出标准答案与解析，并从以下知识点ID中选择最匹配的关联基础知识点ID：${nodeHints}。必须严格输出 JSON 对象，包含字段：title, stem, stage, gradeLabel, subject, userAnswerDisplay, correctAnswer, errorType, errorPoint, linkedFoundationNodeId, rootCauseReason, analysis。`;

  try {
    if (provider === 'gemini') {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(400).json({ error: '未配置 GEMINI_API_KEY，建议切换至豆包或通义千问。' });
        return;
      }
      const base64Data = imageBase64.split(',')[1];
      const mimeType = imageBase64.split(';')[0].replace('data:', '');
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType, data: base64Data } },
            { text: systemPrompt },
          ],
        },
        config: { responseMimeType: 'application/json' },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
      return;
    }

    const cfg = provider === 'qwen' ? providers.qwen : providers.doubao;
    const raw = await callOpenAiCompatibleProvider(
      cfg,
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请识别这张K12错题照片并按JSON格式输出诊断与知识点关联信息：' },
            { type: 'image_url', image_url: { url: imageBase64 } },
          ],
        },
      ],
      { useVision: true, jsonMode: true }
    );
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    res.json(JSON.parse(cleaned));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '识图分析失败';
    res.status(400).json({ error: msg });
  }
});

// ================= Domestic AI Multi-Turn Tutor Chat =================
app.post('/api/ai/chat', async (req, res) => {
  const { provider = 'doubao', messages, context } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: '请输入要咨询的问题。' });
    return;
  }

  const systemContent = [
    '你是“学脉通”中国K12全学科智能答疑助教，熟悉上教版与人教版教材体系、小学至高中新课标、知识图谱纵向衔接与跨学科关联。',
    '回答风格：直接指出思维卡点，用清晰的步骤拆解问题，并主动点明题目涉及的前置基础知识点与避坑提醒。',
    context
      ? `【当前讨论题目上下文】\n学段学科：${context.stageLabel || ''} · ${context.subjectLabel || ''}\n题目：${context.stem || ''}\n学生错解：${context.userAnswer || ''}\n标准答案：${context.correctAnswer || ''}\n问题点：${context.errorType || ''}\n关联基础节点：${context.foundationTitle || ''}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const safeHistory = messages
    .slice(-10)
    .filter(
      (m: { role?: unknown; content?: unknown }) =>
        (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
    )
    .map((m: { role: 'user' | 'assistant'; content: string }) => ({
      role: m.role,
      content: m.content.slice(0, 2000),
    }));

  try {
    if (provider === 'gemini') {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(400).json({ error: '未配置 GEMINI_API_KEY，请在服务端 Secrets 配置或切换至豆包 / DeepSeek / 通义千问。' });
        return;
      }
      const promptText = safeHistory
        .map((m) => `${m.role === 'user' ? '学生' : '助教'}：${m.content}`)
        .join('\n');
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: { systemInstruction: systemContent },
      });
      res.json({ reply: (response.text ?? '').trim(), providerLabel: 'Gemini' });
      return;
    }

    const providers = getDomesticProviders();
    const key = (['doubao', 'qwen', 'deepseek', 'kimi'] as const).includes(provider)
      ? (provider as 'doubao' | 'qwen' | 'deepseek' | 'kimi')
      : 'doubao';
    const cfg = providers[key];

    const reply = await callOpenAiCompatibleProvider(cfg, [
      { role: 'system', content: systemContent },
      ...safeHistory,
    ]);
    res.json({ reply, providerLabel: cfg.label });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'AI 问答请求失败';
    res.status(400).json({ error: msg });
  }
});

// ================= Single-Click Mistake Diagnosis (Supports Domestic Providers + Gemini) =================
app.post('/api/diagnose-mistake', async (req, res) => {
  const {
    provider = 'doubao',
    stageLabel,
    subjectLabel,
    questionStem,
    selectedOption,
    correctOption,
    knowledgeTitle,
    prerequisiteTitles,
  } = req.body ?? {};

  if (!questionStem || !selectedOption || !correctOption) {
    res.status(400).json({ error: '缺少诊断所需的题目或作答信息。' });
    return;
  }

  const prompt = [
    `你是一位熟悉中国小学至高中新课标（K12）的资深教研专家。`,
    `学段：${stageLabel || '未知'}；学科：${subjectLabel || '未知'}；考察知识点：${knowledgeTitle || '核心知识点'}。`,
    `前置基础知识点参考：${Array.isArray(prerequisiteTitles) && prerequisiteTitles.length > 0 ? prerequisiteTitles.join('、') : '无'}。`,
    `题目内容：${questionStem}`,
    `学生误答：${selectedOption}`,
    `正确答案：${correctOption}`,
    `请严格返回 JSON 对象，包含 4 个字段：problemType（问题点归类）、errorAnalysis（针对误答的具体错误点拆解，80-150字）、foundationReview（需回溯复习的底层基础知识点及要点，60-120字）、crossSubjectTip（与其他学科的关联启发，50-100字）。`,
  ].join('\n');

  try {
    const providers = getDomesticProviders();
    const domesticOrder: ('doubao' | 'qwen' | 'deepseek' | 'kimi')[] = [
      provider === 'qwen' || provider === 'deepseek' || provider === 'kimi' ? provider : 'doubao',
      'doubao',
      'qwen',
      'deepseek',
      'kimi',
    ];
    const pickedDomestic = domesticOrder.find((id) => Boolean(providers[id].apiKey));

    if (pickedDomestic && provider !== 'gemini') {
      const cfg = providers[pickedDomestic];
      const raw = await callOpenAiCompatibleProvider(
        cfg,
        [
          { role: 'system', content: '只输出合规的 JSON 对象，不要包含额外 markdown 标记。' },
          { role: 'user', content: prompt },
        ],
        { jsonMode: true }
      );
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      res.json(JSON.parse(cleaned));
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '服务端尚未配置豆包（DOUBAO_API_KEY）、通义千问（QWEN_API_KEY）或 DeepSeek（DEEPSEEK_API_KEY）密钥，当前已使用本地知识图谱完成诊断。',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: '使用简洁、清晰、循循善诱的中文教学语言，避免空泛套话，直接指出解题突破口与前置知识漏洞。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            problemType: { type: Type.STRING },
            errorAnalysis: { type: Type.STRING },
            foundationReview: { type: Type.STRING },
            crossSubjectTip: { type: Type.STRING },
          },
          required: ['problemType', 'errorAnalysis', 'foundationReview', 'crossSubjectTip'],
        },
      },
    });
    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI 诊断服务暂时不可用';
    res.status(502).json({ error: `AI 诊断请求失败：${message}` });
  }
});

app.post('/api/cross-subject-insight', async (req, res) => {
  const { nodeTitle, stageLabel, subjectLabel, linkedTitles } = req.body ?? {};
  if (!nodeTitle) {
    res.status(400).json({ error: '缺少知识点标题。' });
    return;
  }

  const prompt = `请以中国K12教学体系视角，解析「${stageLabel} · ${subjectLabel} · ${nodeTitle}」与「${Array.isArray(linkedTitles) ? linkedTitles.join('、') : '相关学科'}」之间的知识迁移规律与命题融合趋势，给出1条具体的高效学习联动建议（150字以内）。`;

  try {
    const providers = getDomesticProviders();
    const pickedDomestic = (['doubao', 'qwen', 'deepseek', 'kimi'] as const).find(
      (id) => Boolean(providers[id].apiKey)
    );
    if (pickedDomestic) {
      const insight = await callOpenAiCompatibleProvider(providers[pickedDomestic], [
        { role: 'system', content: '保持教研专业性与简洁度，直接输出可落地的学习联动策略。' },
        { role: 'user', content: prompt },
      ]);
      res.json({ insight });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '服务端未配置豆包（DOUBAO_API_KEY）或通义千问/DeepSeek 密钥，请在 Secrets 面板配置后启用 AI 跨学科推演。',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: '保持教研专业性与简洁度，直接输出可落地的学习联动策略。',
      },
    });
    res.json({ insight: (response.text ?? '').trim() });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '跨学科推演失败';
    res.status(502).json({ error: `AI 推演请求失败：${message}` });
  }
});

// ================= Per-Node Question Generation (Optional Server AI) =================
app.post('/api/ai/generate-questions', async (req, res) => {
  const {
    provider = 'doubao',
    nodeTitle,
    stageLabel,
    subjectLabel,
    gradeLabel,
    formulas,
    keyDetails,
    count = 3,
    typePref = 'mixed',
    difficulty = '进阶',
  } = req.body ?? {};

  if (!nodeTitle) {
    res.status(400).json({ error: '缺少目标知识点名称。' });
    return;
  }

  const safeCount = Math.max(1, Math.min(8, Number(count) || 3));
  const prompt = [
    `你是中国K12资深教研命题专家，请针对知识点「${stageLabel} · ${gradeLabel} · ${subjectLabel} · ${nodeTitle}」命制 ${safeCount} 道高质量练习题。`,
    `涉及公式/法则：${Array.isArray(formulas) ? formulas.join('；') : ''}`,
    `考查细节与易错点：${Array.isArray(keyDetails) ? keyDetails.join('；') : ''}`,
    `题型要求：${typePref === 'mixed' ? '混合单选(choice)、多选(multi_choice)、填空(fill_blank)、判断(judge)' : typePref}；难度：${difficulty}。`,
    `必须严格输出 JSON 对象：{ "questions": [ { "type": "choice"|"multi_choice"|"fill_blank"|"judge", "title": "简短标题", "stem": "完整题干", "options": ["选项A","选项B","选项C","选项D"], "correctIndex": 0, "correctIndices": [0,1], "correctJudge": true, "correctAnswers": ["标准答案"], "analysis": "详细解析", "errorPoint": "常见易错点" } ] }。`,
  ].join('\n');

  try {
    const providers = getDomesticProviders();
    const domesticOrder: ('doubao' | 'qwen' | 'deepseek' | 'kimi')[] = [
      provider === 'qwen' || provider === 'deepseek' || provider === 'kimi' ? provider : 'doubao',
      'doubao',
      'qwen',
      'deepseek',
      'kimi',
    ];
    const pickedDomestic = domesticOrder.find((id) => Boolean(providers[id].apiKey));

    if (pickedDomestic && provider !== 'gemini') {
      const cfg = providers[pickedDomestic];
      const raw = await callOpenAiCompatibleProvider(
        cfg,
        [
          { role: 'system', content: '只输出合规的 JSON 对象，不要包含额外 markdown 标记。' },
          { role: 'user', content: prompt },
        ],
        { jsonMode: true }
      );
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      res.json(JSON.parse(cleaned));
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '服务端未配置豆包/DeepSeek/通义千问 API 密钥。请直接使用左侧「豆包网页版找题（免配置）」选项卡免费出题！',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });
    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '自动出题失败';
    res.status(502).json({ error: `AI 出题失败：${message}` });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    // 带 hash 的构建产物长缓存，index.html 不缓存，避免每次刷新重下 1.8MB
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: true,
      })
    );
    app.use(express.static(distPath, { maxAge: 0, index: false, etag: true }));
    app.get('*', (req, res) => {
      // 静态资源没命中就是真 404，不再回退 index.html（否则会出现 200 + 首页 HTML 的假资源）
      if (/\.[a-zA-Z0-9]{2,8}$/.test(req.path)) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      if (!req.accepts('html')) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // 默认只监听本机，避免局域网/容器外可直接访问数据库接口；需要外部访问时改 HOST 环境变量
  const HOST = process.env.HOST || '127.0.0.1';
  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST}:${PORT}`);
  });
}

startServer();
