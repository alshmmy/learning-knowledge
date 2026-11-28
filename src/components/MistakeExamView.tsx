import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Camera,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileCheck2,
  FilePlus2,
  GitBranch,
  NotebookPen,
  Play,
  RotateCcw,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  NODE_MAP,
  QUESTIONS,
  STAGE_MAP,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import {
  ExamPaper,
  MistakeRecord,
  MistakeStatus,
  Question,
  StudentAnswerValue,
  SubjectId,
} from '../types/curriculum';
import {
  evaluateQuestionAnswer,
  getCorrectAnswerDisplay,
  getQuestionTypeLabel,
  resolveQuestionById,
} from '../utils/questionEvaluator';
import { PhotoMistakeUploadModal } from './PhotoMistakeUploadModal';
import { AiTutorContext } from './AiTutorDrawer';

interface MistakeExamViewProps {
  mistakes: MistakeRecord[];
  localQuestions: Question[];
  examHistory: ExamPaper[];
  autoStartMode: boolean;
  onConsumeAutoStart: () => void;
  onAddCustomMistake: (mistake: MistakeRecord) => void;
  onDeleteMistake: (mistakeId: string) => void;
  onUpdateMistakeNote: (mistakeId: string, note: string) => void;
  onPracticeQuestion: (questionId: string) => void;
  onInspectGraphNode: (nodeId: string) => void;
  onCompleteExam: (paper: ExamPaper) => void;
  onOpenAiTutor: (ctx: AiTutorContext) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];

const STATUS_LABEL: Record<MistakeStatus, { text: string; cls: string }> = {
  unmastered: { text: '待攻克', cls: 'text-rose-700' },
  reviewing: { text: '巩固中', cls: 'text-amber-700' },
  mastered: { text: '已掌握', cls: 'text-emerald-700' },
};

