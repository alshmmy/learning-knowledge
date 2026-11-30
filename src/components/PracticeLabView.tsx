import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  Camera,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  FilePlus2,
  GitMerge,
  Image as ImageIcon,
  PlusCircle,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  KNOWLEDGE_NODES,
  NODE_MAP,
  QUESTIONS,
  STAGE_MAP,
  STAGES,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import {
  AiDiagnosisResult,
  KnowledgeNode,
  MistakeRecord,
  Question,
  QuestionType,
  StageId,
  StudentAnswerValue,
  SubjectId,
  TextbookEdition,
} from '../types/curriculum';
import {
  evaluateQuestionAnswer,
  getCorrectAnswerDisplay,
  getQuestionTypeLabel,
  isAnswerProvided,
} from '../utils/questionEvaluator';
import { AiTutorContext } from './AiTutorDrawer';
import { SHANGHAI_DISTRICTS } from '../data/k12ShanghaiBank';

interface PracticeLabViewProps {
  initialNodeFilter: string | null;
  initialQuestionId: string | null;
  onClearExternalFilter: () => void;
  mistakes: MistakeRecord[];
  localQuestions: Question[];
  solvedHistory: Record<string, boolean>;
  textbookEdition: TextbookEdition;
  onChangeTextbookEdition: (edition: TextbookEdition) => void;
  onRecordAttempt: (params: {
    question: Question;
    answer: StudentAnswerValue;
  }) => MistakeRecord | null;
  onSaveAiDiagnosis: (mistakeId: string, diagnosis: AiDiagnosisResult) => void;
  onInspectGraphNode: (nodeId: string) => void;
  onOpenAiTutor: (ctx: AiTutorContext) => void;
  onOpenQuestionGenerator: (node: KnowledgeNode) => void;
  onOpenQuestionScanner: (node?: KnowledgeNode | null) => void;
  onDeleteLocalQuestion: (questionId: string) => void;
  onGoToMistakes: () => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];
const PAGE_SIZE = 40;

