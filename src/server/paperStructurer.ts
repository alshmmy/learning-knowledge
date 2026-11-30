/**
 * 离线「试卷 → 结构化电子题」引擎（服务端，纯规则 + 版面重建，不依赖任何模型 API Key）
 *
 * 输入：OCR 得到的带坐标文本行（RapidOCR / Tesseract 均可）
 * 输出：可直接进入软件「第三步」入库清单的题目对象，含学科/学段/教材版本/知识点/难度/答案推断。
 */

import { KNOWLEDGE_NODES, NODE_MAP } from '../data/k12Curriculum';
import { SubjectId, StageId, TextbookEdition } from '../types/curriculum';

export interface OcrLine {
  text: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  score?: number;
}

export interface StructuredQuestion {
  type: 'choice' | 'multi_choice' | 'fill_blank' | 'judge';
  title: string;
  stem: string;
  options: string[];
  correctIndex: number;
  correctIndices: number[];
  correctJudge: boolean;
  correctAnswers: string[];
  blankUnit: string;
  subject: SubjectId;
  stage: StageId;
  gradeLabel: string;
  knowledgeNodeId: string;
  difficulty: '基础' | '进阶' | '压轴';
  edition: TextbookEdition | 'general';
  analysis: string;
  errorPoint: string;
  answerConfidence: 'high' | 'medium' | 'none';
}

export interface StructureResult {
  questions: StructuredQuestion[];
  detected: {
    subject: SubjectId;
    stage: StageId;
    gradeLabel: string;
    edition: TextbookEdition | 'general';
    chapter?: string;
  };
  warnings: string[];
  sourceLines: number;
}

const CN_DIGIT: Record<string, number> = {
  '①': 1, '②': 2, '③': 3, '④': 4, '⑤': 5, '⑥': 6, '⑦': 7, '⑧': 8, '⑨': 9, '⑩': 10,
  '⑪': 11, '⑫': 12, '⑬': 13, '⑭': 14, '⑮': 15, '⑯': 16, '⑰': 17, '⑱': 18, '⑲': 19, '⑳': 20,
};

const SUBJECT_KEYWORDS: Record<SubjectId, string[]> = {
  math: ['方程', '函数', '不等式', '三角形', '平行', '垂直', '化简', '计算', '解集', '根', '几何', '周长', '面积', '体积', '概率', '统计', '数列', '向量', '导数', '坐标', '角', '半径'],
  chinese: ['词语', '读音', '字形', '病句', '古诗', '文言', '阅读', '作文', '修辞', '拼音', '默写', '句子', '语段', '说明文'],
  english: ['单词', '语法', '英语', '阅读', '完形', '句子翻译', 'tense', 'vocabulary', 'listening'],
  physics: ['力', '速度', '加速度', '电路', '电压', '电阻', '压强', '浮力', '光学', '透镜', '机械能', '功率'],
  chemistry: ['化学式', '摩尔', '溶液', '氧化', '还原', '元素', '化合物', '方程式', '离子'],
  biology: ['细胞', '遗传', '基因', '生态', '光合', '呼吸作用', '蛋白质'],
  history: ['历史', '朝代', '革命', '战争', '变法', '制度', '年代'],
  geography: ['气候', '地形', '经纬', '人口', '半球', '洋流', '土壤'],
  politics: ['宪法', '权利', '义务', '政治', '法治', '市场', '道德'],
  science: ['科学', '实验', '观察', '磁', '声', '热'],
} as unknown as Record<SubjectId, string[]>;

const GRADE_HINTS: Array<{ re: RegExp; stage: StageId; label: string }> = [
  { re: /(一年级|二年级|三年级|四年级|五年级|六年级|小学)/, stage: 'primary' as StageId, label: '小学' },
  { re: /(七年级|八年级|九年级|初一|初二|初三|初中)/, stage: 'junior' as StageId, label: '初中' },
  { re: /(高一|高二|高三|高中)/, stage: 'senior' as StageId, label: '高中' },
];

const EDITION_RULES: Array<{ re: RegExp; edition: TextbookEdition | 'general' }> = [
  { re: /(沪教|上教|上海版|沪版)/, edition: 'shanghai' },
  { re: /(人教版|统编版|部编版)/, edition: 'general' },
  { re: /(华东师大|华师大|北师大|苏科|湘教|浙教|冀教|鲁教|外研)/, edition: 'general' },
];

