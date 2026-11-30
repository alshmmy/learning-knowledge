import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_DAILY_PROGRESS,
  INITIAL_MISTAKES,
  KNOWLEDGE_NODES,
  QUESTION_MAP,
} from './data/k12Curriculum';
import {
  AiDiagnosisResult,
  AppTab,
  DailyProgress,
  ExamPaper,
  KnowledgeNode,
  MistakeRecord,
  Question,
  StudentAnswerValue,
} from './types/curriculum';
import {
  evaluateQuestionAnswer,
  resolveQuestionById,
} from './utils/questionEvaluator';
import {
  deleteLocalQuestion,
  loadLocalQuestions,
  saveLocalQuestions,
} from './utils/localQuestionDb';
import { TopBar } from './components/TopBar';
import { KnowledgeGraphView } from './components/KnowledgeGraphView';
import { PracticeLabView } from './components/PracticeLabView';
import { MistakeExamView } from './components/MistakeExamView';
import { ProgressReportView } from './components/ProgressReportView';
import { ArchitectureBlueprintView } from './components/ArchitectureBlueprintView';
import { AiTutorContext, AiTutorDrawer } from './components/AiTutorDrawer';
import { DoubaoQuestionModal } from './components/DoubaoQuestionModal';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEY = 'k12_knowledge_mistake_state_v2';

interface PersistedState {
  mistakes: MistakeRecord[];
  nodeMasteryMap: Record<string, number>;
  solvedHistory: Record<string, boolean>;
  examHistory: ExamPaper[];
  dailyProgress: DailyProgress[];
}

function getDefaultMasteryMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const n of KNOWLEDGE_NODES) {
    map[n.id] = n.baseMastery;
  }
  return map;
}

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    mistakes: INITIAL_MISTAKES,
    nodeMasteryMap: getDefaultMasteryMap(),
    solvedHistory: {
      q_pri_math_1: true,
      q_pri_sci_1: true,
      q_jun_eng_1: true,
      q_jun_his_1: true,
    },
    examHistory: [],
    dailyProgress: INITIAL_DAILY_PROGRESS,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : fallback.mistakes,
      nodeMasteryMap: {
        ...fallback.nodeMasteryMap,
        ...(parsed.nodeMasteryMap ?? {}),
      },
      solvedHistory: parsed.solvedHistory ?? fallback.solvedHistory,
      examHistory: Array.isArray(parsed.examHistory)
        ? parsed.examHistory
        : fallback.examHistory,
      dailyProgress: Array.isArray(parsed.dailyProgress)
        ? parsed.dailyProgress
        : fallback.dailyProgress,
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<AppTab>('graph');
  const [selectedGraphNodeId, setSelectedGraphNodeId] =
    useState<string>('sen_phy_force');
  const [practiceNodeFilter, setPracticeNodeFilter] = useState<string | null>(null);
  const [practiceQuestionId, setPracticeQuestionId] = useState<string | null>(null);
  const [autoStartExamGenerator, setAutoStartExamGenerator] =
    useState<boolean>(false);

  const [aiTutorOpen, setAiTutorOpen] = useState(false);
  const [aiTutorContext, setAiTutorContext] = useState<AiTutorContext | null>(null);

  const [localQuestions, setLocalQuestions] = useState<Question[]>([]);
  const [questionGenNode, setQuestionGenNode] = useState<KnowledgeNode | null>(null);

  // Load device-local IndexedDB question bank on startup
  useEffect(() => {
    loadLocalQuestions()
      .then((qs) => {
        if (qs.length > 0) setLocalQuestions(qs);
      })
      .catch(() => {});
  }, []);

  // Sync custom uploaded mistakes from backend database (/api/mistakes)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      return;
    }
    fetch('/api/mistakes')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.mistakes)) return;
        const serverMistakes = data.mistakes as MistakeRecord[];
        if (serverMistakes.length === 0) return;

        setState((prev) => {
          const existingIds = new Set(prev.mistakes.map((m) => m.id));
          const merged = [
            ...serverMistakes.filter((sm) => !existingIds.has(sm.id)),
            ...prev.mistakes.map((localM) => {
              const matched = serverMistakes.find((sm) => sm.id === localM.id);
              return matched ? matched : localM;
            }),
          ];
          return { ...prev, mistakes: merged };
        });
      })
      .catch(() => {
        // Offline or backend unavailable: local state stays intact
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const unmasteredCount = useMemo(
    () => state.mistakes.filter((m) => m.status !== 'mastered').length,
    [state.mistakes]
  );

  const totalPracticed = useMemo(
    () =>
      state.dailyProgress.reduce((sum, day) => sum + day.practicedCount, 0),
    [state.dailyProgress]
  );

  const handleRecordAttempt = useCallback(
    ({
      question,
      answer,
    }: {
      question: Question;
      answer: StudentAnswerValue;
    }): MistakeRecord | null => {
      const evalResult = evaluateQuestionAnswer(question, answer);
      let returnedMistake: MistakeRecord | null = null;
      const nowLabel = new Date().toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      setState((prev) => {
        const nextSolved = {
          ...prev.solvedHistory,
          [question.id]: evalResult.isCorrect,
        };
        const nextMastery = { ...prev.nodeMasteryMap };
        const curM = nextMastery[question.knowledgeNodeId] ?? 70;

        let nextMistakes = [...prev.mistakes];
        let clearedDelta = 0;

        if (evalResult.isCorrect) {
          nextMastery[question.knowledgeNodeId] = Math.min(98, curM + 4);
          const idx = nextMistakes.findIndex((m) => m.questionId === question.id);
          if (idx >= 0) {
            const existing = nextMistakes[idx];
            const nextStreak = existing.consecutiveCorrect + 1;
            const nextStatus =
              nextStreak >= 2 ? 'mastered' : 'reviewing';
            if (existing.status !== 'mastered' && nextStatus === 'mastered') {
              clearedDelta = 1;
            }
            nextMistakes[idx] = {
              ...existing,
              retryCount: existing.retryCount + 1,
              consecutiveCorrect: nextStreak,
              status: nextStatus,
            };
          }
        } else {
          const diag = evalResult.diagnostic;
          const rootNodeId = diag.rootCauseNodeId ?? question.knowledgeNodeId;
          nextMastery[question.knowledgeNodeId] = Math.max(35, curM - 5);
          if (rootNodeId !== question.knowledgeNodeId) {
            const rootCur = nextMastery[rootNodeId] ?? 70;
            nextMastery[rootNodeId] = Math.max(35, rootCur - 3);
          }

          const existingIdx = nextMistakes.findIndex(
            (m) => m.questionId === question.id
          );
          const isExternalQuestion = !QUESTION_MAP[question.id];
          const newRecord: MistakeRecord = {
            id: existingIdx >= 0 ? nextMistakes[existingIdx].id : `m_${Date.now()}`,
            questionId: question.id,
            selectedOptionIndex: typeof answer === 'number' ? answer : undefined,
            userAnswerDisplay: evalResult.userAnswerDisplay,
            timestamp: `2026-${nowLabel.replace('/', '-')}`,
            errorType: diag.problemType,
            problemPoint: diag.rootCauseReason,
            errorPoint: diag.errorPoint,
            linkedFoundationNodeId: rootNodeId,
            rootCauseReason: diag.rootCauseReason,
            personalNote:
              existingIdx >= 0 ? nextMistakes[existingIdx].personalNote : '',
            retryCount:
              existingIdx >= 0 ? nextMistakes[existingIdx].retryCount + 1 : 1,
            consecutiveCorrect: 0,
            status: 'unmastered',
            customQuestion:
              existingIdx >= 0 && nextMistakes[existingIdx].customQuestion
                ? nextMistakes[existingIdx].customQuestion
                : isExternalQuestion
                ? {
                    id: question.id,
                    type: question.type,
                    stage: question.stage,
                    gradeLabel: question.gradeLabel,
                    subject: question.subject,
                    knowledgeNodeId: question.knowledgeNodeId,
                    title: question.title,
                    stem: question.stem,
                    options: question.options,
                    correctIndex: question.correctIndex,
                    correctIndices: question.correctIndices,
                    correctJudge: question.correctJudge,
                    correctAnswers: question.correctAnswers,
                    analysis: question.analysis,
                  }
                : undefined,
          };

          returnedMistake = newRecord;
          if (existingIdx >= 0) {
            nextMistakes[existingIdx] = newRecord;
          } else {
            nextMistakes = [newRecord, ...nextMistakes];
          }
        }

        const nextDaily = [...prev.dailyProgress];
        const lastIdx = nextDaily.length - 1;
        if (lastIdx >= 0) {
          nextDaily[lastIdx] = {
            ...nextDaily[lastIdx],
            practicedCount: nextDaily[lastIdx].practicedCount + 1,
            correctCount:
              nextDaily[lastIdx].correctCount + (evalResult.isCorrect ? 1 : 0),
            mistakesCleared: nextDaily[lastIdx].mistakesCleared + clearedDelta,
          };
        }

        return {
          ...prev,
          solvedHistory: nextSolved,
          nodeMasteryMap: nextMastery,
          mistakes: nextMistakes,
          dailyProgress: nextDaily,
        };
      });

      return returnedMistake;
    },
    []
  );

  const handleAddCustomMistake = useCallback((mistake: MistakeRecord) => {
    setState((prev) => {
      const nextMastery = { ...prev.nodeMasteryMap };
      const curM = nextMastery[mistake.linkedFoundationNodeId] ?? 70;
      nextMastery[mistake.linkedFoundationNodeId] = Math.max(35, curM - 4);
      return {
        ...prev,
        nodeMasteryMap: nextMastery,
        mistakes: [mistake, ...prev.mistakes.filter((m) => m.id !== mistake.id)],
      };
    });
  }, []);

  const handleDeleteMistake = useCallback((mistakeId: string) => {
    fetch(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
      method: 'DELETE',
    }).catch(() => {});
    setState((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
    }));
  }, []);

  const handleSaveAiDiagnosis = useCallback(
    (mistakeId: string, diagnosis: AiDiagnosisResult) => {
      setState((prev) => ({
        ...prev,
        mistakes: prev.mistakes.map((m) =>
          m.id === mistakeId ? { ...m, aiDiagnosis: diagnosis } : m
        ),
      }));
    },
    []
  );

  const handleUpdateMistakeNote = useCallback(
    (mistakeId: string, note: string) => {
      setState((prev) => {
        const target = prev.mistakes.find((m) => m.id === mistakeId);
        if (target?.isCustomUpload) {
          fetch(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ personalNote: note }),
          }).catch(() => {});
        }
        return {
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === mistakeId ? { ...m, personalNote: note } : m
          ),
        };
      });
    },
    []
  );

  const handleSaveDoubaoReply = useCallback(
    (mistakeId: string, replyText: string) => {
      const formatted = `【豆包解析】${replyText.trim()}`;
      setState((prev) => {
        const target = prev.mistakes.find((m) => m.id === mistakeId);
        if (!target) return prev;
        const mergedNote = target.personalNote
          ? `${target.personalNote}\n${formatted}`
          : formatted;

        if (target.isCustomUpload) {
          fetch(`/api/mistakes/${encodeURIComponent(mistakeId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ personalNote: mergedNote }),
          }).catch(() => {});
        }

        return {
          ...prev,
          mistakes: prev.mistakes.map((m) =>
            m.id === mistakeId ? { ...m, personalNote: mergedNote } : m
          ),
        };
      });
    },
    []
  );

  const handleCompleteExam = useCallback((paper: ExamPaper) => {
    setState((prev) => {
      const nextMastery = { ...prev.nodeMasteryMap };
      const nextMistakes = [...prev.mistakes];
      const nextSolved = { ...prev.solvedHistory };
      let correctTotal = 0;
      let clearedDelta = 0;

      for (const qId of paper.questionIds) {
        const q = resolveQuestionById(qId, prev.mistakes, localQuestions);
        if (!q) continue;
        const chosen = paper.answers[qId];
        const evalRes = evaluateQuestionAnswer(q, chosen);
        const isRight = evalRes.isCorrect;
        if (isRight) correctTotal += 1;
        nextSolved[qId] = isRight;

        const curM = nextMastery[q.knowledgeNodeId] ?? 70;
        nextMastery[q.knowledgeNodeId] = isRight
          ? Math.min(98, curM + 5)
          : Math.max(35, curM - 4);

        const mIdx = nextMistakes.findIndex((m) => m.questionId === qId);
        if (mIdx >= 0) {
          const ex = nextMistakes[mIdx];
          let updatedMistake: MistakeRecord;
          if (isRight) {
            const streak = ex.consecutiveCorrect + 1;
            const status = streak >= 2 ? 'mastered' : 'reviewing';
            if (ex.status !== 'mastered' && status === 'mastered') {
              clearedDelta += 1;
            }
            updatedMistake = {
              ...ex,
              retryCount: ex.retryCount + 1,
              consecutiveCorrect: streak,
              status,
            };
          } else {
            updatedMistake = {
              ...ex,
              userAnswerDisplay: evalRes.userAnswerDisplay,
              errorType: evalRes.diagnostic.problemType,
              errorPoint: evalRes.diagnostic.errorPoint,
              retryCount: ex.retryCount + 1,
              consecutiveCorrect: 0,
              status: 'unmastered',
            };
          }
          nextMistakes[mIdx] = updatedMistake;

          if (ex.isCustomUpload) {
            fetch(`/api/mistakes/${encodeURIComponent(ex.id)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                retryCount: updatedMistake.retryCount,
                consecutiveCorrect: updatedMistake.consecutiveCorrect,
                status: updatedMistake.status,
              }),
            }).catch(() => {});
          }
        }
      }

      const nextDaily = [...prev.dailyProgress];
      const lastIdx = nextDaily.length - 1;
      if (lastIdx >= 0) {
        nextDaily[lastIdx] = {
          ...nextDaily[lastIdx],
          practicedCount: nextDaily[lastIdx].practicedCount + paper.questionIds.length,
          correctCount: nextDaily[lastIdx].correctCount + correctTotal,
          mistakesCleared: nextDaily[lastIdx].mistakesCleared + clearedDelta,
        };
      }

      return {
        ...prev,
        nodeMasteryMap: nextMastery,
        mistakes: nextMistakes,
        solvedHistory: nextSolved,
        examHistory: [paper, ...prev.examHistory],
        dailyProgress: nextDaily,
      };
    });
  }, [localQuestions]);

  const handleSaveQuestionsToLocalDb = useCallback(async (questions: Question[]) => {
    const merged = await saveLocalQuestions(questions);
    setLocalQuestions(merged);
  }, []);

  const handleDeleteLocalQuestion = useCallback(async (questionId: string) => {
    const remaining = await deleteLocalQuestion(questionId);
    setLocalQuestions(remaining);
  }, []);

  const handlePracticeNode = (node: KnowledgeNode, firstQuestionId?: string) => {
    setPracticeNodeFilter(node.id);
    setPracticeQuestionId(firstQuestionId ?? null);
    setActiveTab('practice');
  };

  const handlePracticeSpecificQuestion = (questionId: string) => {
    setPracticeNodeFilter(null);
    setPracticeQuestionId(questionId);
    setActiveTab('practice');
  };

  const handleInspectGraphNode = (nodeId: string) => {
    setSelectedGraphNodeId(nodeId);
    setActiveTab('graph');
  };

  const handleQuickStartExam = () => {
    setAutoStartExamGenerator(true);
    setActiveTab('mistakes');
  };

  const handleOpenAiTutor = (ctx: AiTutorContext) => {
    setAiTutorContext(ctx);
    setAiTutorOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unmasteredCount={unmasteredCount}
        onQuickStartExam={handleQuickStartExam}
      />

      <main className="flex-1 pb-12">
        {activeTab === 'graph' && (
          <KnowledgeGraphView
            selectedNodeId={selectedGraphNodeId}
            onSelectNode={setSelectedGraphNodeId}
            nodeMasteryMap={state.nodeMasteryMap}
            mistakes={state.mistakes}
            localQuestions={localQuestions}
            onPracticeNode={(node) => handlePracticeNode(node)}
            onOpenQuestionGenerator={(node) => setQuestionGenNode(node)}
          />
        )}

        {activeTab === 'practice' && (
          <PracticeLabView
            initialNodeFilter={practiceNodeFilter}
            initialQuestionId={practiceQuestionId}
            onClearExternalFilter={() => {
              setPracticeNodeFilter(null);
              setPracticeQuestionId(null);
            }}
            mistakes={state.mistakes}
            localQuestions={localQuestions}
            solvedHistory={state.solvedHistory}
            onRecordAttempt={handleRecordAttempt}
            onSaveAiDiagnosis={handleSaveAiDiagnosis}
            onInspectGraphNode={handleInspectGraphNode}
            onOpenAiTutor={handleOpenAiTutor}
            onOpenQuestionGenerator={(node) => setQuestionGenNode(node)}
            onDeleteLocalQuestion={handleDeleteLocalQuestion}
            onGoToMistakes={() => setActiveTab('mistakes')}
          />
        )}

        {activeTab === 'mistakes' && (
          <MistakeExamView
            mistakes={state.mistakes}
            localQuestions={localQuestions}
            examHistory={state.examHistory}
            autoStartMode={autoStartExamGenerator}
            onConsumeAutoStart={() => setAutoStartExamGenerator(false)}
            onAddCustomMistake={handleAddCustomMistake}
            onDeleteMistake={handleDeleteMistake}
            onUpdateMistakeNote={handleUpdateMistakeNote}
            onPracticeQuestion={handlePracticeSpecificQuestion}
            onInspectGraphNode={handleInspectGraphNode}
            onCompleteExam={handleCompleteExam}
            onOpenAiTutor={handleOpenAiTutor}
          />
        )}

        {activeTab === 'report' && (
          <ProgressReportView
            nodeMasteryMap={state.nodeMasteryMap}
            mistakes={state.mistakes}
            dailyProgress={state.dailyProgress}
            totalPracticed={totalPracticed}
            onInspectNode={handleInspectGraphNode}
            onStartTargetedExam={handleQuickStartExam}
          />
        )}

        {activeTab === 'architecture' && <ArchitectureBlueprintView />}
      </main>

      <AiTutorDrawer
        isOpen={aiTutorOpen}
        onClose={() => setAiTutorOpen(false)}
        context={aiTutorContext}
        onSaveDoubaoReply={handleSaveDoubaoReply}
      />

      <DoubaoQuestionModal
        isOpen={Boolean(questionGenNode)}
        node={questionGenNode}
        existingLocalCount={
          questionGenNode
            ? localQuestions.filter((q) => q.knowledgeNodeId === questionGenNode.id).length
            : 0
        }
        onClose={() => setQuestionGenNode(null)}
        onSaveQuestionsToLocalDb={handleSaveQuestionsToLocalDb}
        onStartPracticeNode={handlePracticeNode}
      />

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500 no-print">
        全科知识图谱与错题自适应系统 · 支持离线刷题与手机桌面安装
      </footer>
      <OfflineIndicator />
    </div>
  );
}
