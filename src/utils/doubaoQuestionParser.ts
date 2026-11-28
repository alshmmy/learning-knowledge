import { STAGE_MAP, SUBJECT_MAP } from '../data/k12Subjects';
import { KnowledgeNode, Question, QuestionType } from '../types/curriculum';

export type QuestionTypePref = 'mixed' | QuestionType;

const TYPE_LABEL_MAP: Record<QuestionTypePref, string> = {
  mixed: '混合题型（单选、多选、填空、判断搭配）',
  choice: '全部为单选题',
  multi_choice: '全部为多选题',
  fill_blank: '全部为填空题',
  judge: '全部为判断题',
};

export function buildDoubaoFindQuestionsPrompt(
  node: KnowledgeNode,
  count: number,
  typePref: QuestionTypePref,
  difficulty: '基础' | '进阶' | '压轴'
): string {
  const stageLabel = STAGE_MAP[node.stage].label;
  const subjectLabel = SUBJECT_MAP[node.subject].label;
  const formulaHint =
    node.formulas.length > 0 ? node.formulas.slice(0, 2).join('；') : node.coreFormulaOrRule;
  const detailHint =
    node.keyDetails.length > 0 ? node.keyDetails.slice(0, 2).join('；') : node.description;

  return [
    `请你作为中国K12教研老师，帮我从常见真题/模拟题库中精选或命制 ${count} 道专门考察以下知识点的练习题：`,
    `【学段学科】${stageLabel} · ${node.gradeLabel} · ${subjectLabel}`,
    `【核心知识点】${node.title}`,
    `【涉及公式/法则】${formulaHint}`,
    `【考查细节与易错点】${detailHint}`,
    `【题型与难度】${TYPE_LABEL_MAP[typePref]}；难度等级：${difficulty}`,
    ``,
    `请严格按如下模板逐题输出（保留 === 第N题 === 分隔线和【】标签，方便我的学习软件自动识别并存入本地题库）：`,
    `=== 第1题 ===`,
    `【题型】单选（填 单选 / 多选 / 填空 / 判断 之一）`,
    `【标题】简短考点标题（12字以内）`,
    `【题干】完整题目正文`,
    `【选项】`,
    `A. 选项一`,
    `B. 选项二`,
    `C. 选项三`,
    `D. 选项四`,
    `（若为填空题或判断题，请删去【选项】行，填空题【答案】直接写参考数值/词组，判断题写 正确 或 错误）`,
    `【答案】B（多选题写 AB 或 ABC）`,
    `【解析】详细解题步骤与关键公式推导`,
    `【易错点】学生做错时最常见的错误原因提醒`,
  ].join('\n');
}

function extractField(block: string, labels: string[]): string {
  for (const label of labels) {
    const regex = new RegExp(
      `(?:【${label}】|\\[${label}\\]|\\*\\*${label}\\*\\*\\s*[：:]?|${label}\\s*[：:])\\s*([\\s\\S]*?)(?=\\n\\s*(?:【[^】]+】|\\[[^\\]]+\\]|\\*\\*[\\u4e00-\\u9fa5]{2,8}\\*\\*|[\\u4e00-\\u9fa5]{2,6}\\s*[：:]|===)|$)`,
      'i'
    );
    const match = block.match(regex);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return '';
}

function detectType(rawType: string, block: string, options: string[]): QuestionType {
  const t = rawType.trim();
  if (t.includes('多选') || block.includes('【多选题】')) return 'multi_choice';
  if (t.includes('判断')) return 'judge';
  if (t.includes('填空')) return 'fill_blank';
  if (t.includes('单选') || t.includes('选择')) return 'choice';
  if (options.length >= 2) {
    const ansRaw = extractField(block, ['答案', '正确答案', '参考答案']).toUpperCase();
    const letters = ansRaw.replace(/[^A-E]/g, '');
    if (letters.length > 1) return 'multi_choice';
    return 'choice';
  }
  const ansCheck = extractField(block, ['答案', '正确答案', '参考答案']);
  if (/^(正确|错误|对|错|√|×|true|false)$/i.test(ansCheck.trim())) {
    return 'judge';
  }
  return 'fill_blank';
}

function parseOptions(block: string): string[] {
  const optionSection = extractField(block, ['选项', '备选项']);
  const sourceText = optionSection || block;
  const lines = sourceText.split('\n');
  const opts: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const m = trimmed.match(/^([A-E])[\.、\)\s：:]+(.+)$/);
    if (m) {
      opts.push(m[2].trim());
    }
  }
  if (opts.length >= 2) return opts.slice(0, 5);

  // Inline options e.g. "A. xxx  B. yyy  C. zzz  D. www"
  const inlineMatches = Array.from(
    sourceText.matchAll(/(?:^|\s)([A-E])[\.、\)]\s*([^A-E\n]+?)(?=(?:\s+[A-E][\.、\)])|$)/g)
  );
  if (inlineMatches.length >= 2) {
    return inlineMatches.map((m) => m[2].trim()).slice(0, 5);
  }
  return [];
}

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .trim();
}