function cleanText(t: string): string {
  return t
    .replace(/\u3000/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[\s·•]+/, '')
    .replace(/[”"]\s*$/, '')
    .trim();
}

/** 把带坐标的行重建为阅读顺序的段落行 */
export function linesToReadingOrder(lines: OcrLine[]): string[] {
  const valid = lines
    .filter((l) => l && typeof l.text === 'string' && l.text.trim())
    .map((l) => ({ ...l, text: cleanText(l.text), h: l.h ?? 16 }));
  if (valid.length === 0) return [];
  valid.sort((a, b) => a.y - b.y || a.x - b.x);

  const rows: Array<{ y: number; h: number; items: OcrLine[] }> = [];
  for (const l of valid) {
    const tol = Math.min(20, Math.max(7, l.h * 0.55));
    const last = rows[rows.length - 1];
    if (last && Math.abs(l.y - last.y) < tol) {
      last.items.push(l);
      last.y = Math.min(last.y, l.y);
    } else {
      rows.push({ y: l.y, h: l.h, items: [l] });
    }
  }
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x);
    return r.items.map((i) => i.text).join(' ').replace(/\s{2,}/g, ' ').trim();
  });
}

/** 合并跨行断句：以“，。？；：、）”等收尾或下一行以选项/题号开头的行不再强行合并 */
function mergeWrappedLines(rows: string[]): string[] {
  const out: string[] = [];
  const optionStart = /^[（(]?\s*[A-D]\s*[)）.．、:：]/;
  const numberStart = /^(?:[①②③④⑤⑥⑦⑧⑨⑩]|\d{1,2}\s*[.．、)）])/;
  for (const row of rows) {
    if (out.length === 0) {
      out.push(row);
      continue;
    }
    const prev = out[out.length - 1];
    const prevOpen = !/[。？！；：:;]$/.test(prev) && prev.length > 0;
    const isNewBlock = optionStart.test(row) || numberStart.test(row);
    const prevShort = prev.length < 12;
    if (prevOpen && !isNewBlock && !prevShort && row.length > 0) {
      out[out.length - 1] = `${prev}${/[a-zA-Z0-9]$/.test(prev) ? ' ' : ''}${row}`;
    } else {
      out.push(row);
    }
  }
  return out;
}

export function detectMeta(text: string, editionHint?: string): StructureResult['detected'] {
  let subject: SubjectId = 'math';
  let subjectScore = 0;
  for (const [key, words] of Object.entries(SUBJECT_KEYWORDS)) {
    let score = 0;
    for (const w of words) {
      const hit = text.split(w).length - 1;
      if (hit > 0) score += hit * (w.length >= 3 ? 3 : 2);
    }
    if (score > subjectScore) {
      subjectScore = score;
      subject = key as SubjectId;
    }
  }

  let stage: StageId = 'junior';
  let gradeLabel = '初中';
  for (const g of GRADE_HINTS) {
    const m = text.match(g.re);
    if (m) {
      stage = g.stage;
      gradeLabel = m[1].includes('年级') || m[1].includes('中') ? m[1] : g.label;
      break;
    }
  }

  let edition: TextbookEdition | 'general' =
    editionHint === 'shanghai' || editionHint === 'renjiao'
      ? (editionHint as TextbookEdition)
      : 'shanghai';
  for (const rule of EDITION_RULES) {
    const m = text.match(rule.re);
    if (m) {
      edition = rule.edition;
      break;
    }
  }

  const chapter = text.match(/第\s*[一二三四五六七八九十\d]+\s*[章单元][^\n，。]{0,18}/)?.[0]?.trim();
  return { subject, stage, gradeLabel, edition, chapter };
}

function ngrams(text: string, n: number): string[] {
  const clean = text.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
  const out: string[] = [];
  for (let i = 0; i + n <= clean.length; i++) out.push(clean.slice(i, i + n));
  return out;
}

function scoreNode(stem: string, nodeId: string): number {
  const n = NODE_MAP[nodeId];
  if (!n) return -1;
  const corpus = [n.title, ...(n.subConcepts || []), ...((n.keyDetails || []) as string[]).slice(0, 4)]
    .join(' ')
    .slice(0, 400);
  let score = 0;
  const bigrams = new Set(ngrams(corpus, 2));
  for (const g of bigrams) {
    if (stem.includes(g)) score += 1.5;
  }
  for (const tri of new Set(ngrams(corpus, 3))) {
    if (stem.includes(tri)) score += 2.5;
  }
  const title = (n.title || '').replace(/[、，。；：\s]/g, '');
  if (title && (stem.includes(title) || stem.includes(title.slice(0, 4))) ) score += 6;
  return score;
}

