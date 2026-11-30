/**
 * 本地离线 OCR 适配层：
 * 1) 优先使用常驻的 RapidOCR(PaddleOCR ONNX) Python 进程 —— 中文印刷体识别准确率远高于 Tesseract，CPU 2~3 秒/页；
 * 2) 若 Python 依赖不可用，自动退回内置 tesseract.js，保证功能永远可用。
 * 全流程不需要任何 API Key / 网络。
 */

import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import type { OcrLine } from './paperStructurer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WORKER_PATH = path.resolve(__dirname, '../../tools/ocr/rapid_ocr_worker.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';

let worker: ChildProcessWithoutNullStreams | null = null;
let workerReady: Promise<boolean> | null = null;
let workerDisabled = false;
let seq = 0;
const pending = new Map<number, { resolve: (v: OcrLine[][] | null) => void; timer: NodeJS.Timeout }>();

function startWorker(): Promise<boolean> {
  if (workerDisabled) return Promise.resolve(false);
  if (workerReady) return workerReady;

  workerReady = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    try {
      const proc = spawn(PYTHON_BIN, [WORKER_PATH], { stdio: ['pipe', 'pipe', 'pipe'] });
      worker = proc;

      proc.stdout.on('data', (chunk: Buffer) => {
        for (const line of chunk.toString('utf8').split('\n')) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(trimmed);
          } catch {
            continue;
          }
          if (msg.ready === true) {
            finish(true);
            continue;
          }
          if (msg.ok === false && msg.id === undefined) {
            // 依赖缺失等致命错误
            workerDisabled = true;
            finish(false);
            continue;
          }
          const id = Number(msg.id);
          const entry = pending.get(id);
          if (!entry) continue;
          pending.delete(id);
          clearTimeout(entry.timer);
          if (msg.ok === true && Array.isArray(msg.pages)) {
            const pages = (msg.pages as Array<{ lines?: OcrLine[] }>).map((p) => p.lines ?? []);
            entry.resolve(pages);
          } else {
            entry.resolve(null);
          }
        }
      });

      proc.stderr.on('data', (d: Buffer) => {
        const s = d.toString('utf8');
        if (/ModuleNotFoundError|ImportError|No module named/.test(s)) {
          workerDisabled = true;
          finish(false);
        }
        console.warn('[local-ocr]', s.slice(0, 400));
      });

      proc.on('error', () => {
        workerDisabled = true;
        finish(false);
      });

      proc.on('exit', () => {
        worker = null;
        workerReady = null;
        finish(false);
        for (const [, entry] of pending) {
          clearTimeout(entry.timer);
          entry.resolve(null);
        }
        pending.clear();
      });

      setTimeout(() => finish(false), 60_000);
    } catch {
      workerDisabled = true;
      finish(false);
    }
  });

  return workerReady;
}

/** 用 RapidOCR 识别多张图片，返回每页的带坐标文本行；失败返回 null（调用方走兜底） */
export async function recognizeWithRapidOcr(imagesBase64: string[]): Promise<OcrLine[][] | null> {
  if (workerDisabled) return null;
  const ready = await startWorker();
  if (!ready || !worker) return null;

  const id = ++seq;
  const payload = JSON.stringify({ id, images: imagesBase64 });
  const result = await new Promise<OcrLine[][] | null>((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve(null);
    }, 120_000);
    pending.set(id, { resolve, timer });
    try {
      worker!.stdin.write(`${payload}\n`);
    } catch {
      pending.delete(id);
      clearTimeout(timer);
      resolve(null);
    }
  });
  return result;
}

export function isRapidOcrDisabled(): boolean {
  return workerDisabled;
}
