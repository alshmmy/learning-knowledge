import { QUESTION_MAP } from '../data/k12Curriculum';
import {
  MistakeRecord,
  OptionErrorDiagnostic,
  Question,
  QuestionType,
  StudentAnswerValue,
} from '../types/curriculum';

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];

export function getMistakeQuestion(
  mistake: MistakeRecord
): Question | null {
  if (QUESTION_MAP[mistake.questionId]) {
    return QUESTION_MAP[mistake.questionId];
  }
  if (mistake.customQuestion) {
    const cq = mistake.customQuestion;
    return {
      id: cq.id,
      type: cq.type,
      stage: cq.stage,
      gradeLabel: cq.gradeLabel,
      subject: cq.subject,
      knowledgeNodeId: cq.knowledgeNodeId,
      title: cq.title,
      stem: cq.stem,
      options: cq.options,
      correctIndex: cq.correctIndex,
      correctIndices: cq.correctIndices,
      correctJudge: cq.correctJudge,
      correctAnswers: cq.correctAnswers,
      difficulty: '进阶',
      analysis: cq.analysis,
      defaultDiagnostic: {
        problemType: mistake.errorType,
        errorPoint: mistake.errorPoint,
        rootCauseNodeId: mistake.linkedFoundationNodeId,
        rootCauseReason: mistake.rootCauseReason,
      },
      extensionQuestionIds: [],
    };
  }
  return null;
}

export function resolveQuestionById(
  qId: string,
  mistakes: MistakeRecord[],
  localQuestions: Question[] = []
): Question | null {
  if (QUESTION_MAP[qId]) return QUESTION_MAP[qId];
  const localMatch = localQuestions.find((q) => q.id === qId);
  if (localMatch) return localMatch;
  const matchedMistake = mistakes.find((m) => m.questionId === qId);
  return matchedMistake ? getMistakeQuestion(matchedMistake) : null;
}

export function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case 'choice':
      return '单选题';
    case 'multi_choice':
      return '多选题';
    case 'fill_blank':
      return '填空题';
    case 'judge':
      return '判断题';
  }
}

export function normalizeBlankText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/°|度/g, '');
}

export function isAnswerProvided(
  question: Question,
  answer: StudentAnswerValue | undefined
): boolean {
  if (answer === undefined || answer === null) return false;
  switch (question.type) {
    case 'choice':
      return typeof answer === 'number';
    case 'multi_choice':
      return Array.isArray(answer) && answer.length > 0;
    case 'judge':
      return typeof answer === 'boolean';
    case 'fill_blank':
      return typeof answer === 'string' && answer.trim().length > 0;
  }
}

export function getCorrectAnswerDisplay(question: Question): string {
  switch (question.type) {
    case 'choice': {
      const idx = question.correctIndex ?? 0;
      const opt = question.options?.[idx] ?? '';
      return `${OPTION_LABELS[idx]}. ${opt}`;
    }
    case 'multi_choice': {
      const idxs = question.correctIndices ?? [];
      return idxs
        .map((i) => `${OPTION_LABELS[i]}. ${question.options?.[i] ?? ''}`)
        .join('；');
    }
    case 'judge':
      return question.correctJudge ? '正确（✓）' : '错误（✗）';
    case 'fill_blank': {
      const first = question.correctAnswers?.[0] ?? '';
      return question.blankUnit ? `${first} ${question.blankUnit}` : first;
    }
  }
}

export function evaluateQuestionAnswer(
  question: Question,
  answer: StudentAnswerValue | undefined
): {
  isCorrect: boolean;
  userAnswerDisplay: string;
  correctAnswerDisplay: string;
  diagnostic: OptionErrorDiagnostic;
} {
  const correctAnswerDisplay = getCorrectAnswerDisplay(question);

  if (!isAnswerProvided(question, answer)) {
    return {
      isCorrect: false,
      userAnswerDisplay: '未作答',
      correctAnswerDisplay,
      diagnostic: question.defaultDiagnostic,
    };
  }

  if (question.type === 'choice') {
    const idx = answer as number;
    const isCorrect = idx === question.correctIndex;
    const opt = question.options?.[idx] ?? '';
    const userAnswerDisplay = `${OPTION_LABELS[idx]}. ${opt}`;
    const diagnostic =
      question.errorDiagnostics?.[idx] ?? question.defaultDiagnostic;
    return { isCorrect, userAnswerDisplay, correctAnswerDisplay, diagnostic };
  }

  if (question.type === 'judge') {
    const val = answer as boolean;
    const isCorrect = val === question.correctJudge;
    const userAnswerDisplay = val ? '正确（✓）' : '错误（✗）';
    const key = val ? 1 : 0;
    const diagnostic =
      question.errorDiagnostics?.[key] ?? question.defaultDiagnostic;
    return { isCorrect, userAnswerDisplay, correctAnswerDisplay, diagnostic };
  }

  if (question.type === 'multi_choice') {
    const chosen = [...(answer as number[])].sort((a, b) => a - b);
    const expected = [...(question.correctIndices ?? [])].sort((a, b) => a - b);
    const isCorrect =
      chosen.length === expected.length &&
      chosen.every((val, i) => val === expected[i]);

    const userAnswerDisplay = chosen
      .map((i) => `${OPTION_LABELS[i]}. ${question.options?.[i] ?? ''}`)
      .join('；');

    let diagnostic = question.defaultDiagnostic;
    if (!isCorrect) {
      const wrongPicked = chosen.find((i) => !expected.includes(i));
      if (wrongPicked !== undefined && question.errorDiagnostics?.[wrongPicked]) {
        diagnostic = question.errorDiagnostics[wrongPicked];
      } else {
        const missed = expected.find((i) => !chosen.includes(i));
        if (missed !== undefined && question.errorDiagnostics?.[missed]) {
          diagnostic = question.errorDiagnostics[missed];
        }
      }
    }
    return { isCorrect, userAnswerDisplay, correctAnswerDisplay, diagnostic };
  }

  const rawStr = String(answer ?? '').trim();
  const normalized = normalizeBlankText(rawStr);
  const accepted = (question.correctAnswers ?? []).map(normalizeBlankText);
  const isCorrect = accepted.includes(normalized);
  const userAnswerDisplay = question.blankUnit
    ? `${rawStr} ${question.blankUnit}`
    : rawStr;

  let diagnostic = question.defaultDiagnostic;
  if (!isCorrect && question.blankErrorRules) {
    for (const rule of question.blankErrorRules) {
      if (rule.matchValues.some((v) => normalizeBlankText(v) === normalized)) {
        diagnostic = rule.diagnostic;
        break;
      }
    }
  }

  return { isCorrect, userAnswerDisplay, correctAnswerDisplay, diagnostic };
}