function matchNode(stem: string, subject: SubjectId, stage: StageId, fallback?: string): string {
  const scoped = KNOWLEDGE_NODES.filter((n) => n.subject === subject && n.stage === stage);
  const pool = scoped.length > 0 ? scoped : KNOWLEDGE_NODES.filter((n) => n.subject === subject);
  let best = fallback && NODE_MAP[fallback] ? fallback : pool[0]?.id ?? KNOWLEDGE_NODES[0].id;
  let bestScore = -1;
  for (const n of pool) {
    const s = scoreNode(stem, n.id);
    if (s > bestScore) {
      bestScore = s;
      best = n.id;
    }
  }
  return best;
}

/** 从选项行里切出 A/B/C/D 内容；兼容同行多选项与独占行 */
function splitOptions(line: string): Array<{ letter: string; text: string }> {
  const normalized = line
    .replace(/[（(]\s*([A-D])\s*[）)]/g, ' $1. ')
    .replace(/\s{2,}/g, ' ');
  const re = /(?:^|\s)([A-D])\s*[.．、)）:：]\s*([\s\S]*?)(?=(?:\s[A-D]\s*[.．、)）:：]\s*)|$)/g;
  const found: Array<{ letter: string; text: string }> = [];
  for (const m of normalized.matchAll(re)) {
    let t = m[2].replace(/\s+/g, ' ').trim();
    // 拍照时手写批注常被 OCR 粘到选项尾部，去掉中文后紧跟的孤立数字
    if (/[\u4e00-\u9fa5]/.test(t)) t = t.replace(/(?:\s+\d{1,3})+$/, '').trim();
    if (t) found.push({ letter: m[1], text: t });
  }
  return found;
}

