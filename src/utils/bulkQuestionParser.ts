import JSZip from 'jszip';
import { KNOWLEDGE_NODES, NODE_MAP } from '../data/k12Curriculum';
import { SHANGHAI_DISTRICTS } from '../data/k12ShanghaiBank';
import { Question, QuestionType, StageId, SubjectId, TextbookEdition } from '../types/curriculum';

export interface BatchDraftQuestion {
  tempId: string;
  selected: boolean;
  knowledgeNodeId: string;
  type: QuestionType;
  difficulty: '基础' | '进阶' | '压轴';
  title: string;
  stem: string;
  options: string[];
  correctIndex: number;
  correctIndices: number[];
  correctJudge: boolean;
  correctAnswers: string[];
  blankUnit: string;
  analysis: string;
  errorPoint: string;
  edition: TextbookEdition | 'general';
  district: string;
  examYear: string;
  examType: string;
  photoDataUrl?: string;
  source: 'custom' | 'doubao';
}

export async function extractTextFromDocxFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);
  const docXml = zip.file('word/document.xml');
  if (!docXml) {
    throw new Error('未在 Word (.docx) 文件中找到正文内容，请确认不是加密或旧版 .doc 格式。');
  }
  const xmlStr = await docXml.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
  if (paragraphs.length === 0) {
    // Fallback strip tags
    return xmlStr
      .replace(/<\/w:p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const lines: string[] = [];
  for (const p of paragraphs) {
    const texts = Array.from(p.getElementsByTagName('w:t')).map(
      (t) => t.textContent ?? ''
    );
    const joined = texts.join('').trim();
    if (joined) {
      lines.push(joined);
    }
  }
  return lines.join('\n');
}

export function findBestMatchingNodeId(
  text: string,
  preferredSubject: SubjectId | 'all' = 'all',
  preferredStage: StageId | 'all' = 'all',
  fallbackNodeId?: string
): string {
  const lower = text.toLowerCase();
  const candidates = KNOWLEDGE_NODES.filter((n) => {
    if (preferredSubject !== 'all' && n.subject !== preferredSubject) return false;
    if (preferredStage !== 'all' && n.stage !== preferredStage) return false;
    return true;
  });
  const pool = candidates.length > 0 ? candidates : KNOWLEDGE_NODES;

  let bestId =
    (fallbackNodeId && pool.some((n) => n.id === fallbackNodeId)
      ? fallbackNodeId
      : pool[0]?.id) ?? KNOWLEDGE_NODES[0].id;
  let bestScore = -1;

  for (const n of pool) {
    let score = 0;
    const keywords = [
      n.title,
      ...n.subConcepts,
      ...n.keyDetails.slice(0, 2),
      n.gradeLabel,
    ];
    for (const kw of keywords) {
      if (!kw) continue;
      const parts = kw
        .split(/[、，。；：\s（）()·/]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      for (const part of parts) {
        if (lower.includes(part.toLowerCase())) {
          score += part.length >= 4 ? 4 : 2;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = n.id;
    }
  }

  return bestId;
}

function makeTempId(idx: number): string {
  return `draft_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
}

function parseLetterIndices(raw: string): number[] {
  const letters = Array.from(
    new Set(raw.toUpperCase().match(/[A-D]/g) ?? [])
  );
  const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  return letters.map((l) => map[l]).filter((n) => n !== undefined).sort((a, b) => a - b);
}

function inferDifficulty(stem: string, indexInPaper: number): '基础' | '进阶' | '压轴' {
  if (/压轴|综合|动点|存在性|探究|证明|恒成立|极值/.test(stem) || stem.length > 180) {
    return '压轴';
  }
  if (indexInPaper % 3 === 1 || stem.length > 90) {
    return '进阶';
  }
  return '基础';
}

function extractInlineOptions(block: string): {
  stem: string;
  options: string[];
} {
  // Normalize paren options like (A) or （A） -> A. so inline & OCR options parse reliably
  const normalized = block.replace(/(?:^|[\n\s])[（(]([A-D])[）)]\s*/g, '\n$1. ');
  // Match options whether on separate lines or single line: A. ... B. ... C. ... D. ...
  const optRegex = /(?:^|[\n\s])([A-D])[.．、)）:：]\s*([\s\S]*?)(?=(?:[\n\s]+[A-D][.．、)）:：]\s*)|$)/g;
  const matches = Array.from(normalized.matchAll(optRegex));
  if (matches.length >= 2) {
    const firstIdx = matches[0].index ?? 0;
    const stem = normalized.slice(0, firstIdx).trim();
    const opts = ['', '', '', ''];
    const map: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    for (const m of matches) {
      const idx = map[m[1]];
      if (idx !== undefined) {
        opts[idx] = m[2].replace(/\s+/g, ' ').trim();
      }
    }
    return {
      stem: stem || normalized.trim(),
      options: opts.filter(Boolean).length >= 2 ? opts : [],
    };
  }
  return { stem: normalized.trim(), options: [] };
}

function extractTag(block: string, tags: string[]): string {
  for (const t of tags) {
    const r = new RegExp(
      `(?:【${t}】|\\[${t}\\]|${t}\\s*[：:])\\s*([\\s\\S]*?)(?=\\n\\s*(?:【[^】]+】|\\[[^\\]]+\\]|[\\u4e00-\\u9fa5A-Za-z0-9]{1,8}\\s*[：:])|$)`,
      'i'
    );
    const m = block.match(r);
    if (m && m[1]?.trim()) return m[1].trim();
  }
  return '';
}

function parseAnswerKeyMap(answerSection: string): Record<number, { ans: string; analysis?: string }> {
  const map: Record<number, { ans: string; analysis?: string }> = {};
  if (!answerSection.trim()) return map;
  const itemRegex = /(?:^|\n|\s)(\d{1,3})\s*[.．、)）]\s*([^\n\d][^\n]*?)(?=(?:\s+\d{1,3}\s*[.．、)）])|\n|$)/g;
  for (const m of answerSection.matchAll(itemRegex)) {
    const num = Number(m[1]);
    const val = m[2].trim();
    if (Number.isInteger(num) && num > 0 && val) {
      const [ansPart, ...expParts] = val.split(/解析[：:]|思路[：:]/);
      map[num] = {
        ans: ansPart.trim(),
        analysis: expParts.join(' ').trim() || undefined,
      };
    }
  }
  return map;
}

export interface BulkParseOptions {
  defaultNodeId: string;
  preferredSubject?: SubjectId | 'all';
  preferredStage?: StageId | 'all';
  edition: TextbookEdition | 'general';
  district: string;
  examYear: string;
  examType: string;
  photoDataUrl?: string;
  source?: 'custom' | 'doubao';
}

export function parseBulkExamTextToQuestions(
  rawInput: string,
  opts: BulkParseOptions
): BatchDraftQuestion[] {
  const raw = rawInput.trim();
  if (!raw) return [];

  const metaDistrict =
    SHANGHAI_DISTRICTS.find((d) => raw.includes(d.replace('区', ''))) ?? opts.district;
  const metaYear = raw.match(/202[1-6]/)?.[0] ?? opts.examYear;
  const metaExamType =
    raw.match(/一模|二模|期末|期中|统考|春考|月考/)?.[0] ?? opts.examType;

  // 1) Try JSON parsing first (supports { questions: [...] } or [...])
  try {
    const jsonBlock = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (jsonBlock) {
      const parsed = JSON.parse(jsonBlock[0]);
      const arr: Array<Record<string, unknown>> = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
        ? parsed.questions
        : parsed?.stem
        ? [parsed]
        : [];
      if (arr.length > 0 && arr.some((item) => typeof item?.stem === 'string')) {
        return arr
          .filter((item) => typeof item?.stem === 'string' && String(item.stem).trim())
          .map((item, idx) => {
            const stem = String(item.stem).trim();
            const title =
              typeof item.title === 'string' && item.title.trim()
                ? item.title.trim()
                : stem.slice(0, 26);
            const rawOpts = Array.isArray(item.options)
              ? item.options.map((o) => String(o).trim()).filter(Boolean)
              : [];
            const qType: QuestionType =
              item.type === 'multi_choice' ||
              item.type === 'fill_blank' ||
              item.type === 'judge' ||
              item.type === 'choice'
                ? item.type
                : rawOpts.length >= 2
                ? 'choice'
                : 'fill_blank';

            const paddedOpts = [...rawOpts.slice(0, 4)];
            while (paddedOpts.length < 4) paddedOpts.push('');

            const matchedNode =
              typeof item.knowledgeNodeId === 'string' && NODE_MAP[item.knowledgeNodeId]
                ? item.knowledgeNodeId
                : findBestMatchingNodeId(
                    `${title} ${stem}`,
                    opts.preferredSubject,
                    opts.preferredStage,
                    opts.defaultNodeId
                  );

            return {
              tempId: makeTempId(idx),
              selected: true,
              knowledgeNodeId: matchedNode,
              type: qType,
              difficulty:
                item.difficulty === '基础' ||
                item.difficulty === '进阶' ||
                item.difficulty === '压轴'
                  ? item.difficulty
                  : inferDifficulty(stem, idx),
              title,
              stem,
              options: paddedOpts,
              correctIndex:
                typeof item.correctIndex === 'number'
                  ? Math.max(0, Math.min(3, item.correctIndex))
                  : 0,
              correctIndices: Array.isArray(item.correctIndices)
                ? (item.correctIndices as number[])
                : [0, 1],
              correctJudge:
                typeof item.correctJudge === 'boolean' ? item.correctJudge : true,
              correctAnswers: Array.isArray(item.correctAnswers)
                ? item.correctAnswers.map((a) => String(a).trim()).filter(Boolean)
                : typeof item.correctAnswer === 'string' && item.correctAnswer.trim()
                ? [item.correctAnswer.trim()]
                : ['参考答案'],
              blankUnit:
                typeof item.blankUnit === 'string' ? item.blankUnit.trim() : '',
              analysis:
                typeof item.analysis === 'string' && item.analysis.trim()
                  ? item.analysis.trim()
                  : '请结合对应知识点规律推导核查。',
              errorPoint:
                typeof item.errorPoint === 'string' && item.errorPoint.trim()
                  ? item.errorPoint.trim()
                  : '审题时注意前提条件与符号细节。',
              edition:
                item.edition === 'general' ||
                item.edition === 'shanghai' ||
                item.edition === 'renjiao'
                  ? item.edition
                  : opts.edition,
              district:
                typeof item.district === 'string' && item.district.trim()
                  ? item.district.trim()
                  : metaDistrict,
              examYear:
                typeof item.examYear === 'string' && item.examYear.trim()
                  ? item.examYear.trim()
                  : metaYear,
              examType:
                typeof item.examType === 'string' && item.examType.trim()
                  ? item.examType.trim()
                  : metaExamType,
              photoDataUrl: opts.photoDataUrl,
              source: opts.source ?? 'custom',
            };
          });
      }
    }
  } catch {
    // Fallback to text/tag parser
  }

  // 2) Repeated structured 【题干】 blocks
  if ((raw.match(/【题干】/g) ?? []).length >= 1) {
    const blocks = raw
      .split(/(?=【(?:标题|题型|题干)】)/)
      .map((b) => b.trim())
      .filter((b) => b.includes('【题干】'));
    if (blocks.length > 0) {
      return blocks.map((block, idx) => {
        const title = extractTag(block, ['标题', '考点']);
        const typeStr = extractTag(block, ['题型']);
        const stem = extractTag(block, ['题干', '题目']);
        const optsArr = [
          extractTag(block, ['选项A', 'A']),
          extractTag(block, ['选项B', 'B']),
          extractTag(block, ['选项C', 'C']),
          extractTag(block, ['选项D', 'D']),
        ];
        const ansStr = extractTag(block, ['正确答案', '答案', '参考答案']);
        const analysis = extractTag(block, ['解析', '解题思路']);
        const errorPoint = extractTag(block, ['易错点', '错因']);

        let qType: QuestionType = 'fill_blank';
        if (typeStr.includes('多选')) qType = 'multi_choice';
        else if (typeStr.includes('判断')) qType = 'judge';
        else if (typeStr.includes('单选') || optsArr.filter(Boolean).length >= 2) {
          qType = 'choice';
        }

        const indices = parseLetterIndices(ansStr);
        const nodeMatch = findBestMatchingNodeId(
          `${title} ${stem}`,
          opts.preferredSubject,
          opts.preferredStage,
          opts.defaultNodeId
        );

        return {
          tempId: makeTempId(idx),
          selected: true,
          knowledgeNodeId: nodeMatch,
          type: qType,
          difficulty: inferDifficulty(stem, idx),
          title: title || stem.slice(0, 26),
          stem,
          options: optsArr,
          correctIndex: indices[0] ?? 0,
          correctIndices: indices.length > 0 ? indices : [0, 1],
          correctJudge: !/错|×|✗|F|false/i.test(ansStr),
          correctAnswers: ansStr ? [ansStr] : ['参考答案'],
          blankUnit: '',
          analysis: analysis || '请结合知识点公式逐步分析。',
          errorPoint: errorPoint || '注意题目边界条件与计算符号。',
          edition: opts.edition,
          district: metaDistrict,
          examYear: metaYear,
          examType: metaExamType,
          photoDataUrl: opts.photoDataUrl,
          source: opts.source ?? 'doubao',
        };
      });
    }
  }

  // 3) Real Word / PDF Exam Paper Splitter (with bottom answer key extraction!)
  const answerSectionMatch = raw.match(
    /(?:^|\n)\s*(?:【?参考答案(?:与解析)?】?|参考答案|答案与解析|标准答案)\s*[：:]?\s*\n([\s\S]+)$/
  );
  const bodyText = answerSectionMatch
    ? raw.slice(0, answerSectionMatch.index).trim()
    : raw;
  const answerKeyMap = answerSectionMatch
    ? parseAnswerKeyMap(answerSectionMatch[1])
    : {};

  // Split by question numbers at line start: 1. / 1、 / (1) / （1） / 第1题
  const lines = bodyText.split(/\r?\n/);
  const chunks: { num: number; sectionHint: QuestionType | null; text: string }[] = [];
  let currentSectionHint: QuestionType | null = null;
  let currentChunk: { num: number; sectionHint: QuestionType | null; lines: string[] } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^[一二三四五六七八九十]+[、.．]\s*/.test(line)) {
      if (/多选/.test(line)) currentSectionHint = 'multi_choice';
      else if (/选择|单选/.test(line)) currentSectionHint = 'choice';
      else if (/判断/.test(line)) currentSectionHint = 'judge';
      else if (/填空|解答|计算|应用/.test(line)) currentSectionHint = 'fill_blank';
      continue;
    }

    const qStart = line.match(/^(?:第\s*)?(\d{1,3})\s*(?:[.．、)）]|题[：:.．\s])\s*(.*)$/);
    if (qStart) {
      if (currentChunk && currentChunk.lines.length > 0) {
        chunks.push({
          num: currentChunk.num,
          sectionHint: currentChunk.sectionHint,
          text: currentChunk.lines.join('\n'),
        });
      }
      currentChunk = {
        num: Number(qStart[1]),
        sectionHint: currentSectionHint,
        lines: qStart[2] ? [qStart[2]] : [],
      };
    } else if (currentChunk) {
      currentChunk.lines.push(line);
    } else {
      // Text before first numbered item: start chunk 1
      currentChunk = {
        num: 1,
        sectionHint: currentSectionHint,
        lines: [line],
      };
    }
  }
  if (currentChunk && currentChunk.lines.length > 0) {
    chunks.push({
      num: currentChunk.num,
      sectionHint: currentChunk.sectionHint,
      text: currentChunk.lines.join('\n'),
    });
  }

  return chunks
    .filter((c) => c.text.trim().length >= 4)
    .map((chunk, idx) => {
      // Extract inline answer/analysis if inside the chunk
      let workingText = chunk.text;
      const inlineAnsMatch = workingText.match(
        /(?:【?(?:参考答案|正确答案|答案)】?\s*[：:]\s*)([^\n]+)/
      );
      const inlineAnalysisMatch = workingText.match(
        /(?:【?(?:解题解析|详细解析|解析)】?\s*[：:]\s*)([\s\S]+)$/
      );
      if (inlineAnalysisMatch) {
        workingText = workingText.slice(0, inlineAnalysisMatch.index).trim();
      }
      if (inlineAnsMatch) {
        workingText = workingText.replace(inlineAnsMatch[0], '').trim();
      }

      const { stem, options } = extractInlineOptions(workingText);
      const mappedKey = answerKeyMap[chunk.num];
      const rawAns = inlineAnsMatch?.[1]?.trim() || mappedKey?.ans || '';
      const rawAnalysis =
        inlineAnalysisMatch?.[1]?.trim() || mappedKey?.analysis || '';

      let qType: QuestionType = chunk.sectionHint ?? 'fill_blank';
      if (options.length >= 2) {
        const letters = parseLetterIndices(rawAns);
        qType = letters.length > 1 ? 'multi_choice' : 'choice';
      } else if (
        chunk.sectionHint === 'judge' ||
        /^(?:正确|错误|对|错|√|×|✗|T|F)$/i.test(rawAns) ||
        /^判断题/.test(stem)
      ) {
        qType = 'judge';
      } else {
        qType = 'fill_blank';
      }

      const paddedOpts = [...options.slice(0, 4)];
      while (paddedOpts.length < 4) paddedOpts.push('');

      const letterIndices = parseLetterIndices(rawAns);
      const matchedNode = findBestMatchingNodeId(
        stem,
        opts.preferredSubject,
        opts.preferredStage,
        opts.defaultNodeId
      );

      return {
        tempId: makeTempId(idx),
        selected: true,
        knowledgeNodeId: matchedNode,
        type: qType,
        difficulty: inferDifficulty(stem, idx),
        title: `第${chunk.num}题 · ${stem.slice(0, 24)}`,
        stem,
        options: paddedOpts,
        correctIndex: letterIndices[0] ?? 0,
        correctIndices: letterIndices.length > 0 ? letterIndices : [0, 1],
        correctJudge: !/错|×|✗|F|false/i.test(rawAns),
        correctAnswers: rawAns ? [rawAns] : ['参考答案'],
        blankUnit: '',
        analysis:
          rawAnalysis || '已从试卷/文档导入，做错后可随时向豆包提问并记录错题本。',
        errorPoint: '重点核查题目关键限定条件与公式适用范围。',
        edition: opts.edition,
        district: metaDistrict,
        examYear: metaYear,
        examType: metaExamType,
        photoDataUrl: opts.photoDataUrl,
        source: opts.source ?? 'custom',
      };
    });
}

export function draftToQuestion(draft: BatchDraftQuestion): Question {
  const node = NODE_MAP[draft.knowledgeNodeId] ?? KNOWLEDGE_NODES[0];
  const cleanOptions = draft.options.map((o) => o.trim()).filter(Boolean);
  const now = new Date();
  const prefixTag =
    draft.edition === 'shanghai'
      ? `[上教版·${draft.district || '上海'}·${draft.examYear}${draft.examType}] `
      : draft.edition === 'renjiao'
      ? `[人教版·${draft.examYear}${draft.examType}] `
      : `[导入题库·${draft.examYear}] `;

  const cleanTitle = draft.title.trim().startsWith('[')
    ? draft.title.trim()
    : `${prefixTag}${draft.title.trim() || node.title}`;

  return {
    id: `q_batch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: draft.type,
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: cleanTitle,
    stem: draft.stem.trim(),
    options:
      draft.type === 'choice' || draft.type === 'multi_choice'
        ? cleanOptions.length >= 2
          ? cleanOptions
          : ['选项A', '选项B', '选项C', '选项D']
        : undefined,
    correctIndex:
      draft.type === 'choice'
        ? Math.max(0, Math.min(Math.max(1, cleanOptions.length) - 1, draft.correctIndex))
        : undefined,
    correctIndices:
      draft.type === 'multi_choice'
        ? draft.correctIndices.length > 0
          ? draft.correctIndices
          : [0, 1]
        : undefined,
    correctJudge: draft.type === 'judge' ? draft.correctJudge : undefined,
    correctAnswers:
      draft.type === 'fill_blank'
        ? draft.correctAnswers.length > 0
          ? draft.correctAnswers
          : ['参考答案']
        : undefined,
    blankPlaceholder: draft.type === 'fill_blank' ? '请输入答案' : undefined,
    blankUnit:
      draft.type === 'fill_blank' && draft.blankUnit.trim()
        ? draft.blankUnit.trim()
        : undefined,
    difficulty: draft.difficulty,
    analysis:
      draft.analysis.trim() ||
      `关联知识点「${node.title}」（${node.coreFormulaOrRule}）。`,
    defaultDiagnostic: {
      problemType: '导入试卷错因分析',
      errorPoint:
        draft.errorPoint.trim() ||
        `围绕「${node.title}」核查前置条件与演算细节。`,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `本题归属「${node.title}」，答错已自动回溯先修知识点。`,
    },
    extensionQuestionIds: [],
    source: draft.source,
    createdAt: now.toISOString().slice(0, 16).replace('T', ' '),
    edition: draft.edition,
    district: draft.edition === 'shanghai' ? draft.district : undefined,
    examYear: draft.examYear,
    examType: draft.examType,
    photoDataUrl: draft.photoDataUrl,
  };
}