export const PracticeLabView: React.FC<PracticeLabViewProps> = ({
  initialNodeFilter,
  initialQuestionId,
  onClearExternalFilter,
  mistakes,
  localQuestions,
  solvedHistory,
  textbookEdition,
  onChangeTextbookEdition,
  onRecordAttempt,
  onSaveAiDiagnosis,
  onInspectGraphNode,
  onOpenAiTutor,
  onOpenQuestionGenerator,
  onOpenQuestionScanner,
  onDeleteLocalQuestion,
  onGoToMistakes,
}) => {
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | '基础' | '进阶' | '压轴'>('all');
  const [editionFilter, setEditionFilter] = useState<
    'all' | 'shanghai' | 'renjiao' | 'custom_scan'
  >('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [nodeFilter, setNodeFilter] = useState<string | null>(initialNodeFilter);
  const [page, setPage] = useState<number>(1);
  const [showPhotoPreview, setShowPhotoPreview] = useState<boolean>(false);

  const allQuestions = useMemo(
    () => [...localQuestions, ...QUESTIONS],
    [localQuestions]
  );

  const allQuestionMap = useMemo(() => {
    const map: Record<string, Question> = {};
    for (const q of allQuestions) {
      map[q.id] = q;
    }
    return map;
  }, [allQuestions]);

  const nodeQuestionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of allQuestions) {
      counts[q.knowledgeNodeId] = (counts[q.knowledgeNodeId] ?? 0) + 1;
    }
    return counts;
  }, [allQuestions]);

  const subjectQuestionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of allQuestions) {
      if (stageFilter !== 'all' && q.stage !== stageFilter) continue;
      counts[q.subject] = (counts[q.subject] ?? 0) + 1;
    }
    return counts;
  }, [allQuestions, stageFilter]);

  const [activeQuestionId, setActiveQuestionId] = useState<string>(
    initialQuestionId ?? allQuestions[0]?.id ?? QUESTIONS[0].id
  );

  const [answerValue, setAnswerValue] = useState<StudentAnswerValue | undefined>(
    undefined
  );
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [lastMistakeId, setLastMistakeId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiDiagnosisResult | null>(null);

  useEffect(() => {
    if (initialNodeFilter) {
      setNodeFilter(initialNodeFilter);
      setStageFilter('all');
      setSubjectFilter('all');
      setTypeFilter('all');
      setDifficultyFilter('all');
      setSearchKeyword('');
      setPage(1);
      const matched = allQuestions.find((q) => q.knowledgeNodeId === initialNodeFilter);
      if (matched) {
        setActiveQuestionId(matched.id);
      }
      setAnswerValue(undefined);
      setSubmitted(false);
      setAiResult(null);
      setAiError(null);
    }
  }, [initialNodeFilter, allQuestions]);

  useEffect(() => {
    if (initialQuestionId && allQuestionMap[initialQuestionId]) {
      setActiveQuestionId(initialQuestionId);
      setAnswerValue(undefined);
      setSubmitted(false);
      setShowPhotoPreview(false);
      setAiResult(null);
      setAiError(null);
    }
  }, [initialQuestionId, allQuestionMap]);

  useEffect(() => {
    setPage(1);
  }, [stageFilter, subjectFilter, typeFilter, difficultyFilter, editionFilter, districtFilter, nodeFilter, searchKeyword]);

  const filteredQuestions = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (nodeFilter && q.knowledgeNodeId !== nodeFilter) return false;
      if (stageFilter !== 'all' && q.stage !== stageFilter) return false;
      if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (editionFilter === 'shanghai' && q.edition !== 'shanghai') return false;
      if (editionFilter === 'renjiao' && q.edition !== 'renjiao') return false;
      if (
        editionFilter === 'custom_scan' &&
        q.source !== 'custom' &&
        q.source !== 'doubao'
      ) {
        return false;
      }
      if (districtFilter !== 'all' && q.district !== districtFilter) return false;
      if (kw) {
        const hay = `${q.title} ${q.stem} ${q.gradeLabel} ${q.district || ''} ${q.examYear || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [allQuestions, stageFilter, subjectFilter, typeFilter, difficultyFilter, editionFilter, districtFilter, nodeFilter, searchKeyword]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  const activeQuestion =
    filteredQuestions.find((q) => q.id === activeQuestionId) ??
    filteredQuestions[0] ??
    null;
  const activeNode = activeQuestion
    ? NODE_MAP[activeQuestion.knowledgeNodeId]
    : nodeFilter
    ? NODE_MAP[nodeFilter]
    : undefined;

  const availableSubjects = useMemo(() => {
    if (stageFilter === 'all') return SUBJECTS;
    return SUBJECTS.filter((s) => s.stages.includes(stageFilter));
  }, [stageFilter]);

  const selectableNodes = useMemo(() => {
    return KNOWLEDGE_NODES.filter((n) => {
      if (stageFilter !== 'all' && n.stage !== stageFilter) return false;
      if (subjectFilter !== 'all' && n.subject !== subjectFilter) return false;
      return true;
    });
  }, [stageFilter, subjectFilter]);

  const handleSelectQuestion = (qId: string) => {
    setActiveQuestionId(qId);
    const idxInFiltered = filteredQuestions.findIndex((q) => q.id === qId);
    if (idxInFiltered >= 0) {
      setPage(Math.floor(idxInFiltered / PAGE_SIZE) + 1);
    }
    setAnswerValue(undefined);
    setSubmitted(false);
    setShowPhotoPreview(false);
    setLastMistakeId(null);
    setAiResult(null);
    setAiError(null);
  };

  const handlePickRandomQuestion = () => {
    if (filteredQuestions.length === 0) return;
    const randIdx = Math.floor(Math.random() * filteredQuestions.length);
    const picked = filteredQuestions[randIdx];
    setActiveQuestionId(picked.id);
    setPage(Math.floor(randIdx / PAGE_SIZE) + 1);
    setAnswerValue(undefined);
    setSubmitted(false);
    setLastMistakeId(null);
    setAiResult(null);
    setAiError(null);
  };

  const toggleMultiChoice = (idx: number) => {
    if (submitted) return;
    const prev = Array.isArray(answerValue) ? answerValue : [];
    if (prev.includes(idx)) {
      setAnswerValue(prev.filter((i) => i !== idx));
    } else {
      setAnswerValue([...prev, idx].sort((a, b) => a - b));
    }
  };

  const handleSubmitAnswer = () => {
    if (!activeQuestion || !isAnswerProvided(activeQuestion, answerValue)) return;
    setSubmitted(true);
    setAiResult(null);
    setAiError(null);
    const createdOrUpdated = onRecordAttempt({
      question: activeQuestion,
      answer: answerValue as StudentAnswerValue,
    });
    if (createdOrUpdated) {
      setLastMistakeId(createdOrUpdated.id);
    }
  };

  const handleResetQuestion = () => {
    setAnswerValue(undefined);
    setSubmitted(false);
    setLastMistakeId(null);
    setAiResult(null);
    setAiError(null);
  };

  const handleNextProgressiveQuestion = () => {
    if (filteredQuestions.length === 0) return;
    const currentDiff = activeQuestion?.difficulty ?? '基础';
    const nextTierOrder: Array<'基础' | '进阶' | '压轴'> =
      currentDiff === '基础'
        ? ['进阶', '压轴', '基础']
        : currentDiff === '进阶'
        ? ['压轴', '基础', '进阶']
        : ['基础', '进阶', '压轴'];

    const pool = activeQuestion
      ? filteredQuestions.filter(
          (q) =>
            q.id !== activeQuestion.id &&
            (!nodeFilter ? q.knowledgeNodeId === activeQuestion.knowledgeNodeId || filteredQuestions.length < 30 : true)
        )
      : filteredQuestions;

    const searchPool = pool.length > 0 ? pool : filteredQuestions;
    let chosen: Question | undefined;
    for (const tier of nextTierOrder) {
      const unsolvedTier = searchPool.filter(
        (q) => q.difficulty === tier && solvedHistory[q.id] !== true
      );
      if (unsolvedTier.length > 0) {
        chosen = unsolvedTier[Math.floor(Math.random() * Math.min(unsolvedTier.length, 30))];
        break;
      }
      const anyTier = searchPool.filter((q) => q.difficulty === tier);
      if (anyTier.length > 0) {
        chosen = anyTier[Math.floor(Math.random() * Math.min(anyTier.length, 30))];
        break;
      }
    }
    if (!chosen) {
      chosen = searchPool[0];
    }
    if (chosen) {
      handleSelectQuestion(chosen.id);
    }
  };

  const activeNodeDifficultySummary = useMemo(() => {
    if (!activeQuestion) return null;
    const targetId = activeQuestion.knowledgeNodeId;
    let basic = 0;
    let mid = 0;
    let hard = 0;
    for (const q of allQuestions) {
      if (q.knowledgeNodeId !== targetId) continue;
      if (q.difficulty === '基础') basic++;
      else if (q.difficulty === '进阶') mid++;
      else hard++;
    }
    return { basic, mid, hard, total: basic + mid + hard };
  }, [activeQuestion, allQuestions]);

  const evaluation = useMemo(() => {
    if (!submitted || !activeQuestion) return null;
    return evaluateQuestionAnswer(activeQuestion, answerValue);
  }, [submitted, activeQuestion, answerValue]);

  const isCorrect = evaluation?.isCorrect ?? false;
  const diagnostic = evaluation && !isCorrect ? evaluation.diagnostic : null;
  const foundationNode = diagnostic ? NODE_MAP[diagnostic.rootCauseNodeId] : null;

  const recommendedQuestions = useMemo(() => {
    if (!activeQuestion) return [];
    const ids = new Set<string>(activeQuestion.extensionQuestionIds);
    if (diagnostic?.rootCauseNodeId) {
      for (const q of allQuestions) {
        if (q.knowledgeNodeId === diagnostic.rootCauseNodeId && q.id !== activeQuestion.id) {
          ids.add(q.id);
          if (ids.size >= 8) break;
        }
      }
    }
    return Array.from(ids)
      .map((id) => allQuestionMap[id])
      .filter((q): q is Question => Boolean(q) && q.id !== activeQuestion.id)
      .slice(0, 4);
  }, [activeQuestion, diagnostic, allQuestions, allQuestionMap]);

  const handleAiDiagnose = async () => {
    if (!evaluation || !activeQuestion) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const preTitles = activeNode
        ? activeNode.prerequisites.map((id) => NODE_MAP[id]?.title).filter(Boolean)
        : [];
      const res = await fetch('/api/diagnose-mistake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stageLabel: STAGE_MAP[activeQuestion.stage].label,
          subjectLabel: SUBJECT_MAP[activeQuestion.subject].label,
          questionStem: `[${getQuestionTypeLabel(activeQuestion.type)}] ${activeQuestion.stem}`,
          selectedOption: evaluation.userAnswerDisplay,
          correctOption: getCorrectAnswerDisplay(activeQuestion),
          knowledgeTitle: activeNode?.title,
          prerequisiteTitles: preTitles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI 诊断请求失败');
      } else {
        setAiResult(data);
        if (lastMistakeId) {
          onSaveAiDiagnosis(lastMistakeId, data);
        }
      }
    } catch {
      setAiError('网络请求异常，当前已自动展示图谱本地诊断结果。');
    } finally {
      setAiLoading(false);
    }
  };

  const mistakeMapByQuestion = useMemo(() => {
    const map: Record<string, MistakeRecord> = {};
    for (const m of mistakes) {
      map[m.questionId] = m;
    }
    return map;
  }, [mistakes]);

  const canSubmit = activeQuestion ? isAnswerProvided(activeQuestion, answerValue) : false;

  const filterNodeObj = nodeFilter ? NODE_MAP[nodeFilter] : activeNode;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Stage / Subject / Type Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
              全学科分级练习与错因溯源
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              涵盖 {KNOWLEDGE_NODES.length} 个精细知识点（内置{' '}
              <span className="tabular-nums font-semibold text-slate-900">
                {QUESTIONS.length.toLocaleString()}
              </span>{' '}
              题，含上教版 / 人教版双教材题库 + 自建/拍照题{' '}
              <span className="tabular-nums font-semibold text-blue-700">
                {localQuestions.length}
              </span>{' '}
              题）。答错后自动记入错题库并回溯基础知识点。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
              role="group"
              aria-label="教材版本快捷切换"
            >
              <button
                type="button"
                onClick={() => {
                  onChangeTextbookEdition('shanghai');
                  setEditionFilter('shanghai');
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  textbookEdition === 'shanghai'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                上教版
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeTextbookEdition('renjiao');
                  setEditionFilter('renjiao');
                  setDistrictFilter('all');
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  textbookEdition === 'renjiao'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                人教版
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuestionScanner(filterNodeObj ?? null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              批量拍照 / Word·PDF 导题入库
            </button>
            {filterNodeObj && (
              <button
                type="button"
                onClick={() => onOpenQuestionGenerator(filterNodeObj)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                为「{filterNodeObj.title}」从豆包找题
              </button>
            )}
            {nodeFilter && NODE_MAP[nodeFilter] && (
              <div className="flex items-center gap-2 text-xs bg-blue-50 text-blue-900 border border-blue-200 px-3 py-2 rounded-lg">
                <span>知识点：{NODE_MAP[nodeFilter].title}</span>
                <button
                  type="button"
                  onClick={() => {
                    setNodeFilter(null);
                    onClearExternalFilter();
                  }}
                  className="font-semibold underline hover:text-blue-700"
                >
                  清除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stage Tabs & Question Type Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setStageFilter('all');
                  setNodeFilter(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  stageFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                全部学段
              </button>
              {STAGES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStageFilter(st.id);
                    setNodeFilter(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    stageFilter === st.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {(
                [
                  { id: 'all', label: '全部题型' },
                  { id: 'choice', label: '单选题' },
                  { id: 'multi_choice', label: '多选题' },
                  { id: 'fill_blank', label: '填空题' },
                  { id: 'judge', label: '判断题' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTypeFilter(tf.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === tf.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            <select
              aria-label="按具体知识点筛选"
              value={nodeFilter ?? 'all'}
              onChange={(e) => {
                const v = e.target.value;
                setNodeFilter(v === 'all' ? null : v);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600 max-w-[260px]"
            >
              <option value="all">全部知识点（{selectableNodes.length} 个）</option>
              {selectableNodes.map((n) => {
                const qCount = nodeQuestionCounts[n.id] ?? 0;
                return (
                  <option key={n.id} value={n.id}>
                    {STAGE_MAP[n.stage].label}·{SUBJECT_MAP[n.subject].label}｜{n.title} ({qCount}题)
                  </option>
                );
              })}
            </select>

            <select
              aria-label="按难度筛选"
              value={difficultyFilter}
              onChange={(e) =>
                setDifficultyFilter(e.target.value as 'all' | '基础' | '进阶' | '压轴')
              }
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">全部难度</option>
              <option value="基础">基础巩固</option>
              <option value="进阶">进阶提升</option>
              <option value="压轴">压轴拔高</option>
            </select>

            <select
              aria-label="按教材版本与来源筛选"
              value={editionFilter}
              onChange={(e) => {
                const next = e.target.value as 'all' | 'shanghai' | 'renjiao' | 'custom_scan';
                setEditionFilter(next);
                if (next !== 'shanghai') setDistrictFilter('all');
                if (next === 'shanghai' || next === 'renjiao') {
                  onChangeTextbookEdition(next);
                }
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">全部教材来源</option>
              <option value="shanghai">上教版 · 上海各区真题</option>
              <option value="renjiao">人教版 · 统编教材同步</option>
              <option value="custom_scan">家长拍照 / 导题入库 ({localQuestions.length})</option>
            </select>

            <select
              aria-label="按上海区县筛选"
              value={districtFilter}
              onChange={(e) => {
                const d = e.target.value;
                setDistrictFilter(d);
                if (d !== 'all' && editionFilter === 'all') {
                  setEditionFilter('shanghai');
                }
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">全部区县</option>
              {SHANGHAI_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  上海·{d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索题目关键词..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={handlePickRandomQuestion}
              disabled={filteredQuestions.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-40"
              title="从当前筛选题库中随机抽取一题作答"
            >
              <Shuffle className="w-3.5 h-3.5 text-blue-700" />
              随机抽题
            </button>
          </div>
        </div>

        {/* Subject Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('all');
              setNodeFilter(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap tabular-nums ${
              subjectFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
            }`}
          >
            全科 ({allQuestions.length.toLocaleString()})
          </button>
          {availableSubjects.map((sub) => {
            const count = subjectQuestionCounts[sub.id] ?? 0;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSubjectFilter(sub.id);
                  setNodeFilter(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap tabular-nums ${
                  subjectFilter === sub.id
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {sub.label} ({count.toLocaleString()})
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Practice Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Question List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <span className="text-xs font-semibold text-slate-700">
              题目列表（共{' '}
              <span className="tabular-nums">{filteredQuestions.length.toLocaleString()}</span> 题）
            </span>
            <div className="flex items-center gap-2">
              {totalPages > 1 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {safePage}/{totalPages} 页
                </span>
              )}
              {localQuestions.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-medium">
                  <Database className="w-3 h-3" />
                  本地 {localQuestions.length}
                </span>
              )}
            </div>
          </div>
          {filteredQuestions.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 space-y-3">
              <div>当前筛选条件下暂无题目。</div>
              {nodeFilter && NODE_MAP[nodeFilter] && (
                <button
                  type="button"
                  onClick={() => onOpenQuestionGenerator(NODE_MAP[nodeFilter])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  立即从豆包为该知识点找题
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {pagedQuestions.map((q, idx) => {
                  const globalIdx = (safePage - 1) * PAGE_SIZE + idx + 1;
                  const isSelected = activeQuestion ? q.id === activeQuestion.id : false;
                  const sub = SUBJECT_MAP[q.subject];
                  const mistake = mistakeMapByQuestion[q.id];
                  const solvedOk = solvedHistory[q.id] === true;
                  const isLocal = q.source === 'doubao' || q.source === 'custom';

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleSelectQuestion(q.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors focus-visible:outline-none focus-visible:bg-blue-50 ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono tabular-nums text-slate-400">
                            {String(globalIdx).padStart(2, '0')}
                          </span>
                          <span className="font-semibold" style={{ color: sub.textHex }}>
                            {sub.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{q.gradeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700 font-medium">
                            {getQuestionTypeLabel(q.type)}
                          </span>
                          {isLocal ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 font-medium">
                                {q.photoDataUrl ? '拍照录入' : '自建/豆包'}
                              </span>
                            </>
                          ) : q.edition === 'shanghai' ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 font-medium">
                                上教版{q.district ? `·${q.district}` : ''}
                              </span>
                            </>
                          ) : q.edition === 'renjiao' ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-700 font-medium">
                                人教版{q.examType ? `·${q.examType}` : ''}
                              </span>
                            </>
                          ) : null}
                        </div>
                        {mistake && mistake.status !== 'mastered' ? (
                          <span className="text-rose-600 font-medium shrink-0">有错题记录</span>
                        ) : solvedOk ? (
                          <span className="text-emerald-700 font-medium shrink-0">已答对</span>
                        ) : null}
                      </div>
                      <div
                        className={`mt-1 text-sm font-medium line-clamp-1 ${
                          isSelected ? 'text-blue-800' : 'text-slate-900'
                        }`}
                      >
                        {q.title}
                      </div>
                    </button>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    上一页
                  </button>
                  <span className="font-mono tabular-nums text-slate-600">
                    第 {safePage} / {totalPages} 页
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    下一页
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Active Question Solver + Traceability Diagnostics */}
        <div className="lg:col-span-8 space-y-6">
          {!activeQuestion ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="font-display text-lg font-semibold text-slate-900">
                {nodeFilter && NODE_MAP[nodeFilter]
                  ? `「${NODE_MAP[nodeFilter].title}」当前尚未存入练习题`
                  : '当前筛选条件下暂无题目'}
              </div>
              {nodeFilter && NODE_MAP[nodeFilter] && (
                <div className="max-w-xl mx-auto text-xs text-slate-600 leading-relaxed space-y-2">
                  <p>核心公式 / 规律：{NODE_MAP[nodeFilter].coreFormulaOrRule}</p>
                  <p>
                    你可以直接点击下方按钮打开网页版豆包按本知识点出题，找完题粘贴回来会自动保存到设备本地数据库，做错的题也会全部自动进入错题库。
                  </p>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {nodeFilter && NODE_MAP[nodeFilter] && (
                  <button
                    type="button"
                    onClick={() => onOpenQuestionGenerator(NODE_MAP[nodeFilter])}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    <PlusCircle className="w-4 h-4" />
                    用豆包为本知识点找题 / 出题
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setNodeFilter(null);
                    setStageFilter('all');
                    setSubjectFilter('all');
                    setTypeFilter('all');
                    setDifficultyFilter('all');
                    setSearchKeyword('');
                    onClearExternalFilter();
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  查看全部题目
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                {/* Unboxed Question Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-semibold"
                      style={{ color: SUBJECT_MAP[activeQuestion.subject].textHex }}
                    >
                      {SUBJECT_MAP[activeQuestion.subject].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{STAGE_MAP[activeQuestion.stage].label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeQuestion.gradeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-800">
                      {getQuestionTypeLabel(activeQuestion.type)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>难度：{activeQuestion.difficulty}</span>
                    {activeNodeDifficultySummary && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600 tabular-nums">
                          本考点共 {activeNodeDifficultySummary.total} 题（基础 {activeNodeDifficultySummary.basic} / 进阶 {activeNodeDifficultySummary.mid} / 压轴 {activeNodeDifficultySummary.hard}）
                        </span>
                      </>
                    )}
                    {activeQuestion.edition === 'shanghai' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 font-semibold">
                          上教版{activeQuestion.district ? ` · ${activeQuestion.district}` : ''}
                          {activeQuestion.examYear ? ` · ${activeQuestion.examYear}` : ''}
                          {activeQuestion.examType ? ` ${activeQuestion.examType}` : ''}
                        </span>
                      </>
                    )}
                    {activeQuestion.edition === 'renjiao' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-blue-700 font-semibold">
                          人教版
                          {activeQuestion.examYear ? ` · ${activeQuestion.examYear}` : ''}
                          {activeQuestion.examType ? ` · ${activeQuestion.examType}` : ''}
                        </span>
                      </>
                    )}
                    {(activeQuestion.source === 'doubao' ||
                      activeQuestion.source === 'custom') && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 font-semibold">
                          {activeQuestion.photoDataUrl ? '家长拍照录入' : '豆包找题 · 本地库'}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {activeNode && (
                      <button
                        type="button"
                        onClick={() => onInspectGraphNode(activeNode.id)}
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                      >
                        关联节点：{activeNode.title}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(activeQuestion.source === 'doubao' ||
                      activeQuestion.source === 'custom') && (
                      <button
                        type="button"
                        onClick={() => onDeleteLocalQuestion(activeQuestion.id)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-600 transition-colors"
                        title="从本地与服务端自定义题库移除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        删除自建题
                      </button>
                    )}
                  </div>
                </div>

                {/* Stem */}
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {activeQuestion.title}
                  </h2>
                  <p className="mt-3 text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                    {activeQuestion.stem}
                  </p>
                  {activeQuestion.photoDataUrl && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setShowPhotoPreview((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        {showPhotoPreview ? '收起原始试卷照片' : '查看原始试卷照片'}
                      </button>
                      {showPhotoPreview && (
                        <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                          <img
                            src={activeQuestion.photoDataUrl}
                            alt="原始纸质题目照片"
                            className="max-h-72 rounded-lg object-contain mx-auto"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

            {/* Answer Input by Question Type */}
            {activeQuestion.type === 'choice' && activeQuestion.options && (
              <div className="space-y-2.5">
                {activeQuestion.options.map((opt, idx) => {
                  const isChosen = answerValue === idx;
                  const isRightOption = idx === activeQuestion.correctIndex;

                  let containerCls =
                    'border-slate-200 bg-white hover:bg-slate-50 text-slate-800';
                  if (!submitted && isChosen) {
                    containerCls = 'border-blue-600 bg-blue-50/70 text-slate-900';
                  } else if (submitted && isRightOption) {
                    containerCls = 'border-emerald-600 bg-emerald-50/70 text-emerald-950';
                  } else if (submitted && isChosen && !isRightOption) {
                    containerCls = 'border-rose-500 bg-rose-50/70 text-rose-950';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswerValue(idx)}
                      className={`w-full text-left px-4 py-3.5 min-h-[46px] rounded-lg border transition-colors flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${containerCls}`}
                    >
                      <span className="font-mono text-sm font-semibold shrink-0 mt-0.5">
                        {OPTION_LABELS[idx]}.
                      </span>
                      <span className="text-sm leading-relaxed flex-1">{opt}</span>
                      {submitted && isRightOption && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      {submitted && isChosen && !isRightOption && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {activeQuestion.type === 'multi_choice' && activeQuestion.options && (
              <div className="space-y-2.5">
                <div className="text-xs text-slate-500">
                  本题为多项选择题，请勾选所有符合题意的选项：
                </div>
                {activeQuestion.options.map((opt, idx) => {
                  const selectedArr = Array.isArray(answerValue) ? answerValue : [];
                  const isChosen = selectedArr.includes(idx);
                  const isRightOption = (activeQuestion.correctIndices ?? []).includes(idx);

                  let containerCls =
                    'border-slate-200 bg-white hover:bg-slate-50 text-slate-800';
                  if (!submitted && isChosen) {
                    containerCls = 'border-blue-600 bg-blue-50/70 text-slate-900';
                  } else if (submitted && isRightOption) {
                    containerCls = 'border-emerald-600 bg-emerald-50/70 text-emerald-950';
                  } else if (submitted && isChosen && !isRightOption) {
                    containerCls = 'border-rose-500 bg-rose-50/70 text-rose-950';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={submitted}
                      onClick={() => toggleMultiChoice(idx)}
                      className={`w-full text-left px-4 py-3.5 min-h-[46px] rounded-lg border transition-colors flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${containerCls}`}
                    >
                      {isChosen ? (
                        <CheckSquare className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className="font-mono text-sm font-semibold shrink-0 mt-0.5">
                        {OPTION_LABELS[idx]}.
                      </span>
                      <span className="text-sm leading-relaxed flex-1">{opt}</span>
                      {submitted && isRightOption && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      )}
                      {submitted && isChosen && !isRightOption && (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {activeQuestion.type === 'judge' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { val: true, label: '正确（✓）' },
                  { val: false, label: '错误（✗）' },
                ].map((opt) => {
                  const isChosen = answerValue === opt.val;
                  const isRightOption = activeQuestion.correctJudge === opt.val;
                  let cls = 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800';
                  if (!submitted && isChosen) {
                    cls = 'border-blue-600 bg-blue-50/70 text-slate-900 font-semibold';
                  } else if (submitted && isRightOption) {
                    cls = 'border-emerald-600 bg-emerald-50/70 text-emerald-950 font-semibold';
                  } else if (submitted && isChosen && !isRightOption) {
                    cls = 'border-rose-500 bg-rose-50/70 text-rose-950 font-semibold';
                  }

                  return (
                    <button
                      key={String(opt.val)}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswerValue(opt.val)}
                      className={`px-4 py-3.5 min-h-[48px] rounded-lg border text-sm flex items-center justify-between transition-colors ${cls}`}
                    >
                      <span>{opt.label}</span>
                      {submitted && isRightOption && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      )}
                      {submitted && isChosen && !isRightOption && (
                        <XCircle className="w-4 h-4 text-rose-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {activeQuestion.type === 'fill_blank' && (
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-600">
                  请在下方填写你的答案：
                </label>
                <div className="flex items-center gap-2.5 max-w-md">
                  <input
                    type="text"
                    disabled={submitted}
                    value={typeof answerValue === 'string' ? answerValue : ''}
                    onChange={(e) => setAnswerValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && canSubmit && !submitted) {
                        handleSubmitAnswer();
                      }
                    }}
                    placeholder={activeQuestion.blankPlaceholder || '请输入答案'}
                    className={`flex-1 px-4 py-2.5 text-sm font-mono border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                      submitted
                        ? isCorrect
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                          : 'border-rose-500 bg-rose-50 text-rose-950'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                  {activeQuestion.blankUnit && (
                    <span className="text-sm font-mono text-slate-600 shrink-0">
                      {activeQuestion.blankUnit}
                    </span>
                  )}
                </div>
                {submitted && !isCorrect && (
                  <div className="text-xs text-emerald-700 font-medium">
                    标准参考答案：{getCorrectAnswerDisplay(activeQuestion)}
                  </div>
                )}
              </div>
            )}

            {/* Submit / Retry Actions */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              {!submitted ? (
                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={handleSubmitAnswer}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  提交答案并诊断
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleNextProgressiveQuestion}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                    下一题（梯度强化）
                  </button>
                  <button
                    type="button"
                    onClick={handleResetQuestion}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    重新作答
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAiTutor({
                        mistakeId: lastMistakeId ?? undefined,
                        title: activeQuestion.title,
                        stageLabel: STAGE_MAP[activeQuestion.stage].label,
                        subjectLabel: SUBJECT_MAP[activeQuestion.subject].label,
                        stem: activeQuestion.stem,
                        userAnswer: evaluation?.userAnswerDisplay,
                        correctAnswer: getCorrectAnswerDisplay(activeQuestion),
                        errorType: diagnostic?.problemType,
                        foundationTitle: foundationNode?.title,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    <Bot className="w-4 h-4" />
                    问网页版豆包
                  </button>
                  {!isCorrect && (
                    <button
                      type="button"
                      onClick={handleAiDiagnose}
                      disabled={aiLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4 text-blue-700" />
                      {aiLoading ? 'AI 诊断中...' : '站内 AI 深度溯源'}
                    </button>
                  )}
                </div>
              )}

              {submitted && (
                <div className="text-sm font-medium">
                  {isCorrect ? (
                    <span className="text-emerald-700 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      回答正确，对应知识点掌握度已提升
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-rose-700 inline-flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4" />
                        已自动提交至错题库并生成错因溯源报告
                      </span>
                      <button
                        type="button"
                        onClick={onGoToMistakes}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        去错题库重练组卷
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Official Solution Explanation when submitted */}
            {submitted && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="text-xs font-semibold text-slate-700">标准解题解析</div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeQuestion.analysis}
                </p>
              </div>
            )}
          </div>

          {/* 联系部分核心：错误诊断、基础知识点回溯与拓展练习推荐 */}
          {submitted && !isCorrect && diagnostic && evaluation && (
            <div className="bg-white border border-rose-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-rose-100">
                <h3 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
                  <GitMerge className="w-4 h-4 text-rose-600" />
                  错因溯源诊断与知识关联推荐
                </h3>
                <span className="text-xs font-medium text-rose-700">
                  你的作答：{evaluation.userAnswerDisplay} · 标准答案：{evaluation.correctAnswerDisplay}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500">
                    1. 问题点定位（错误归因类型）
                  </div>
                  <div className="text-sm font-semibold text-rose-700">
                    {diagnostic.problemType}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {diagnostic.rootCauseReason}
                  </p>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500">
                    2. 具体错误点剖析
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {diagnostic.errorPoint}
                  </p>
                </div>
              </div>

              {foundationNode && (
                <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-blue-800">
                      3. 回溯关联的基础知识点
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {STAGE_MAP[foundationNode.stage].label} · {SUBJECT_MAP[foundationNode.subject].label} · {foundationNode.title}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {foundationNode.coreFormulaOrRule}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectGraphNode(foundationNode.id)}
                    className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    在图谱中查看脉络
                  </button>
                </div>
              )}

              {aiResult && (
                <div className="p-4 bg-slate-900 text-slate-100 rounded-lg space-y-2.5">
                  <div className="text-xs font-semibold text-blue-300">
                    深度教研溯源报告 · {aiResult.problemType}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200">
                    <strong className="text-white">错因拆解：</strong>
                    {aiResult.errorAnalysis}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-200">
                    <strong className="text-white">基石补漏：</strong>
                    {aiResult.foundationReview}
                  </p>
                  <p className="text-xs leading-relaxed text-teal-300">
                    <strong>跨科启发：</strong>
                    {aiResult.crossSubjectTip}
                  </p>
                </div>
              )}

              {aiError && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  {aiError}
                </div>
              )}

              {recommendedQuestions.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <div className="text-xs font-semibold text-slate-700">
                    4. 推荐关联补漏与跨学科拓展练习（点击立即演练）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recommendedQuestions.map((rq) => (
                      <button
                        key={rq.id}
                        type="button"
                        onClick={() => handleSelectQuestion(rq.id)}
                        className="p-3.5 text-left border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 rounded-lg transition-colors group"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {SUBJECT_MAP[rq.subject].label} · {rq.gradeLabel} · {getQuestionTypeLabel(rq.type)}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700" />
                        </div>
                        <div className="mt-1 text-sm font-medium text-slate-900 group-hover:text-blue-800">
                          {rq.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