function looksLikeOptionLine(line: string): boolean {
  const head = line.trim();
  if (/^[（(]?\s*[A-D]\s*[)）.．、:：]/.test(head)) return true;
  return splitOptions(line).length >= 2 && /^[（(]?\s*[A-D]/.test(head);
}

function stripOptionFragments(block: string): { stem: string; options: string[] } {
  const opts: string[] = ['', '', '', ''];
  const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  const kept: string[] = [];
  for (const rawLine of block.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (looksLikeOptionLine(line)) {
      for (const o of splitOptions(line)) {
        if (map[o.letter] !== undefined && !opts[map[o.letter]]) opts[map[o.letter]] = o.text;
      }
      continue;
    }
    // 行内尾随选项（"…则（ ） （A）只有甲对"）不在这里处理，交给纯选项行
    kept.push(line);
  }
  const stem = kept.join(' ').replace(/\s{2,}/g, ' ').trim();
  return { stem, options: opts.filter((o, i) => o || i < 0) ? opts.map((o) => o.trim()) : opts };
}

/** 在题干里找 “（B）” 这类单字母作答痕迹（拍照时常见的手写/印刷标记） */
function inferAnswerFromStem(stem: string): { letter?: string; cleanStem: string } {
  const m = stem.match(/[（(]\s*([A-D])\s*[）)]/);
  if (!m) return { cleanStem: stem };
  const letter = m[1];
  // 括号里只有一个字母才认为是被填写的答案；"（ ）" 保留为空位
  const cleanStem = stem.replace(/[（(]\s*[A-D]\s*[）)]/, '（　）');
  return { letter, cleanStem };
}

const SECTION_RE = /^([一二三四五六七八九十]{1,3})\s*[、.．]\s*(选择题|多选题|填空题|解答题|计算题|判断题|简答题|综合题|作图题)/;

function typeFromSection(section: string): 'choice' | 'multi_choice' | 'fill_blank' | 'judge' {
  if (section.includes('多选')) return 'multi_choice';
  if (section.includes('判断')) return 'judge';
  if (section.includes('选择题')) return 'choice';
  return 'fill_blank';
}

export interface StructureOptions {
  editionHint?: string;
  fallbackNodeId?: string;
  maxQuestions?: number;
}

export function structurePaper(ocrLines: OcrLine[], opts: StructureOptions = {}): StructureResult {
  const warnings: string[] = [];
  const rows = linesToReadingOrder(ocrLines);
  const fullText = rows.join('\n');
  const detected = detectMeta(fullText, opts.editionHint);

  interface Draft {
    index: number;
    section: string;
    stemRows: string[];
    optionMap: string[];
    pendingOptions: string[];
  }

  const drafts: Draft[] = [];
  let section = '';
  const state = { current: null as Draft | null };

  const RESERVED = /^(第\s*[一二三四五六七八九十\d]+\s*[章单元节]|一课一练|同步练习|华东师大版|人教版|沪教版|参考答案|\d{1,3}$)/;
  const OPTION_HEAD = /^[（(]?\s*[A-D][\s）).．、:：]/;

  const pushCurrent = () => {
    if (state.current) drafts.push(state.current);
    state.current = null;
  };

  const startQuestion = (index: number, rest: string) => {
    pushCurrent();
    state.current = { index, section, stemRows: [], optionMap: ['', '', '', ''], pendingOptions: [] };
    if (rest.trim()) state.current!.stemRows.push(rest.trim());
  };

  /** 把一行拆成「题干部分 + 选项部分」 */
  const splitInlineOptions = (row: string): { stem: string; options: Array<{ letter: string; text: string }> } => {
    const norm = row
      .replace(/[（(]([A-D])(?![）)])/g, '（$1）')
      .replace(/[（(]\s*([A-D])\s*[）)]/g, ' $1. ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const first = norm.search(/(?:^|\s)[A-D]\s*[.．、)）:：]/);
    if (first <= 0) return { stem: row, options: [] };
    const stemPart = norm.slice(0, first).trim();
    const optPart = norm.slice(first).trim();
    return { stem: stemPart, options: splitOptions(optPart) };
  };

  for (const rawRow of rows) {
    const row = rawRow.replace(/\s{2,}/g, ' ').trim();
    if (!row) continue;

    const sec = row.match(SECTION_RE);
    if (sec) {
      pushCurrent();
      section = sec[2];
      continue;
    }
    if (RESERVED.test(row)) continue;
    if (OPTION_HEAD.test(row)) {
      // 纯选项行（可能同一行含多个选项）
      const options = splitOptions(
        row
          .replace(/[（(]([A-D])(?![）)])/g, '（$1）')
          .replace(/[（(]\s*([A-D])\s*[）)]/g, ' $1. ')
      );
      if (options.length > 0) {
        if (state.current) {
          const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
          for (const o of options) {
            const idx = map[o.letter];
            if (idx !== undefined && !state.current.optionMap[idx]) state.current.optionMap[idx] = o.text;
          }
        }
        continue;
      }
    }

    const circled = row.match(/^([①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳])/);
    const numeric = row.match(/^(\d{1,2})\s*[.．、)）]/);
    const glued = row.match(/^(\d{1,2})(?=[\u4e00-\u9fa5A-Za-z])/);

    let hitIndex = 0;
    let rest = row;
    if (circled) {
      hitIndex = CN_DIGIT[circled[1]];
      rest = row.slice(circled[1].length).trim();
    } else if (numeric) {
      hitIndex = Number(numeric[1]);
      rest = row.slice(numeric[0].length).trim();
    } else if (glued) {
      const n = Number(glued[1]);
      const expected = (drafts.length ? drafts[drafts.length - 1].index : 0) + 1;
      // 题号只可能单调递增：比预期更大即视为新题（拍照时中间题号常被漏识）
      if (n >= expected && n <= expected + 12) {
        hitIndex = n;
        rest = row.slice(glued[1].length).trim();
      }
    }

    if (hitIndex > 0) {
      startQuestion(hitIndex, '');
      const inline = splitInlineOptions(rest);
      const cur = state.current!;
      if (inline.stem) cur.stemRows.push(inline.stem);
      const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
      for (const o of inline.options) {
        const idx = map[o.letter];
        if (idx !== undefined && !cur.optionMap[idx]) cur.optionMap[idx] = o.text;
      }
      continue;
    }

    if (!state.current) continue;
    const cur = state.current;

    // 题号在拍照时被手写覆盖/丢失：用句式线索补充切分（仅限填空/解答题且已积累足够文本）
    const cue = /^(如果|若|已知|下列|如图|当|求|设|一个|某|把|将|用)/.test(row);
    const stemLen = cur.stemRows.join('').length;
    const looksFinished = /[。？?）)]$/.test(cur.stemRows[cur.stemRows.length - 1] ?? '');
    if (cue && cur.stemRows.length >= 2 && stemLen >= 25 && (looksFinished || stemLen >= 45)) {
      const nextIndex = (drafts.length ? drafts[drafts.length - 1].index : 0) + 1;
      startQuestion(nextIndex, row);
      continue;
    }

    const inline = splitInlineOptions(row);
    const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    if (inline.options.length > 0) {
      for (const o of inline.options) {
        const idx = map[o.letter];
        if (idx !== undefined && !cur.optionMap[idx]) cur.optionMap[idx] = o.text;
      }
      if (inline.stem) cur.stemRows.push(inline.stem);
    } else {
      cur.stemRows.push(row);
    }
  }
  pushCurrent();

  const questions: StructuredQuestion[] = [];
  const maxQ = opts.maxQuestions ?? 40;
  for (const d of drafts.slice(0, maxQ)) {
    let stem = d.stemRows
      .join(' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s*[|｜]\s*/g, ' ')
      .replace(/\s+([，。；：、？！])/g, '$1')
      .replace(/华东师大版一课一练|一课一练|同步练习册?/g, ' ')
      .replace(/\s+\d{1,3}$/, '')
      .replace(/^[，,。.；;]+/, '')
      .trim();
    if (stem.length < 5) continue;

    const optionList = d.optionMap.map((o) => o.trim());
    const filledOptions = optionList.filter(Boolean);
    const sectionType = typeFromSection(d.section);
    const type: StructuredQuestion['type'] =
      filledOptions.length >= 3
        ? d.section.includes('多选')
          ? 'multi_choice'
          : 'choice'
        : sectionType;

    const ans = inferAnswerFromStem(stem);
    const answerLetter = type === 'choice' || type === 'multi_choice' ? ans.letter : undefined;
    const cleanStem = ans.cleanStem;

    const nodeId = matchNode(`${detected.chapter ?? ''} ${cleanStem}`, detected.subject, detected.stage, opts.fallbackNodeId);
    const node = NODE_MAP[nodeId];
    const nodeTitle = node?.title ?? '相关知识点';

    const correctIndex = answerLetter ? Math.max(0, 'ABCD'.indexOf(answerLetter)) : 0;
    const trailing = d.stemRows[d.stemRows.length - 1]?.trim() ?? '';
    const looksNumericAnswer =
      type !== 'choice' && /^[-−\d./x ]{1,12}$/.test(trailing) && trailing.length <= 12 && !/[，。]/.test(trailing);

    const difficulty: StructuredQuestion['difficulty'] =
      /探究|综合|证明|压轴|动点|存在性/.test(cleanStem) || cleanStem.length > 150
        ? '压轴'
        : cleanStem.length > 70
        ? '进阶'
        : '基础';

    const title = `${nodeTitle}·${type === 'choice' ? '选择题' : type === 'multi_choice' ? '多选题' : type === 'judge' ? '判断题' : d.section.includes('解答') || d.section.includes('计算') ? '解答题' : '填空题'}`;

    const answerConfidence: StructuredQuestion['answerConfidence'] = answerLetter ? 'high' : looksNumericAnswer ? 'medium' : 'none';

    const analysis =
      `【自动生成初稿】考查点：${nodeTitle}（${node?.gradeLabel ?? detected.gradeLabel}）。` +
      (answerLetter
        ? `题干中识别到作答标记 ${answerLetter}，可用排除法复核。`
        : looksNumericAnswer
        ? `题干末尾识别到疑似答案「${trailing}」，已预填，建议核对。`
        : `标准答案与完整解析需按该知识点推导核对后补全。`);

    questions.push({
      type,
      title,
      stem: cleanStem,
      options: type === 'choice' || type === 'multi_choice' ? optionList : [],
      correctIndex,
      correctIndices: answerLetter ? [correctIndex] : [0, 1],
      correctJudge: true,
      correctAnswers: answerLetter ? [answerLetter] : looksNumericAnswer ? [trailing] : ['待核对'],
      blankUnit: '',
      subject: detected.subject,
      stage: detected.stage,
      gradeLabel: detected.gradeLabel,
      knowledgeNodeId: nodeId,
      difficulty,
      edition: detected.edition,
      analysis,
      errorPoint: `注意「${nodeTitle}」的成立条件与符号细节。`,
      answerConfidence,
    });
  }

  if (rows.length > 0 && questions.length === 0) {
    warnings.push('未能从素材中切分出题目，请在光线更充足、角度更正的情况下重拍，或改用 PDF/Word 原件。');
  }
  if (questions.some((q) => q.answerConfidence === 'none')) {
    warnings.push('部分题目未识别到作答标记，答案已标记为「待核对」，入库后可按知识点补全。');
  }

  return { questions, detected, warnings, sourceLines: rows.length };
}

/** 纯文本（PDF 文字层 / Word）转成伪坐标行，复用同一套切题逻辑 */
export function textToOcrLines(text: string): OcrLine[] {
  return text
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t, i) => ({ text: t, x: 0, y: i * 22, h: 16, w: t.length * 8 }));
}