export function parseDoubaoQuestionsText(
  rawText: string,
  node: KnowledgeNode,
  defaultDifficulty: '基础' | '进阶' | '压轴' = '进阶'
): Question[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  let blocks: string[] = [];
  if (/===\s*第?\s*\d+\s*题?\s*===/.test(normalized)) {
    blocks = normalized
      .split(/===\s*第?\s*\d+\s*题?\s*===/)
      .map((b) => b.trim())
      .filter((b) => b.length > 15);
  } else if (/(?:^|\n)(?:第\s*\d+\s*题|\d+[\.、\)])\s*/.test(normalized)) {
    blocks = normalized
      .split(/\n(?=(?:第\s*\d+\s*题|\d+[\.、\)]\s*(?:【|\[|\S)))/)
      .map((b) => b.trim())
      .filter((b) => b.length > 15);
  } else {
    blocks = [normalized];
  }

  const nowIso = new Date().toISOString();
  const parsed: Question[] = [];

  blocks.forEach((rawBlock, idx) => {
    const block = rawBlock.trim();
    const rawType = cleanMarkdown(extractField(block, ['题型', '类型']));
    const options = parseOptions(block);
    const qType = detectType(rawType, block, options);

    let title = cleanMarkdown(extractField(block, ['标题', '考点', '考点标题']));
    let stem = cleanMarkdown(extractField(block, ['题干', '题目', '题目正文', '内容']));

    if (!stem) {
      // Fallback: strip options/answer/analysis lines from block
      const fallbackLines = block
        .split('\n')
        .filter(
          (line) =>
            !/^([A-E])[\.、\)]/.test(line.trim()) &&
            !/^(【?(答案|正确答案|参考答案|解析|易错点|题型|标题)】?[：:]?)/.test(line.trim())
        );
      stem = cleanMarkdown(fallbackLines.join(' ').replace(/^\d+[\.、\)]\s*/, ''));
    }

    if (!stem || stem.length < 4) return;
    if (!title) {
      title = `${node.title.slice(0, 10)}专项训练 #${idx + 1}`;
    }

    const ansRaw = cleanMarkdown(
      extractField(block, ['答案', '正确答案', '参考答案'])
    );
    const analysis =
      cleanMarkdown(extractField(block, ['解析', '解答', '解题思路', '答案解析'])) ||
      `结合知识点「${node.title}」的核心规律：${node.coreFormulaOrRule}`;
    const trapHint =
      cleanMarkdown(extractField(block, ['易错点', '错因提示', '避坑提醒'])) ||
      (node.keyDetails[0] ?? `易错在「${node.title}」的公式适用条件或关键细节遗漏。`);

    const baseId = `q_db_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;

    const baseQuestion: Question = {
      id: baseId,
      type: qType,
      stage: node.stage,
      gradeLabel: node.gradeLabel,
      subject: node.subject,
      knowledgeNodeId: node.id,
      title,
      stem,
      difficulty: defaultDifficulty,
      analysis,
      defaultDiagnostic: {
        problemType: `${node.title}·豆包专项错因`,
        errorPoint: trapHint,
        rootCauseNodeId: node.id,
        rootCauseReason: `该题关联「${node.title}」，核心公式：${node.coreFormulaOrRule}`,
      },
      extensionQuestionIds: [],
      source: 'doubao',
      createdAt: nowIso,
    };

    if (qType === 'choice') {
      const safeOpts = options.length >= 2 ? options : ['选项 A', '选项 B', '选项 C', '选项 D'];
      const letterMatch = ansRaw.toUpperCase().match(/[A-E]/);
      const letterIdx = letterMatch ? letterMatch[0].charCodeAt(0) - 65 : 0;
      baseQuestion.options = safeOpts;
      baseQuestion.correctIndex = Math.max(0, Math.min(safeOpts.length - 1, letterIdx));
    } else if (qType === 'multi_choice') {
      const safeOpts = options.length >= 2 ? options : ['选项 A', '选项 B', '选项 C', '选项 D'];
      const letters = Array.from(new Set(ansRaw.toUpperCase().match(/[A-E]/g) ?? ['A', 'B']));
      const indices = letters
        .map((l) => l.charCodeAt(0) - 65)
        .filter((i) => i >= 0 && i < safeOpts.length)
        .sort((a, b) => a - b);
      baseQuestion.options = safeOpts;
      baseQuestion.correctIndices = indices.length > 0 ? indices : [0, 1];
    } else if (qType === 'judge') {
      const isFalse = /错|否|假|×|✗|false/i.test(ansRaw);
      baseQuestion.correctJudge = !isFalse;
    } else {
      const candidates = ansRaw
        ? ansRaw.split(/[或/|｜]/).map((s) => s.trim()).filter(Boolean)
        : ['略'];
      baseQuestion.correctAnswers = candidates;
      baseQuestion.blankPlaceholder = '请输入你的作答';
    }

    parsed.push(baseQuestion);
  });

  return parsed;
}
