export type StageId = 'primary' | 'junior' | 'senior';

export type SubjectId =
  | 'chinese'
  | 'math'
  | 'english'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'politics'
  | 'history'
  | 'geography'
  | 'science';

export type TextbookEdition = 'shanghai' | 'renjiao';

export type QuestionType = 'choice' | 'multi_choice' | 'fill_blank' | 'judge';

export type AiProviderId = 'doubao' | 'qwen' | 'deepseek' | 'kimi' | 'gemini';

export interface CrossSubjectLink {
  targetId: string;
  relation: string;
  strength: number; // 1-3
}

export interface KnowledgeNode {
  id: string;
  title: string;
  stage: StageId;
  gradeLabel: string;
  subject: SubjectId;
  description: string;
  coreFormulaOrRule: string;
  formulas: string[];
  keyDetails: string[];
  subConcepts: string[];
  prerequisites: string[];
  crossSubjectLinks: CrossSubjectLink[];
  x: number;
  y: number;
  baseMastery: number;
  editions?: TextbookEdition[];
  shanghaiGradeLabel?: string;
  renjiaoGradeLabel?: string;
  shanghaiChapter?: string;
  renjiaoChapter?: string;
}

export interface OptionErrorDiagnostic {
  problemType: string;
  errorPoint: string;
  rootCauseNodeId: string;
  rootCauseReason: string;
}

export interface BlankErrorRule {
  matchValues: string[];
  diagnostic: OptionErrorDiagnostic;
}

export interface Question {
  id: string;
  type: QuestionType;
  stage: StageId;
  gradeLabel: string;
  subject: SubjectId;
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
  errorDiagnostics?: Record<number, OptionErrorDiagnostic>;
  blankErrorRules?: BlankErrorRule[];
  defaultDiagnostic: OptionErrorDiagnostic;
  extensionQuestionIds: string[];
  source?: 'builtin' | 'doubao' | 'custom';
  edition?: 'shanghai' | 'renjiao' | 'general';
  district?: string;
  examYear?: string;
  examType?: string;
  photoDataUrl?: string;
  createdAt?: string;
}

export type MistakeStatus = 'unmastered' | 'reviewing' | 'mastered';

export interface AiDiagnosisResult {
  problemType: string;
  errorAnalysis: string;
  foundationReview: string;
  crossSubjectTip: string;
}

export interface MistakeRecord {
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
  status: MistakeStatus;
  aiDiagnosis?: AiDiagnosisResult;
  photoDataUrl?: string;
  isCustomUpload?: boolean;
  customQuestion?: {
    id: string;
    type: QuestionType;
    stage: StageId;
    gradeLabel: string;
    subject: SubjectId;
    knowledgeNodeId: string;
    title: string;
    stem: string;
    options?: string[];
    correctIndex?: number;
    correctIndices?: number[];
    correctJudge?: boolean;
    correctAnswers?: string[];
    analysis: string;
  };
}

export type StudentAnswerValue = number | number[] | boolean | string;

export interface ExamPaper {
  id: string;
  title: string;
  createdAt: string;
  strategyLabel: string;
  questionIds: string[];
  answers: Record<string, StudentAnswerValue>;
  submitted: boolean;
  score: number | null;
  durationSeconds: number;
}

export interface DailyProgress {
  date: string;
  practicedCount: number;
  correctCount: number;
  mistakesCleared: number;
}

export type AppTab =
  | 'home'
  | 'graph'
  | 'diagnosis'
  | 'practice'
  | 'paper'
  | 'mistakes'
  | 'report'
  | 'visual'
  | 'syllabus'
  | 'architecture';
