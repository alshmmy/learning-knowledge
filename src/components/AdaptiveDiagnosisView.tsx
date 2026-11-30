import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  FileJson,
  GitBranch,
  Image as ImageIcon,
  Play,
  Printer,
  RotateCcw,
  Search,
  Target,
  X,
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
  computeRemediationPath,
  getDependencyEdgeMeta,
  getNodeEditionGradeLabel,
  getNodeTaxonomyMeta,
} from '../data/taxonomyMetadata';
import {
  KnowledgeNode,
  Question,
  StageId,
  StudentAnswerValue,
  SubjectId,
  TextbookEdition,
} from '../types/curriculum';
import {
  evaluateQuestionAnswer,
  getQuestionTypeLabel,
  isAnswerProvided,
} from '../utils/questionEvaluator';

const SESSION_STORAGE_KEY = 'k12_adaptive_diag_session_v1';
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export type DiagNodeStatus = 'mastered' | 'unstable' | 'root_cause';

interface DiagTraceStep {
  nodeId: string;
  questionId: string;
  isCorrect: boolean;
  userAnswerDisplay: string;
  correctAnswerDisplay: string;
  triggeredNextNodeIds: string[];
  note: string;
}

interface DiagnosisSession {
  id: string;
  mode: 'node' | 'stage';
  title: string;
  targetNodeId: string;
  subjectFilter: SubjectId | 'all';
  stageFilter: StageId | 'all';
  questionsPerNode: 1 | 3 | 5;
  queue: string[];
  testedCounts: Record<string, number>;
  wrongCounts: Record<string, number>;
  nodeStatusMap: Record<string, DiagNodeStatus>;
  usedQuestionIds: string[];
  trace: DiagTraceStep[];
  currentNodeId: string | null;
  currentQuestionId: string | null;
  finished: boolean;
  startedAt: string;
}

interface AdaptiveDiagnosisViewProps {
  initialTargetNodeId: string | null;
  initialStageScope: { subject: SubjectId | 'all'; stage: StageId } | null;
  localQuestions: Question[];
  textbookEdition: TextbookEdition;
  onChangeTextbookEdition: (ed: TextbookEdition) => void;
  onRecordDiagnosisAnswer: (
    question: Question,
    answer: StudentAnswerValue
  ) => void;
  onOpenGraphAtNode: (nodeId: string) => void;
  onPracticeNode: (node: KnowledgeNode) => void;
  onClearInitialScope: () => void;
}

const STAGE_HEX: Record<StageId, { stroke: string; bg: string; label: string }> = {
  primary: { stroke: '#0D9488', bg: '#F0FDFA', label: '小学' },
  junior: { stroke: '#2563EB', bg: '#EFF6FF', label: '初中' },
  senior: { stroke: '#C026D3', bg: '#FDF4FF', label: '高中' },
};

function pickQuestionForNode(
  nodeId: string,
  usedIds: Set<string>,
  allQuestions: Question[],
  stepIndex: number = 0,
  textbookEdition: TextbookEdition = 'shanghai'
): Question | null {
  const rawPool = allQuestions.filter((q) => q.knowledgeNodeId === nodeId);
  if (rawPool.length === 0) return null;
  const editionPool = rawPool.filter(
    (q) => q.edition === textbookEdition || q.edition === 'general' || !q.edition
  );
  const pool = editionPool.length > 0 ? editionPool : rawPool;
  const unused = pool.filter((q) => !usedIds.has(q.id));
  const candidates = unused.length > 0 ? unused : pool;

  const targetTier: '基础' | '进阶' | '压轴' =
    stepIndex === 0 ? '基础' : stepIndex === 1 ? '进阶' : '压轴';
  const exactEditionTier = candidates.filter(
    (q) => q.difficulty === targetTier && q.edition === textbookEdition
  );
  const tierMatches =
    exactEditionTier.length > 0
      ? exactEditionTier
      : candidates.filter((q) => q.difficulty === targetTier);
  const pickPool = tierMatches.length > 0 ? tierMatches : candidates;

  const randIdx = Math.floor(Math.random() * pickPool.length);
  return pickPool[randIdx] ?? pickPool[0] ?? null;
}