export const MistakeExamView: React.FC<MistakeExamViewProps> = ({
  mistakes,
  localQuestions,
  examHistory,
  autoStartMode,
  onConsumeAutoStart,
  onAddCustomMistake,
  onDeleteMistake,
  onUpdateMistakeNote,
  onPracticeQuestion,
  onInspectGraphNode,
  onCompleteExam,
  onOpenAiTutor,
}) => {
  const [subMode, setSubMode] = useState<'bank' | 'generator' | 'runner'>('bank');
  const [statusFilter, setStatusFilter] = useState<MistakeStatus | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [zoomedPhotoUrl, setZoomedPhotoUrl] = useState<string | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');

  const [paperTitle, setPaperTitle] = useState<string>('错题攻坚与基础溯源专项重练卷');
  const [scopeStrategy, setScopeStrategy] = useState<
    'unmastered' | 'all_mistakes' | 'with_foundation'
  >('with_foundation');
  const [examSubjectScope, setExamSubjectScope] = useState<SubjectId | 'all'>('all');
  const [maxCount, setMaxCount] = useState<number>(6);

  const [activePaper, setActivePaper] = useState<ExamPaper | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    if (autoStartMode) {
      setSubMode('generator');
      onConsumeAutoStart();
    }
  }, [autoStartMode, onConsumeAutoStart]);

  useEffect(() => {
    if (subMode !== 'runner' || !activePaper || activePaper.submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [subMode, activePaper]);

  const allPoolQuestions = useMemo(
    () => [...localQuestions, ...QUESTIONS],
    [localQuestions]
  );

  const filteredMistakes = useMemo(() => {
    return mistakes.filter((m) => {
      const q = resolveQuestionById(m.questionId, mistakes, localQuestions);
      if (!q) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
      return true;
    });
  }, [mistakes, localQuestions, statusFilter, subjectFilter]);

  const previewPaperQuestions = useMemo(() => {
    const baseMistakes = mistakes.filter((m) => {
      const q = resolveQuestionById(m.questionId, mistakes, localQuestions);
      if (!q) return false;
      if (examSubjectScope !== 'all' && q.subject !== examSubjectScope) return false;
      if (scopeStrategy === 'unmastered' || scopeStrategy === 'with_foundation') {
        return m.status !== 'mastered';
      }
      return true;
    });

    const selectedIds = new Set<string>(baseMistakes.map((m) => m.questionId));

    if (scopeStrategy === 'with_foundation' && selectedIds.size < maxCount) {
      const targetNodes = Array.from(
        new Set(baseMistakes.map((m) => m.linkedFoundationNodeId).filter(Boolean))
      );
      const byNode: Record<string, string[]> = {};
      for (const nodeId of targetNodes) {
        byNode[nodeId] = [];
      }
      for (const q of allPoolQuestions) {
        if (byNode[q.knowledgeNodeId] && !selectedIds.has(q.id) && byNode[q.knowledgeNodeId].length < 3) {
          byNode[q.knowledgeNodeId].push(q.id);
        }
      }
      let round = 0;
      while (selectedIds.size < maxCount && round < 3) {
        let added = false;
        for (const nodeId of targetNodes) {
          const candidate = byNode[nodeId]?.[round];
          if (candidate && !selectedIds.has(candidate)) {
            selectedIds.add(candidate);
            added = true;
            if (selectedIds.size >= maxCount) break;
          }
        }
        if (!added) break;
        round += 1;
      }
    }

    if (selectedIds.size === 0) {
      for (const m of mistakes.slice(0, maxCount)) {
        selectedIds.add(m.questionId);
      }
    }

    return Array.from(selectedIds).slice(0, maxCount);
  }, [mistakes, localQuestions, allPoolQuestions, scopeStrategy, examSubjectScope, maxCount]);

  const handleGenerateAndStartExam = () => {
    if (previewPaperQuestions.length === 0) return;
    const strategyText =
      scopeStrategy === 'unmastered'
        ? '仅待攻克错题'
        : scopeStrategy === 'with_foundation'
        ? '错题 + 溯源基础题联动'
        : '全量历史错题回顾';

    const newPaper: ExamPaper = {
      id: `exam_${Date.now()}`,
      title: paperTitle.trim() || '错题智能重练卷',
      createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      strategyLabel: strategyText,
      questionIds: previewPaperQuestions,
      answers: {},
      submitted: false,
      score: null,
      durationSeconds: 0,
    };
    setActivePaper(newPaper);
    setElapsedSeconds(0);
    setSubMode('runner');
  };

  const handleSetExamAnswer = (qId: string, val: StudentAnswerValue) => {
    if (!activePaper || activePaper.submitted) return;
    setActivePaper({
      ...activePaper,
      answers: {
        ...activePaper.answers,
        [qId]: val,
      },
    });
  };

  const handleToggleExamMultiChoice = (qId: string, optIdx: number) => {
    if (!activePaper || activePaper.submitted) return;
    const prevVal = activePaper.answers[qId];
    const arr = Array.isArray(prevVal) ? prevVal : [];
    const nextArr = arr.includes(optIdx)
      ? arr.filter((i) => i !== optIdx)
      : [...arr, optIdx].sort((a, b) => a - b);
    handleSetExamAnswer(qId, nextArr);
  };

  const handleSubmitExam = () => {
    if (!activePaper || activePaper.submitted) return;
    let correct = 0;
    for (const qId of activePaper.questionIds) {
      const q = resolveQuestionById(qId, mistakes, localQuestions);
      if (!q) continue;
      const result = evaluateQuestionAnswer(q, activePaper.answers[qId]);
      if (result.isCorrect) {
        correct += 1;
      }
    }
    const score = Math.round((correct / activePaper.questionIds.length) * 100);
    const completedPaper: ExamPaper = {
      ...activePaper,
      submitted: true,
      score,
      durationSeconds: elapsedSeconds,
    };
    setActivePaper(completedPaper);
    onCompleteExam(completedPaper);
  };

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const unmasteredCount = mistakes.filter((m) => m.status === 'unmastered').length;
  const reviewingCount = mistakes.filter((m) => m.status === 'reviewing').length;
  const masteredCount = mistakes.filter((m) => m.status === 'mastered').length;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            全科错题库与智能重练组卷
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            支持拍照上传线下错题至错题数据库、直接唤起豆包等国内 AI 答疑，并将所有错题重新组卷练透。
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubMode('bank')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subMode === 'bank'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            错题库 ({mistakes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('generator')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subMode === 'generator'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            智能组卷中心
          </button>
          {activePaper && (
            <button
              type="button"
              onClick={() => setSubMode('runner')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subMode === 'runner'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              当前试卷
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Mistake Bank */}
      {subMode === 'bank' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `全部错题 (${mistakes.length})` },
                  { id: 'unmastered', label: `待攻克 (${unmasteredCount})` },
                  { id: 'reviewing', label: `巩固中 (${reviewingCount})` },
                  { id: 'mastered', label: `已掌握 (${masteredCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums ${
                    statusFilter === tab.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="按学科筛选错题"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">全部学科</option>
                {SUBJECTS.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-blue-700" />
                拍照上传错题
              </button>

              <button
                type="button"
                onClick={() => setSubMode('generator')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                将错题生成试卷
              </button>
            </div>
          </div>

          {filteredMistakes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500 space-y-3">
              <div>当前筛选条件下暂无错题记录。</div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                <Camera className="w-3.5 h-3.5" />
                拍照录入一道新错题
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMistakes.map((m) => {
                const q = resolveQuestionById(m.questionId, mistakes, localQuestions);
                if (!q) return null;
                const sub = SUBJECT_MAP[q.subject];
                const foundation = NODE_MAP[m.linkedFoundationNodeId];
                const st = STATUS_LABEL[m.status];

                return (
                  <div
                    key={m.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-slate-500">
                        <span className="font-semibold" style={{ color: sub.textHex }}>
                          {sub.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{STAGE_MAP[q.stage].label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.gradeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 font-medium">
                          {getQuestionTypeLabel(q.type)}
                        </span>
                        {m.isCustomUpload && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 font-medium">拍照入库</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{m.timestamp}</span>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <span className={`font-semibold ${st.cls}`}>{st.text}</span>
                        <span className="text-slate-400 tabular-nums">
                          重练 {m.retryCount} 次 · 连对 {m.consecutiveCorrect} 次
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="flex-1">
                        <h3 className="font-display text-base font-semibold text-slate-900">
                          {q.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                          {q.stem}
                        </p>
                      </div>

                      {m.photoDataUrl && m.photoDataUrl.startsWith('data:image/') && (
                        <button
                          type="button"
                          onClick={() => setZoomedPhotoUrl(m.photoDataUrl!)}
                          className="shrink-0 border border-slate-200 rounded-lg overflow-hidden bg-slate-50 hover:border-blue-400 transition-colors self-start"
                          title="点击查看大图"
                        >
                          <img
                            src={m.photoDataUrl}
                            alt={`${q.title} 错题照片`}
                            className="w-32 h-24 object-cover"
                          />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs leading-relaxed">
                      <div>
                        <div className="font-semibold text-slate-500 mb-1">问题点归因</div>
                        <div className="font-semibold text-rose-700">{m.errorType}</div>
                        <div className="text-slate-600 mt-0.5">{m.problemPoint}</div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-500 mb-1">
                          错误点剖析（错解：{m.userAnswerDisplay}）
                        </div>
                        <div className="text-slate-700">{m.errorPoint}</div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-500 mb-1">关联基础知识点</div>
                        {foundation ? (
                          <button
                            type="button"
                            onClick={() => onInspectGraphNode(foundation.id)}
                            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline text-left"
                          >
                            <GitBranch className="w-3.5 h-3.5 shrink-0" />
                            {SUBJECT_MAP[foundation.subject].label} · {foundation.title}
                          </button>
                        ) : null}
                        <div className="text-slate-600 mt-0.5">{m.rootCauseReason}</div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {editingNoteId === m.id ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="输入你的复盘笔记或避坑提醒..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateMistakeNote(m.id, noteDraft);
                              setEditingNoteId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                          >
                            保存
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-600 flex items-center gap-2">
                          <NotebookPen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {m.personalNote || '暂无个人复盘笔记，点击右侧添加避坑备忘'}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAiTutor({
                              mistakeId: m.id,
                              title: q.title,
                              stageLabel: STAGE_MAP[q.stage].label,
                              subjectLabel: sub.label,
                              stem: q.stem,
                              userAnswer: m.userAnswerDisplay,
                              correctAnswer: getCorrectAnswerDisplay(q),
                              errorType: m.errorType,
                              foundationTitle: foundation?.title,
                              photoDataUrl: m.photoDataUrl,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          <Bot className="w-3.5 h-3.5 text-blue-700" />
                          问网页版豆包
                        </button>

                        {editingNoteId !== m.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(m.id);
                              setNoteDraft(m.personalNote);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                          >
                            编辑笔记
                          </button>
                        )}

                        {!m.isCustomUpload ? (
                          <button
                            type="button"
                            onClick={() => onPracticeQuestion(q.id)}
                            className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                          >
                            单题重做
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onDeleteMistake(m.id)}
                            aria-label="删除自传错题"
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Exam Paper Generator */}
      {subMode === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              配置智能错题重练试卷
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  试卷名称
                </label>
                <input
                  type="text"
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  组卷策略
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'with_foundation',
                      title: '错题 + 前置基础联动',
                      desc: '错题原题与关联基石题同卷巩固',
                    },
                    {
                      id: 'unmastered',
                      title: '仅待攻克错题',
                      desc: '聚焦尚未连续答对的薄弱错题',
                    },
                    {
                      id: 'all_mistakes',
                      title: '全量错题温故',
                      desc: '包含已掌握错题以防遗忘反弹',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setScopeStrategy(
                          opt.id as 'unmastered' | 'all_mistakes' | 'with_foundation'
                        )
                      }
                      className={`p-3 text-left rounded-lg border transition-colors ${
                        scopeStrategy === opt.id
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        {opt.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    学科范围
                  </label>
                  <select
                    value={examSubjectScope}
                    onChange={(e) =>
                      setExamSubjectScope(e.target.value as SubjectId | 'all')
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="all">全科混合组卷</option>
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    试卷题量上限
                  </label>
                  <select
                    value={maxCount}
                    onChange={(e) => setMaxCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value={3}>3 题（快速微测）</option>
                    <option value={6}>6 题（标准专项卷）</option>
                    <option value={10}>10 题（综合拉练卷）</option>
                    <option value={20}>不限（最多 20 题）</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                预计生成 <strong className="tabular-nums text-slate-900">{previewPaperQuestions.length}</strong> 道试题（含拍照上传错题及多样化题型）。
              </div>
              <button
                type="button"
                disabled={previewPaperQuestions.length === 0}
                onClick={handleGenerateAndStartExam}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                生成试卷并开始作答
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                组卷试题预览（<span className="tabular-nums">{previewPaperQuestions.length}</span> 题）
              </div>
              {previewPaperQuestions.length === 0 ? (
                <div className="text-xs text-slate-500 py-4">
                  当前范围下暂无匹配错题，请切换“全科混合组卷”或“全量错题温故”。
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {previewPaperQuestions.map((qId, idx) => {
                    const q = resolveQuestionById(qId, mistakes, localQuestions);
                    if (!q) return null;
                    const isBaseMistake = mistakes.some((m) => m.questionId === qId);
                    return (
                      <li key={qId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="truncate text-slate-800">
                          <span className="font-mono text-slate-400 mr-2 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="font-medium" style={{ color: SUBJECT_MAP[q.subject].textHex }}>
                            {SUBJECT_MAP[q.subject].label}
                          </span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-slate-500">[{getQuestionTypeLabel(q.type)}]</span>{' '}
                          <span>{q.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {isBaseMistake ? '历史错题' : '前置基石拓展'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {examHistory.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  近期重练考卷记录
                </div>
                <ul className="divide-y divide-slate-100">
                  {examHistory.slice(0, 5).map((ex) => (
                    <li key={ex.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-medium text-slate-900">{ex.title}</div>
                        <div className="text-slate-500 mt-0.5 tabular-nums">
                          {ex.createdAt} · {ex.questionIds.length} 题 · 用时 {formatTimer(ex.durationSeconds)}
                        </div>
                      </div>
                      <span
                        className={`font-mono font-semibold text-sm tabular-nums ${
                          (ex.score ?? 0) >= 80 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {ex.score ?? 0}分
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 3: Interactive Re-test Exam Runner */}
      {subMode === 'runner' && activePaper && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500">
                {activePaper.strategyLabel} · 共{' '}
                <span className="tabular-nums">{activePaper.questionIds.length}</span> 题
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                {activePaper.title}
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-1.5 text-sm font-mono tabular-nums text-slate-700">
                <Clock className="w-4 h-4 text-slate-400" />
                {formatTimer(activePaper.submitted ? activePaper.durationSeconds : elapsedSeconds)}
              </div>

              {!activePaper.submitted ? (
                <button
                  type="button"
                  onClick={handleSubmitExam}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  <FileCheck2 className="w-4 h-4" />
                  交卷批改
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="text-base font-display font-bold tabular-nums text-emerald-700">
                    得分：{activePaper.score} / 100
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubMode('generator')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    再出一套卷
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-5">
            {activePaper.questionIds.map((qId, idx) => {
              const q = resolveQuestionById(qId, mistakes, localQuestions);
              if (!q) return null;
              const linkedMistake = mistakes.find((m) => m.questionId === qId);
              const chosen = activePaper.answers[qId];
              const evalRes = activePaper.submitted
                ? evaluateQuestionAnswer(q, chosen)
                : null;
              const isRight = evalRes?.isCorrect ?? false;

              return (
                <div
                  key={qId}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        第 {idx + 1} 题
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold" style={{ color: SUBJECT_MAP[q.subject].textHex }}>
                        {SUBJECT_MAP[q.subject].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.gradeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {getQuestionTypeLabel(q.type)}
                      </span>
                    </div>

                    {activePaper.submitted && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isRight ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isRight ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> 答对（掌握度上升）
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" /> 仍需巩固
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-900 leading-relaxed font-medium">
                    {q.stem}
                  </p>

                  {linkedMistake?.photoDataUrl &&
                    linkedMistake.photoDataUrl.startsWith('data:image/') && (
                      <img
                        src={linkedMistake.photoDataUrl}
                        alt="错题配图"
                        className="max-h-48 rounded-lg border border-slate-200 object-contain bg-slate-50"
                      />
                    )}

                  {q.type === 'choice' && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isChosen = chosen === optIdx;
                        const isCorrectOpt = optIdx === q.correctIndex;

                        let cls = 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700';
                        if (!activePaper.submitted && isChosen) {
                          cls = 'border-blue-600 bg-blue-50 text-slate-900';
                        } else if (activePaper.submitted && isCorrectOpt) {
                          cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                        } else if (activePaper.submitted && isChosen && !isCorrectOpt) {
                          cls = 'border-rose-500 bg-rose-50 text-rose-950';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={activePaper.submitted}
                            onClick={() => handleSetExamAnswer(qId, optIdx)}
                            className={`px-3.5 py-2.5 rounded-lg border text-left text-xs sm:text-sm flex items-start gap-2 transition-colors ${cls}`}
                          >
                            <span className="font-mono font-semibold shrink-0">
                              {OPTION_LABELS[optIdx]}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'multi_choice' && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const selectedArr = Array.isArray(chosen) ? chosen : [];
                        const isChosen = selectedArr.includes(optIdx);
                        const isCorrectOpt = (q.correctIndices ?? []).includes(optIdx);

                        let cls = 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700';
                        if (!activePaper.submitted && isChosen) {
                          cls = 'border-blue-600 bg-blue-50 text-slate-900';
                        } else if (activePaper.submitted && isCorrectOpt) {
                          cls = 'border-emerald-600 bg-emerald-50 text-emerald-950';
                        } else if (activePaper.submitted && isChosen && !isCorrectOpt) {
                          cls = 'border-rose-500 bg-rose-50 text-rose-950';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={activePaper.submitted}
                            onClick={() => handleToggleExamMultiChoice(qId, optIdx)}
                            className={`px-3.5 py-2.5 rounded-lg border text-left text-xs sm:text-sm flex items-start gap-2 transition-colors ${cls}`}
                          >
                            {isChosen ? (
                              <CheckSquare className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <span className="font-mono font-semibold shrink-0">
                              {OPTION_LABELS[optIdx]}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'judge' && (
                    <div className="grid grid-cols-2 gap-3 max-w-md">
                      {[
                        { val: true, label: '正确（✓）' },
                        { val: false, label: '错误（✗）' },
                      ].map((opt) => {
                        const isChosen = chosen === opt.val;
                        const isCorrectOpt = q.correctJudge === opt.val;
                        let cls = 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700';
                        if (!activePaper.submitted && isChosen) {
                          cls = 'border-blue-600 bg-blue-50 text-slate-900 font-semibold';
                        } else if (activePaper.submitted && isCorrectOpt) {
                          cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold';
                        } else if (activePaper.submitted && isChosen && !isCorrectOpt) {
                          cls = 'border-rose-500 bg-rose-50 text-rose-950 font-semibold';
                        }

                        return (
                          <button
                            key={String(opt.val)}
                            type="button"
                            disabled={activePaper.submitted}
                            onClick={() => handleSetExamAnswer(qId, opt.val)}
                            className={`px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors ${cls}`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'fill_blank' && (
                    <div className="flex items-center gap-2 max-w-sm">
                      <input
                        type="text"
                        disabled={activePaper.submitted}
                        value={typeof chosen === 'string' ? chosen : ''}
                        onChange={(e) => handleSetExamAnswer(qId, e.target.value)}
                        placeholder={q.blankPlaceholder || '请输入答案'}
                        className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      {q.blankUnit && (
                        <span className="text-xs font-mono text-slate-600">
                          {q.blankUnit}
                        </span>
                      )}
                    </div>
                  )}

                  {activePaper.submitted && (
                    <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed space-y-2">
                      <div>
                        <strong className="text-slate-900">参考答案：</strong>
                        <span className="text-emerald-700 font-semibold">
                          {getCorrectAnswerDisplay(q)}
                        </span>
                      </div>
                      <div>
                        <strong className="text-slate-900">解析：</strong>
                        {q.analysis}
                      </div>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAiTutor({
                              mistakeId: linkedMistake?.id,
                              title: q.title,
                              stageLabel: STAGE_MAP[q.stage].label,
                              subjectLabel: SUBJECT_MAP[q.subject].label,
                              stem: q.stem,
                              userAnswer: evalRes?.userAnswerDisplay,
                              correctAnswer: getCorrectAnswerDisplay(q),
                              errorType: linkedMistake?.errorType,
                              foundationTitle:
                                linkedMistake && NODE_MAP[linkedMistake.linkedFoundationNodeId]?.title,
                              photoDataUrl: linkedMistake?.photoDataUrl,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          <Bot className="w-3.5 h-3.5 text-blue-700" />
                          用网页版豆包讲这道题
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Photo Upload Modal */}
      <PhotoMistakeUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onSaved={(newMistake) => {
          onAddCustomMistake(newMistake);
          setSubMode('bank');
        }}
      />

      {/* Lightbox for viewing uploaded mistake photo */}
      {zoomedPhotoUrl && zoomedPhotoUrl.startsWith('data:image/') && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
          onClick={() => setZoomedPhotoUrl(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh] bg-white rounded-xl p-2">
            <button
              type="button"
              aria-label="关闭大图预览"
              onClick={() => setZoomedPhotoUrl(null)}
              className="absolute -top-3 -right-3 p-1.5 bg-slate-900 text-white rounded-full shadow"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={zoomedPhotoUrl}
              alt="错题照片大图"
              className="max-h-[80vh] w-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};