function loadSavedSession(): DiagnosisSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DiagnosisSession;
    if (!parsed || !parsed.id || !parsed.targetNodeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const AdaptiveDiagnosisView: React.FC<AdaptiveDiagnosisViewProps> = ({
  initialTargetNodeId,
  initialStageScope,
  localQuestions,
  textbookEdition,
  onChangeTextbookEdition,
  onRecordDiagnosisAnswer,
  onOpenGraphAtNode,
  onPracticeNode,
  onClearInitialScope,
}) => {
  const allQuestions = useMemo(
    () => [...localQuestions, ...QUESTIONS],
    [localQuestions]
  );

  const [savedSession, setSavedSession] = useState<DiagnosisSession | null>(
    () => loadSavedSession()
  );
  const [activeSession, setActiveSession] = useState<DiagnosisSession | null>(
    null
  );

  // Setup controls
  const [setupMode, setSetupMode] = useState<'node' | 'stage'>('node');
  const [setupSubject, setSetupSubject] = useState<SubjectId | 'all'>('math');
  const [setupStage, setSetupStage] = useState<StageId | 'all'>('all');
  const [setupSearch, setSetupSearch] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    initialTargetNodeId ?? 'sen_math_deriv'
  );
  const [questionsPerNode, setQuestionsPerNode] = useState<1 | 3 | 5>(3);

  // Active question answering state
  const [answer, setAnswer] = useState<StudentAnswerValue | undefined>(
    undefined
  );
  const [lastStepFeedback, setLastStepFeedback] = useState<{
    step: DiagTraceStep;
    nextNodeTitle: string | null;
  } | null>(null);

  // Share image modal
  const [shareImageUrl, setShareImageUrl] = useState<string | null>(null);

  // Sync external launch props
  useEffect(() => {
    if (initialTargetNodeId && NODE_MAP[initialTargetNodeId]) {
      setSetupMode('node');
      setSelectedTargetId(initialTargetNodeId);
      const n = NODE_MAP[initialTargetNodeId];
      setSetupSubject(n.subject);
      startNodeDiagnosis(initialTargetNodeId, questionsPerNode);
      onClearInitialScope();
    } else if (initialStageScope) {
      setSetupMode('stage');
      setSetupSubject(initialStageScope.subject);
      setSetupStage(initialStageScope.stage);
      startStageDiagnosis(
        initialStageScope.subject,
        initialStageScope.stage,
        questionsPerNode
      );
      onClearInitialScope();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTargetNodeId, initialStageScope]);

  // Persist active session
  useEffect(() => {
    if (!activeSession) return;
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(activeSession));
      setSavedSession(activeSession);
    } catch {
      // ignore storage quota errors
    }
  }, [activeSession]);

  const filteredSetupNodes = useMemo(() => {
    const q = setupSearch.trim().toLowerCase();
    return KNOWLEDGE_NODES.filter((n) => {
      if (setupSubject !== 'all' && n.subject !== setupSubject) return false;
      if (setupStage !== 'all' && n.stage !== setupStage) return false;
      if (q) {
        return (
          n.title.toLowerCase().includes(q) ||
          n.gradeLabel.toLowerCase().includes(q) ||
          SUBJECT_MAP[n.subject].label.includes(q)
        );
      }
      return true;
    });
  }, [setupSearch, setupStage, setupSubject]);

  const startNodeDiagnosis = (
    targetId: string,
    perNode: 1 | 3 | 5 = questionsPerNode
  ) => {
    const target = NODE_MAP[targetId] ?? KNOWLEDGE_NODES[0];
    const firstQ = pickQuestionForNode(target.id, new Set(), allQuestions, 0, textbookEdition);
    const session: DiagnosisSession = {
      id: `diag_${Date.now()}`,
      mode: 'node',
      title: `单点先修溯源：${target.title}`,
      targetNodeId: target.id,
      subjectFilter: target.subject,
      stageFilter: target.stage,
      questionsPerNode: perNode,
      queue: [],
      testedCounts: {},
      wrongCounts: {},
      nodeStatusMap: {},
      usedQuestionIds: firstQ ? [firstQ.id] : [],
      trace: [],
      currentNodeId: target.id,
      currentQuestionId: firstQ?.id ?? null,
      finished: !firstQ,
      startedAt: new Date().toISOString(),
    };
    setAnswer(undefined);
    setLastStepFeedback(null);
    setActiveSession(session);
  };

  const startStageDiagnosis = (
    subject: SubjectId | 'all',
    stage: StageId | 'all',
    perNode: 1 | 3 | 5 = questionsPerNode
  ) => {
    const candidates = KNOWLEDGE_NODES.filter((n) => {
      if (subject !== 'all' && n.subject !== subject) return false;
      if (stage !== 'all' && n.stage !== stage) return false;
      return true;
    });
    const targets = candidates.slice(0, 6);
    if (targets.length === 0) return;

    const firstNode = targets[0];
    const restQueue = targets.slice(1).map((n) => n.id);
    const firstQ = pickQuestionForNode(firstNode.id, new Set(), allQuestions, 0, textbookEdition);
    const subjectLabel =
      subject === 'all' ? '全学科' : SUBJECT_MAP[subject].label;
    const stageLabel = stage === 'all' ? '全学段' : STAGE_MAP[stage].label;

    const session: DiagnosisSession = {
      id: `diag_${Date.now()}`,
      mode: 'stage',
      title: `整段筛查：${subjectLabel} · ${stageLabel}`,
      targetNodeId: firstNode.id,
      subjectFilter: subject,
      stageFilter: stage,
      questionsPerNode: perNode,
      queue: restQueue,
      testedCounts: {},
      wrongCounts: {},
      nodeStatusMap: {},
      usedQuestionIds: firstQ ? [firstQ.id] : [],
      trace: [],
      currentNodeId: firstNode.id,
      currentQuestionId: firstQ?.id ?? null,
      finished: !firstQ,
      startedAt: new Date().toISOString(),
    };
    setAnswer(undefined);
    setLastStepFeedback(null);
    setActiveSession(session);
  };

  const currentQuestion = useMemo(() => {
    if (!activeSession?.currentQuestionId) return null;
    return (
      allQuestions.find((q) => q.id === activeSession.currentQuestionId) ?? null
    );
  }, [activeSession?.currentQuestionId, allQuestions]);

  const currentNode = useMemo(() => {
    if (!activeSession?.currentNodeId) return null;
    return NODE_MAP[activeSession.currentNodeId] ?? null;
  }, [activeSession?.currentNodeId]);

  const processSubmission = (skipAsWrong: boolean) => {
    if (!activeSession || !currentQuestion || !currentNode) return;

    const evalRes = skipAsWrong
      ? {
          isCorrect: false,
          userAnswerDisplay: '标记不会 / 跳过',
          correctAnswerDisplay:
            evaluateQuestionAnswer(currentQuestion, undefined)
              .correctAnswerDisplay,
          diagnostic: currentQuestion.defaultDiagnostic,
        }
      : evaluateQuestionAnswer(currentQuestion, answer);

    // Sync mistake or solved practice to global App state
    if (!skipAsWrong && answer !== undefined) {
      onRecordDiagnosisAnswer(currentQuestion, answer);
    } else if (skipAsWrong) {
      // Record skipped wrong question into mistake book with sentinel wrong input
      onRecordDiagnosisAnswer(
        currentQuestion,
        currentQuestion.type === 'choice'
          ? ((currentQuestion.correctIndex ?? 0) + 1) %
              (currentQuestion.options?.length ?? 2)
          : currentQuestion.type === 'judge'
          ? !currentQuestion.correctJudge
          : '不会跳过'
      );
    }

    const nextTestedCounts = {
      ...activeSession.testedCounts,
      [currentNode.id]: (activeSession.testedCounts[currentNode.id] ?? 0) + 1,
    };
    const nextWrongCounts = {
      ...activeSession.wrongCounts,
      [currentNode.id]:
        (activeSession.wrongCounts[currentNode.id] ?? 0) +
        (evalRes.isCorrect ? 0 : 1),
    };
    const nextStatusMap: Record<string, DiagNodeStatus> = {
      ...activeSession.nodeStatusMap,
    };
    const nextQueue = [...activeSession.queue];
    const usedSet = new Set(activeSession.usedQuestionIds);

    const triggeredPreIds: string[] = [];
    let note = '';

    if (evalRes.isCorrect) {
      const hasMoreForNode =
        nextTestedCounts[currentNode.id] < activeSession.questionsPerNode &&
        nextWrongCounts[currentNode.id] === 0;
      if (hasMoreForNode) {
        const nextStepIdx = nextTestedCounts[currentNode.id] ?? 1;
        const anotherQ = pickQuestionForNode(
          currentNode.id,
          usedSet,
          allQuestions,
          nextStepIdx,
          textbookEdition
        );
        if (anotherQ && anotherQ.id !== currentQuestion.id) {
          usedSet.add(anotherQ.id);
          const step: DiagTraceStep = {
            nodeId: currentNode.id,
            questionId: currentQuestion.id,
            isCorrect: true,
            userAnswerDisplay: evalRes.userAnswerDisplay,
            correctAnswerDisplay: evalRes.correctAnswerDisplay,
            triggeredNextNodeIds: [],
            note: `第 ${nextStepIdx} 题答对，进入第 ${nextStepIdx + 1}/${activeSession.questionsPerNode} 题梯度强化（难度：${anotherQ.difficulty}）。`,
          };
          setLastStepFeedback({ step, nextNodeTitle: currentNode.title });
          setAnswer(undefined);
          setActiveSession({
            ...activeSession,
            testedCounts: nextTestedCounts,
            wrongCounts: nextWrongCounts,
            usedQuestionIds: Array.from(usedSet),
            trace: [...activeSession.trace, step],
            currentQuestionId: anotherQ.id,
          });
          return;
        }
      }

      nextStatusMap[currentNode.id] =
        nextWrongCounts[currentNode.id] > 0 ? 'unstable' : 'mastered';
      note =
        nextWrongCounts[currentNode.id] > 0
          ? '曾有失误，标记为待巩固。'
          : '作答正确，确认已掌握该节点。';
    } else {
      // Wrong answer -> trace prerequisites (hard prerequisites first)
      const sortedPres = [...currentNode.prerequisites].sort((a, b) => {
        const edgeA = getDependencyEdgeMeta(a, currentNode.id);
        const edgeB = getDependencyEdgeMeta(b, currentNode.id);
        if (edgeA.strength === edgeB.strength) return 0;
        return edgeA.strength === 'hard' ? -1 : 1;
      });

      const untestedPres = sortedPres.filter(
        (preId) =>
          NODE_MAP[preId] &&
          nextStatusMap[preId] === undefined &&
          !nextQueue.includes(preId)
      );

      if (untestedPres.length > 0) {
        // Mark current node unstable/blocked and backtrack onto prerequisites first!
        nextStatusMap[currentNode.id] = 'unstable';
        // Prepend to stack/queue so depth-first prerequisite tracing happens immediately
        nextQueue.unshift(...untestedPres);
        triggeredPreIds.push(...untestedPres);
        const firstPre = NODE_MAP[untestedPres[0]];
        note = `作答失误，沿先修边回溯至前置基础：「${firstPre?.title ?? ''}」`;
      } else {
        // No further untested prerequisites -> confirmed root cause!
        nextStatusMap[currentNode.id] = 'root_cause';
        note = '前置已检测完毕或已是最底层节点，确认为根因薄弱点！';
      }
    }

    // Pop next node from queue
    let nextNodeId: string | null = null;
    let nextQuestion: Question | null = null;
    while (nextQueue.length > 0) {
      const candidateId = nextQueue.shift()!;
      if (nextStatusMap[candidateId] !== undefined) continue;
      const q = pickQuestionForNode(candidateId, usedSet, allQuestions, 0, textbookEdition);
      if (q) {
        nextNodeId = candidateId;
        nextQuestion = q;
        usedSet.add(q.id);
        break;
      }
    }

    const step: DiagTraceStep = {
      nodeId: currentNode.id,
      questionId: currentQuestion.id,
      isCorrect: evalRes.isCorrect,
      userAnswerDisplay: evalRes.userAnswerDisplay,
      correctAnswerDisplay: evalRes.correctAnswerDisplay,
      triggeredNextNodeIds: triggeredPreIds,
      note,
    };

    const nextNodeTitle = nextNodeId ? NODE_MAP[nextNodeId]?.title ?? null : null;
    setLastStepFeedback({ step, nextNodeTitle });
    setAnswer(undefined);

    setActiveSession({
      ...activeSession,
      queue: nextQueue,
      testedCounts: nextTestedCounts,
      wrongCounts: nextWrongCounts,
      nodeStatusMap: nextStatusMap,
      usedQuestionIds: Array.from(usedSet),
      trace: [...activeSession.trace, step],
      currentNodeId: nextNodeId,
      currentQuestionId: nextQuestion?.id ?? null,
      finished: !nextNodeId,
    });
  };

  // Compute results summary when finished
  const diagnosisSummary = useMemo(() => {
    if (!activeSession?.finished) return null;

    const rootCauses: KnowledgeNode[] = [];
    const unstable: KnowledgeNode[] = [];
    const mastered: KnowledgeNode[] = [];

    for (const [nodeId, status] of Object.entries(activeSession.nodeStatusMap)) {
      const node = NODE_MAP[nodeId];
      if (!node) continue;
      if (status === 'root_cause') rootCauses.push(node);
      else if (status === 'unstable') unstable.push(node);
      else mastered.push(node);
    }

    // If everything was unstable due to an already-mastered prerequisite, promote deepest unstable without rootCause child
    if (rootCauses.length === 0 && unstable.length > 0) {
      const deepestUnstable = unstable[unstable.length - 1];
      rootCauses.push(deepestUnstable);
    }

    const remediationPath = computeRemediationPath(
      rootCauses.map((r) => r.id),
      activeSession.targetNodeId
    );

    // Build path DAG coordinates for tested nodes
    const testedIds = Object.keys(activeSession.nodeStatusMap);
    const orderedNodes = testedIds
      .map((id) => NODE_MAP[id])
      .filter((n): n is KnowledgeNode => Boolean(n));

    const stageCol: Record<StageId, number> = {
      primary: 0,
      junior: 1,
      senior: 2,
    };
    const grouped: Record<number, KnowledgeNode[]> = { 0: [], 1: [], 2: [] };
    for (const n of orderedNodes) {
      grouped[stageCol[n.stage]].push(n);
    }
    const activeCols = [0, 1, 2].filter((c) => grouped[c].length > 0);
    const maxRows = Math.max(1, ...activeCols.map((c) => grouped[c].length));
    const width = Math.max(680, activeCols.length * 250 + 120);
    const height = Math.max(260, maxRows * 96 + 80);

    const posNodes: { node: KnowledgeNode; x: number; y: number }[] = [];
    activeCols.forEach((col, cIdx) => {
      const list = grouped[col];
      const totalH = (list.length - 1) * 92;
      const startY = (height - totalH) / 2;
      const x =
        activeCols.length === 1
          ? width / 2
          : 140 + (cIdx * (width - 280)) / (activeCols.length - 1);
      list.forEach((node, rIdx) => {
        posNodes.push({ node, x, y: startY + rIdx * 92 });
      });
    });

    const testedSet = new Set(testedIds);
    const edges = [];
    for (const id of testedIds) {
      const n = NODE_MAP[id];
      if (!n) continue;
      for (const preId of n.prerequisites) {
        if (testedSet.has(preId)) {
          edges.push(getDependencyEdgeMeta(preId, n.id));
        }
      }
    }

    return {
      rootCauses,
      unstable,
      mastered,
      remediationPath,
      dag: { posNodes, edges, width, height },
    };
  }, [activeSession]);

  const handleExportJson = () => {
    if (!activeSession || !diagnosisSummary) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      title: activeSession.title,
      targetNodeId: activeSession.targetNodeId,
      summary: {
        rootCauses: diagnosisSummary.rootCauses.map((n) => ({
          id: n.id,
          title: n.title,
          gradeLabel: n.gradeLabel,
        })),
        unstable: diagnosisSummary.unstable.map((n) => ({
          id: n.id,
          title: n.title,
        })),
        mastered: diagnosisSummary.mastered.map((n) => ({
          id: n.id,
          title: n.title,
        })),
        remediationOrder: diagnosisSummary.remediationPath.map((n) => ({
          id: n.id,
          title: n.title,
        })),
      },
      trace: activeSession.trace,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diagnosis-report-${activeSession.targetNodeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateShareImage = () => {
    if (!activeSession || !diagnosisSummary) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#F7F8FA';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top teal header bar
    ctx.fillStyle = '#0F766E';
    ctx.fillRect(0, 0, canvas.width, 210);

    ctx.fillStyle = '#CCFBF1';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('学脉通 · K12双教材知识图谱自适应诊断报告', 64, 72);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(activeSession.title.slice(0, 24), 64, 134);

    ctx.fillStyle = '#99F6E4';
    ctx.font = '24px sans-serif';
    ctx.fillText(
      `诊断日期：${new Date().toLocaleDateString('zh-CN')}   ·   已测知识点 ${
        Object.keys(activeSession.nodeStatusMap).length
      } 个`,
      64,
      180
    );

    // 3 Metric cards
    const metrics = [
      {
        label: '根因薄弱点',
        val: `${diagnosisSummary.rootCauses.length} 个`,
        color: '#DC2626',
        bg: '#FEF2F2',
      },
      {
        label: '待巩固节点',
        val: `${diagnosisSummary.unstable.length} 个`,
        color: '#D97706',
        bg: '#FFFBEB',
      },
      {
        label: '已稳固掌握',
        val: `${diagnosisSummary.mastered.length} 个`,
        color: '#0D9488',
        bg: '#F0FDFA',
      },
    ];

    metrics.forEach((m, idx) => {
      const x = 64 + idx * 326;
      const y = 250;
      ctx.fillStyle = m.bg;
      ctx.fillRect(x, y, 298, 150);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 298, 150);

      ctx.fillStyle = '#475569';
      ctx.font = '24px sans-serif';
      ctx.fillText(m.label, x + 28, y + 54);

      ctx.fillStyle = m.color;
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText(m.val, x + 28, y + 116);
    });

    // Root causes section
    let cursorY = 450;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(64, cursorY, 952, 340);
    ctx.strokeStyle = '#FECACA';
    ctx.lineWidth = 3;
    ctx.strokeRect(64, cursorY, 952, 340);

    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('一、定位出的底层根因薄弱点（建议优先攻克）', 96, cursorY + 56);

    const rootsToDraw = diagnosisSummary.rootCauses.slice(0, 3);
    if (rootsToDraw.length === 0) {
      ctx.fillStyle = '#0F766E';
      ctx.font = '28px sans-serif';
      ctx.fillText('本次检测所测知识点已全部通过，前置基础稳固！', 96, cursorY + 130);
    } else {
      rootsToDraw.forEach((node, i) => {
        const rowY = cursorY + 112 + i * 74;
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(
          `${i + 1}. [${STAGE_MAP[node.stage].label}·${node.gradeLabel}] ${node.title}`,
          96,
          rowY
        );
        ctx.fillStyle = '#475569';
        ctx.font = '22px sans-serif';
        ctx.fillText(`核心要点：${node.coreFormulaOrRule.slice(0, 42)}`, 128, rowY + 34);
      });
    }

    // Learning path section
    cursorY = 830;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(64, cursorY, 952, 460);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.strokeRect(64, cursorY, 952, 460);

    ctx.fillStyle = '#0F766E';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('二、推荐补漏学习路径（由浅入深拓扑序）', 96, cursorY + 56);

    const pathNodes = diagnosisSummary.remediationPath.slice(0, 5);
    pathNodes.forEach((node, i) => {
      const rowY = cursorY + 114 + i * 68;
      ctx.fillStyle = '#0F766E';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`Step ${i + 1}`, 96, rowY);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${node.title}（${node.gradeLabel}）`, 200, rowY);

      ctx.fillStyle = '#64748B';
      ctx.font = '20px sans-serif';
      ctx.fillText(
        activeSession.nodeStatusMap[node.id] === 'root_cause'
          ? '状态：根因薄弱（优先修复）'
          : activeSession.nodeStatusMap[node.id] === 'mastered'
          ? '状态：已掌握'
          : '状态：衔接修复中',
        200,
        rowY + 28
      );
    });

    // Footer disclaimer
    ctx.fillStyle = '#64748B';
    ctx.font = '22px sans-serif';
    ctx.fillText(
      '说明：本报告仅基于当前题目先修溯源生成，不包含个人姓名隐私，可保存相册复习参考。',
      64,
      1410
    );

    setShareImageUrl(canvas.toDataURL('image/png'));
  };

  // ==================== VIEW 1: SETUP SCREEN ====================
  if (!activeSession) {
    const selectedTargetNode =
      NODE_MAP[selectedTargetId] ?? filteredSetupNodes[0] ?? KNOWLEDGE_NODES[0];

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                自适应先修溯源诊断
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                选定目标知识点或整段范围后开始答题，答错将自动沿有向先修边逐级回溯，找出真正卡住的底层知识根因。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => onChangeTextbookEdition('shanghai')}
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
                  onClick={() => onChangeTextbookEdition('renjiao')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    textbookEdition === 'renjiao'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  人教版
                </button>
              </div>
              {savedSession && !savedSession.finished && (
                <button
                  type="button"
                  onClick={() => setActiveSession(savedSession)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium hover:bg-amber-100 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  恢复未完成诊断（已答 {savedSession.trace.length} 题）
                </button>
              )}
            </div>
          </div>

          {/* Mode + Question Count Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSetupMode('node')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors ${
                  setupMode === 'node'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                单点深度回溯诊断
              </button>
              <button
                type="button"
                onClick={() => setSetupMode('stage')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors ${
                  setupMode === 'stage'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                整段 / 学科综合筛查
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>每知识点梯度题量：</span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {([1, 3, 5] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionsPerNode(n)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                      questionsPerNode === n
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {n === 1 ? '1 题快筛' : n === 3 ? '3 题梯度(简→难)' : '5 题深度强化'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Filters + Target Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={setupSearch}
                  onChange={(e) => setSetupSearch(e.target.value)}
                  placeholder="搜索知识点，如：导数、二次函数、欧姆定律..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <select
                value={setupSubject}
                onChange={(e) =>
                  setSetupSubject(e.target.value as SubjectId | 'all')
                }
                aria-label="选择学科"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800"
              >
                <option value="all">全部学科</option>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={setupStage}
                onChange={(e) =>
                  setSetupStage(e.target.value as StageId | 'all')
                }
                aria-label="选择学段"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800"
              >
                <option value="all">全部学段</option>
                {STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            {setupMode === 'node' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {filteredSetupNodes.map((n) => {
                  const active = n.id === selectedTargetId;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedTargetId(n.id)}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        active
                          ? 'border-teal-600 bg-teal-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="text-xs text-slate-500 flex items-center gap-1.5">
                        <span>{SUBJECT_MAP[n.subject].label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{STAGE_MAP[n.stage].label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{n.gradeLabel}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1">
                        {n.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 tabular-nums">
                        上游先修 {n.prerequisites.length} 项
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-sm font-semibold text-slate-900">
                  已选整段筛查范围：
                  {setupSubject === 'all'
                    ? '全学科'
                    : SUBJECT_MAP[setupSubject].label}{' '}
                  · {setupStage === 'all' ? '全学段' : STAGE_MAP[setupStage].label}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  系统将抽取该范围内最多 6 个核心主干知识点依次筛查；只要其中某题答错，立即顺着先修树向下回溯排查前置漏洞。
                </p>
                <div className="text-xs text-slate-500">
                  覆盖候选节点（{filteredSetupNodes.length} 个）：
                  {filteredSetupNodes
                    .slice(0, 6)
                    .map((n) => n.title)
                    .join('、')}
                </div>
              </div>
            )}
          </div>

          {/* Right Launch Deck */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            {setupMode === 'node' ? (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-medium text-teal-700">
                    已选目标诊断起点
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {selectedTargetNode.title}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedTargetNode.description}
                  </p>
                  <div className="text-xs text-slate-500 pt-1">
                    {getNodeTaxonomyMeta(selectedTargetNode, textbookEdition).standardCode} ·{' '}
                    {getNodeEditionGradeLabel(selectedTargetNode, textbookEdition)}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
                    潜在先修回溯链（答错自动切入）：
                  </div>
                  {selectedTargetNode.prerequisites.length === 0 ? (
                    <div className="text-xs text-slate-500">
                      该知识点已是最基础起点节点，答错将直接标记为根因薄弱点。
                    </div>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {selectedTargetNode.prerequisites.map((preId) => {
                        const pre = NODE_MAP[preId];
                        if (!pre) return null;
                        const edge = getDependencyEdgeMeta(
                          preId,
                          selectedTargetNode.id
                        );
                        return (
                          <li key={preId} className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-teal-700">
                              [{edge.strength === 'hard' ? '硬先修' : '软先修'}]
                            </span>
                            <span>
                              {pre.title}（{pre.gradeLabel}）
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    startNodeDiagnosis(selectedTargetNode.id, questionsPerNode)
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
                >
                  <Target className="w-4 h-4" />
                  开始诊断「{selectedTargetNode.title}」
                </button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-medium text-teal-700">
                    整段综合前置筛查
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {setupSubject === 'all'
                      ? '全学科'
                      : SUBJECT_MAP[setupSubject].label}{' '}
                    ·{' '}
                    {setupStage === 'all'
                      ? '全学段'
                      : STAGE_MAP[setupStage].label}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    适合期中/期末或升学衔接全面排查，答对快速跳过，答错深挖前置根因并生成完整拓扑补漏路线图。
                  </p>
                </div>
                <button
                  type="button"
                  disabled={filteredSetupNodes.length === 0}
                  onClick={() =>
                    startStageDiagnosis(
                      setupSubject,
                      setupStage,
                      questionsPerNode
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
                >
                  <Compass className="w-4 h-4" />
                  启动整段综合诊断
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== VIEW 2: RESULTS & PATH VISUALIZATION ====================
  if (activeSession.finished && diagnosisSummary) {
    const testedTotal = Object.keys(activeSession.nodeStatusMap).length;
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-teal-700 font-medium">
              自适应先修诊断已完成 · 共检测 {testedTotal} 个知识点 / 作答{' '}
              {activeSession.trace.length} 题
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              {activeSession.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleGenerateShareImage}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              生成分享长图
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              导出 JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              打印报告
            </button>
            <button
              type="button"
              onClick={() => setActiveSession(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重新诊断
            </button>
          </div>
        </div>

        {/* 3 Conclusion Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-red-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-red-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                根因薄弱点（优先补救）
              </span>
              <span className="text-lg font-bold text-red-700 tabular-nums">
                {diagnosisSummary.rootCauses.length}
              </span>
            </div>
            {diagnosisSummary.rootCauses.length === 0 ? (
              <p className="text-xs text-slate-500">
                未发现底层知识漏洞，当前前置支撑扎实。
              </p>
            ) : (
              <ul className="space-y-2">
                {diagnosisSummary.rootCauses.map((n) => (
                  <li
                    key={n.id}
                    className="p-3 rounded-xl bg-red-50/70 border border-red-100 space-y-1.5"
                  >
                    <div className="text-xs text-red-700 font-medium">
                      {STAGE_MAP[n.stage].label} · {n.gradeLabel}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {n.title}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPracticeNode(n)}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        专项练题 →
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenGraphAtNode(n.id)}
                        className="text-xs font-medium text-slate-600 hover:underline"
                      >
                        看公式细节
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-amber-800">
                受阻 / 待巩固知识点
              </span>
              <span className="text-lg font-bold text-amber-700 tabular-nums">
                {diagnosisSummary.unstable.length}
              </span>
            </div>
            {diagnosisSummary.unstable.length === 0 ? (
              <p className="text-xs text-slate-500">暂无中间受阻节点。</p>
            ) : (
              <ul className="space-y-2">
                {diagnosisSummary.unstable.map((n) => (
                  <li
                    key={n.id}
                    className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs text-amber-800">
                        {n.gradeLabel}
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {n.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPracticeNode(n)}
                      className="text-xs font-medium text-amber-900 hover:underline shrink-0"
                    >
                      巩固
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-teal-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-teal-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                已稳固掌握
              </span>
              <span className="text-lg font-bold text-teal-700 tabular-nums">
                {diagnosisSummary.mastered.length}
              </span>
            </div>
            {diagnosisSummary.mastered.length === 0 ? (
              <p className="text-xs text-slate-500">
                本次所测链路均需先修复前置基础。
              </p>
            ) : (
              <ul className="space-y-2">
                {diagnosisSummary.mastered.map((n) => (
                  <li
                    key={n.id}
                    className="p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs text-teal-700">
                        {n.gradeLabel}
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {n.title}
                      </div>
                    </div>
                    <span className="text-xs text-teal-700 font-medium">
                      ✓ 通过
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Visual Diagnostic DAG + Remediation Path */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                先修回溯路径拓扑图
              </h2>
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                  小学
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                  初中
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-fuchsia-600 inline-block" />
                  高中
                </span>
                <span className="text-red-600 font-medium">红框 = 根因</span>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-100 rounded-xl bg-slate-50/50">
              <svg
                viewBox={`0 0 ${diagnosisSummary.dag.width} ${diagnosisSummary.dag.height}`}
                className="w-full min-w-[600px] h-auto"
              >
                <defs>
                  <marker
                    id="diag-arrow-hard"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill="#475569" />
                  </marker>
                  <marker
                    id="diag-arrow-soft"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill="#94A3B8" />
                  </marker>
                </defs>

                {diagnosisSummary.dag.edges.map((edge) => {
                  const fromPos = diagnosisSummary.dag.posNodes.find(
                    (p) => p.node.id === edge.fromId
                  );
                  const toPos = diagnosisSummary.dag.posNodes.find(
                    (p) => p.node.id === edge.toId
                  );
                  if (!fromPos || !toPos) return null;
                  const x1 = fromPos.x + 88;
                  const y1 = fromPos.y;
                  const x2 = toPos.x - 94;
                  const y2 = toPos.y;
                  const cx = (x1 + x2) / 2;
                  return (
                    <path
                      key={`${edge.fromId}-${edge.toId}`}
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={edge.strength === 'hard' ? '#475569' : '#94A3B8'}
                      strokeWidth={edge.strength === 'hard' ? 2 : 1.5}
                      strokeDasharray={edge.strength === 'soft' ? '5 4' : undefined}
                      markerEnd={
                        edge.strength === 'hard'
                          ? 'url(#diag-arrow-hard)'
                          : 'url(#diag-arrow-soft)'
                      }
                    />
                  );
                })}

                {diagnosisSummary.dag.posNodes.map(({ node, x, y }) => {
                  const st = activeSession.nodeStatusMap[node.id];
                  const stageStyle = STAGE_HEX[node.stage];
                  const isRoot = st === 'root_cause';
                  const statusLabel =
                    st === 'root_cause'
                      ? '根因薄弱'
                      : st === 'unstable'
                      ? '待巩固'
                      : '已掌握';
                  return (
                    <g
                      key={node.id}
                      onClick={() => onOpenGraphAtNode(node.id)}
                      className="cursor-pointer"
                    >
                      {isRoot && (
                        <rect
                          x={x - 94}
                          y={y - 34}
                          width={188}
                          height={68}
                          rx={12}
                          fill="none"
                          stroke="#DC2626"
                          strokeWidth={2.5}
                        />
                      )}
                      <rect
                        x={x - 88}
                        y={y - 28}
                        width={176}
                        height={56}
                        rx={9}
                        fill={isRoot ? '#FEF2F2' : stageStyle.bg}
                        stroke={isRoot ? '#DC2626' : stageStyle.stroke}
                        strokeWidth={1.5}
                      />
                      <text
                        x={x}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="11"
                        fill={isRoot ? '#B91C1C' : stageStyle.stroke}
                        fontWeight="600"
                      >
                        {stageStyle.label} · {statusLabel}
                      </text>
                      <text
                        x={x}
                        y={y + 14}
                        textAnchor="middle"
                        fontSize="12"
                        fill="#0F172A"
                        fontWeight="600"
                      >
                        {node.title.length > 11
                          ? `${node.title.slice(0, 11)}…`
                          : node.title}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                推荐补漏学习路径（由浅入深）
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                按先修拓扑顺序修复：先解决底层根因，再顺畅打通高阶知识
              </p>
            </div>
            <ol className="space-y-2.5">
              {diagnosisSummary.remediationPath.map((node, idx) => {
                const status = activeSession.nodeStatusMap[node.id];
                return (
                  <li
                    key={node.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-teal-700 bg-white border border-slate-200 rounded px-2 py-0.5 shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">
                          {STAGE_MAP[node.stage].label} · {node.gradeLabel}
                          {status === 'root_cause' ? ' · 重点修复根因' : ''}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {node.title}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenGraphAtNode(node.id)}
                        className="p-1.5 text-slate-500 hover:text-teal-700 rounded hover:bg-white"
                        title="查看图谱"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPracticeNode(node)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800"
                      >
                        练题
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Share Image Modal */}
        {shareImageUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  诊断分享长图已生成
                </h3>
                <button
                  type="button"
                  onClick={() => setShareImageUrl(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={shareImageUrl}
                alt="自适应诊断报告长图"
                className="w-full rounded-xl border border-slate-200"
              />
              <p className="text-xs text-slate-500">
                手机端可长按上方图片保存至相册，电脑端可点击下方按钮下载 PNG。
              </p>
              <a
                href={shareImageUrl}
                download={`k12-diagnosis-${activeSession.targetNodeId}.png`}
                className="inline-flex w-full items-center justify-center gap-2 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
              >
                <Download className="w-4 h-4" />
                下载诊断分享长图 (.png)
              </a>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== VIEW 3: ACTIVE QUESTION RUNNER ====================
  if (!currentNode || !currentQuestion) {
    return null;
  }

  const canSubmit = isAnswerProvided(currentQuestion, answer);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Top Progress Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-teal-700 font-medium">
            {activeSession.title} · 已检测{' '}
            {Object.keys(activeSession.nodeStatusMap).length} 个点 / 队列待测{' '}
            {activeSession.queue.length} 个点
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
            <span>
              当前检测节点：{currentNode.title}（{STAGE_MAP[currentNode.stage].label}{' '}
              · {currentNode.gradeLabel}）
            </span>
            <span className="text-xs font-medium text-teal-700 tabular-nums">
              · 本节点第 {(activeSession.testedCounts[currentNode.id] ?? 0) + 1}/
              {activeSession.questionsPerNode} 题（{currentQuestion.difficulty}）
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveSession(null)}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
        >
          暂停并保存进度
        </button>
      </div>

      {/* Live Backtrack Transition Notice */}
      {lastStepFeedback && (
        <div
          className={`rounded-xl border p-4 text-xs leading-relaxed ${
            lastStepFeedback.step.isCorrect
              ? 'bg-teal-50/70 border-teal-200 text-teal-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="font-semibold">
            上一题反馈：{lastStepFeedback.step.note}
          </div>
          {!lastStepFeedback.step.isCorrect && (
            <div className="mt-1 text-slate-700">
              正确答案：{lastStepFeedback.step.correctAnswerDisplay}（该错题已自动存入「错题组卷」错题库）
            </div>
          )}
        </div>
      )}

      {/* Question Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {getQuestionTypeLabel(currentQuestion.type)} · 难度：
            {currentQuestion.difficulty} · {currentQuestion.title}
          </span>
          <span className="tabular-nums">
            第 {activeSession.trace.length + 1} 步
          </span>
        </div>

        <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed whitespace-pre-wrap">
          {currentQuestion.stem}
        </div>

        {/* Answer Inputs (>= 48px touch targets) */}
        {currentQuestion.type === 'choice' && currentQuestion.options && (
          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const selected = answer === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswer(idx)}
                  className={`w-full min-h-[48px] text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 ${
                    selected
                      ? 'border-teal-600 bg-teal-50 text-slate-900 font-medium'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-semibold shrink-0 ${
                      selected
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'multi_choice' && currentQuestion.options && (
          <div className="space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const arr = Array.isArray(answer) ? answer : [];
              const selected = arr.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const next = selected
                      ? arr.filter((i) => i !== idx)
                      : [...arr, idx];
                    setAnswer(next);
                  }}
                  className={`w-full min-h-[48px] text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center gap-3 ${
                    selected
                      ? 'border-teal-600 bg-teal-50 text-slate-900 font-medium'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-semibold shrink-0 ${
                      selected
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'judge' && (
          <div className="grid grid-cols-2 gap-3">
            {[
              { val: true, label: '正确（✓）' },
              { val: false, label: '错误（✗）' },
            ].map((item) => {
              const selected = answer === item.val;
              return (
                <button
                  key={String(item.val)}
                  type="button"
                  onClick={() => setAnswer(item.val)}
                  className={`min-h-[52px] rounded-xl border text-sm font-medium transition-colors ${
                    selected
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {currentQuestion.type === 'fill_blank' && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={typeof answer === 'string' ? answer : ''}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={
                currentQuestion.blankPlaceholder ?? '请输入答案...'
              }
              className="flex-1 min-h-[48px] px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            {currentQuestion.blankUnit && (
              <span className="text-sm text-slate-500">
                {currentQuestion.blankUnit}
              </span>
            )}
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => processSubmission(true)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-600 transition-colors"
          >
            不会 / 直接回溯前置基础
          </button>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => processSubmission(false)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
          >
            提交并自动判定
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Backtrack Log */}
      {activeSession.trace.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-teal-700" />
            已走过的诊断路径
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {activeSession.trace.map((t, idx) => {
              const n = NODE_MAP[t.nodeId];
              return (
                <React.Fragment key={`${t.nodeId}-${idx}`}>
                  <span
                    className={`px-2.5 py-1 rounded-md border ${
                      t.isCorrect
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {n?.title ?? t.nodeId}（{t.isCorrect ? '对' : '错'}）
                  </span>
                  {idx < activeSession.trace.length - 1 && (
                    <span className="text-slate-400">→</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
