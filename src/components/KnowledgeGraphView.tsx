import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronRight,
  Compass,
  Database,
  GitBranch,
  Layers,
  ListTree,
  PlusCircle,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  ZoomIn,
  ZoomOut,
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
  buildLocalSubgraph,
  getDependencyEdgeMeta,
  getDirectDependents,
  getNodeEditionGradeLabel,
  getNodeTaxonomyMeta,
} from '../data/taxonomyMetadata';
import {
  KnowledgeNode,
  MistakeRecord,
  Question,
  StageId,
  SubjectId,
  TextbookEdition,
} from '../types/curriculum';
import { getCorrectAnswerDisplay } from '../utils/questionEvaluator';

interface KnowledgeGraphViewProps {
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  nodeMasteryMap: Record<string, number>;
  mistakes: MistakeRecord[];
  localQuestions: Question[];
  textbookEdition: TextbookEdition;
  onChangeTextbookEdition: (edition: TextbookEdition) => void;
  onPracticeNode: (node: KnowledgeNode) => void;
  onOpenQuestionGenerator: (node: KnowledgeNode) => void;
  onOpenQuestionScanner?: (node: KnowledgeNode) => void;
  onDiagnoseNode: (node: KnowledgeNode) => void;
}

type EdgeFilterMode = 'all' | 'cross' | 'weak';
type GraphDisplayMode = 'local' | 'panorama';
type AncestorDepth = 1 | 2 | 3 | 'all';

const STAGE_PALETTE: Record<
  StageId,
  { stroke: string; fill: string; selectedFill: string; labelColor: string; label: string }
> = {
  primary: {
    stroke: '#0D9488',
    fill: '#F0FDFA',
    selectedFill: '#CCFBF1',
    labelColor: '#0F766E',
    label: '小学',
  },
  junior: {
    stroke: '#2563EB',
    fill: '#EFF6FF',
    selectedFill: '#DBEAFE',
    labelColor: '#1D4ED8',
    label: '初中',
  },
  senior: {
    stroke: '#C026D3',
    fill: '#FDF4FF',
    selectedFill: '#FAE8FF',
    labelColor: '#A21CAF',
    label: '高中',
  },
};

const PANORAMA_LANES: { id: SubjectId; label: string }[] = [
  { id: 'math', label: '数学' },
  { id: 'science', label: '科学' },
  { id: 'physics', label: '物理' },
  { id: 'chemistry', label: '化学' },
  { id: 'biology', label: '生物 / 生命' },
  { id: 'chinese', label: '语文' },
  { id: 'english', label: '英语' },
  { id: 'history', label: '历史' },
  { id: 'geography', label: '地理' },
  { id: 'politics', label: '道法 / 政治' },
];

const PANORAMA_STAGE_CENTERS: Record<StageId, number> = {
  primary: 193,
  junior: 574,
  senior: 1010,
};

const SUBJECT_SWIMLANES: { label: string; y: number; h: number }[] = [
  { label: '数学', y: 54, h: 212 },
  { label: '科学 / 物理', y: 278, h: 234 },
  { label: '化学', y: 524, h: 154 },
  { label: '生物 / 生命', y: 690, h: 168 },
  { label: '语文', y: 874, h: 112 },
  { label: '英语', y: 1002, h: 112 },
  { label: '历史', y: 1152, h: 144 },
  { label: '地理', y: 1298, h: 144 },
  { label: '道法 / 政治', y: 1446, h: 168 },
];

export const KnowledgeGraphView: React.FC<KnowledgeGraphViewProps> = ({
  selectedNodeId,
  onSelectNode,
  nodeMasteryMap,
  mistakes,
  localQuestions,
  textbookEdition,
  onChangeTextbookEdition,
  onPracticeNode,
  onOpenQuestionGenerator,
  onOpenQuestionScanner,
  onDiagnoseNode,
}) => {
  const [displayMode, setDisplayMode] = useState<GraphDisplayMode>('local');
  const [ancestorDepth, setAncestorDepth] = useState<AncestorDepth>(2);
  const [includeCrossInLocal, setIncludeCrossInLocal] = useState<boolean>(true);
  const [mobileTreeOpen, setMobileTreeOpen] = useState<boolean>(false);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({
    math: true,
    physics: true,
    english: true,
    chinese: true,
  });
  const [showSampleAnswer, setShowSampleAnswer] = useState<boolean>(false);

  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [edgeMode, setEdgeMode] = useState<EdgeFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const selectedNode = NODE_MAP[selectedNodeId] ?? KNOWLEDGE_NODES[0];
  const selectedMeta = useMemo(
    () => getNodeTaxonomyMeta(selectedNode, textbookEdition),
    [selectedNode, textbookEdition]
  );

  // Question counts per node (built-in + device local DB)
  const questionCountByNode = useMemo(() => {
    const counts: Record<string, { builtin: number; local: number }> = {};
    for (const q of QUESTIONS) {
      if (!counts[q.knowledgeNodeId]) counts[q.knowledgeNodeId] = { builtin: 0, local: 0 };
      counts[q.knowledgeNodeId].builtin += 1;
    }
    for (const q of localQuestions) {
      if (!counts[q.knowledgeNodeId]) counts[q.knowledgeNodeId] = { builtin: 0, local: 0 };
      counts[q.knowledgeNodeId].local += 1;
    }
    return counts;
  }, [localQuestions]);

  const sampleQuestion = useMemo(() => {
    return (
      localQuestions.find((q) => q.knowledgeNodeId === selectedNode.id) ??
      QUESTIONS.find((q) => q.knowledgeNodeId === selectedNode.id) ??
      null
    );
  }, [localQuestions, selectedNode.id]);

  // Catalog tree nodes filtered by search, stage, subject
  const catalogTreeGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SUBJECTS.map((sub) => {
      if (subjectFilter !== 'all' && sub.id !== subjectFilter) {
        return null;
      }
      const nodes = KNOWLEDGE_NODES.filter((n) => {
        if (n.subject !== sub.id) return false;
        if (stageFilter !== 'all' && n.stage !== stageFilter) return false;
        if (q) {
          const meta = getNodeTaxonomyMeta(n, textbookEdition);
          return (
            n.title.toLowerCase().includes(q) ||
            n.description.toLowerCase().includes(q) ||
            n.subConcepts.some((sc) => sc.toLowerCase().includes(q)) ||
            n.formulas.some((f) => f.toLowerCase().includes(q)) ||
            meta.standardCode.toLowerCase().includes(q) ||
            meta.chapter.toLowerCase().includes(q) ||
            sub.label.includes(q)
          );
        }
        return true;
      });
      if (nodes.length === 0) return null;
      return { subject: sub, nodes };
    }).filter(Boolean) as { subject: (typeof SUBJECTS)[number]; nodes: KnowledgeNode[] }[];
  }, [searchQuery, stageFilter, subjectFilter, textbookEdition]);

  // Weak node tracking
  const weakNodeStats = useMemo(() => {
    const counts: Record<string, { direct: number; rootCause: number }> = {};
    for (const m of mistakes) {
      if (m.status === 'mastered') continue;
      if (!counts[m.linkedFoundationNodeId]) {
        counts[m.linkedFoundationNodeId] = { direct: 0, rootCause: 0 };
      }
      counts[m.linkedFoundationNodeId].rootCause += 1;
    }
    return counts;
  }, [mistakes]);

  // Local DAG around selectedNode (cn-math-taxonomy signature view)
  const localSubgraph = useMemo(
    () =>
      buildLocalSubgraph(
        selectedNode.id,
        ancestorDepth,
        includeCrossInLocal
      ),
    [ancestorDepth, includeCrossInLocal, selectedNode.id]
  );

  // Panorama layout data (kept for full-network view)
  const visibleNodeIds = useMemo(() => {
    return new Set(
      KNOWLEDGE_NODES.filter((n) => {
        if (stageFilter !== 'all' && n.stage !== stageFilter) return false;
        if (subjectFilter !== 'all' && n.subject !== subjectFilter) return false;
        return true;
      }).map((n) => n.id)
    );
  }, [stageFilter, subjectFilter]);

  const layoutData = useMemo(() => {
    if (subjectFilter === 'all') {
      // 全景视图：按「学科泳道 + 学段列」自动排布，不再依赖节点里写死的 x/y。
      // 这样教材目录补进来的新节点不用逐一手工调坐标，泳道也会随之加高。
      const posMap: Record<string, { x: number; y: number }> = {};
      const lanes: { label: string; y: number; h: number }[] = [];
      let cursorY = 54;
      let maxRows = 1;

      for (const lane of PANORAMA_LANES) {
        const laneNodes = KNOWLEDGE_NODES.filter((n) => n.subject === lane.id);
        if (laneNodes.length === 0) continue;

        const byStage: Record<StageId, KnowledgeNode[]> = {
          primary: laneNodes.filter((n) => n.stage === 'primary'),
          junior: laneNodes.filter((n) => n.stage === 'junior'),
          senior: laneNodes.filter((n) => n.stage === 'senior'),
        };

        let laneRows = 1;
        (['primary', 'junior', 'senior'] as StageId[]).forEach((stg) => {
          const list = byStage[stg];
          if (list.length === 0) return;
          const cols = list.length <= 4 ? 1 : 2;
          const rows = Math.ceil(list.length / cols);
          laneRows = Math.max(laneRows, rows);
          list.forEach((n, idx) => {
            const col = cols === 1 ? 0 : idx % 2;
            const row = cols === 1 ? idx : Math.floor(idx / 2);
            const cx =
              cols === 1
                ? PANORAMA_STAGE_CENTERS[stg]
                : PANORAMA_STAGE_CENTERS[stg] + (col === 0 ? -90 : 90);
            posMap[n.id] = { x: cx, y: cursorY + 34 + row * 82 };
          });
        });

        const laneHeight = Math.max(112, laneRows * 82 + 34);
        lanes.push({ label: lane.label, y: cursorY, h: laneHeight });
        cursorY += laneHeight + 8;
        maxRows = Math.max(maxRows, laneRows);
      }

      for (const n of KNOWLEDGE_NODES) {
        if (!posMap[n.id]) posMap[n.id] = { x: n.x, y: n.y };
      }

      return {
        positions: posMap,
        viewBoxHeight: Math.max(760, cursorY + 20),
        isCompact: false,
        lanes,
      };
    }

    const primaryNodes = KNOWLEDGE_NODES.filter((n) => n.subject === subjectFilter);
    const neighborIds = new Set<string>();
    for (const pn of primaryNodes) {
      for (const pre of pn.prerequisites) neighborIds.add(pre);
      for (const link of pn.crossSubjectLinks) neighborIds.add(link.targetId);
    }
    for (const n of KNOWLEDGE_NODES) {
      if (n.prerequisites.some((id) => primaryNodes.some((p) => p.id === id))) {
        neighborIds.add(n.id);
      }
      if (n.crossSubjectLinks.some((l) => primaryNodes.some((p) => p.id === l.targetId))) {
        neighborIds.add(n.id);
      }
    }

    const activeSet = KNOWLEDGE_NODES.filter(
      (n) => n.subject === subjectFilter || neighborIds.has(n.id)
    );
    const byStage: Record<StageId, KnowledgeNode[]> = {
      primary: activeSet.filter((n) => n.stage === 'primary'),
      junior: activeSet.filter((n) => n.stage === 'junior'),
      senior: activeSet.filter((n) => n.stage === 'senior'),
    };
    const colCenters: Record<StageId, [number, number]> = {
      primary: [110, 276],
      junior: [486, 668],
      senior: [874, 1052],
    };

    const posMap: Record<string, { x: number; y: number }> = {};
    let maxRows = 1;

    (['primary', 'junior', 'senior'] as StageId[]).forEach((stg) => {
      const list = byStage[stg];
      const sorted = [...list].sort((a, b) => {
        if (a.subject === subjectFilter && b.subject !== subjectFilter) return -1;
        if (a.subject !== subjectFilter && b.subject === subjectFilter) return 1;
        return a.y - b.y;
      });
      sorted.forEach((n, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx =
          sorted.length === 1
            ? (colCenters[stg][0] + colCenters[stg][1]) / 2
            : colCenters[stg][col];
        posMap[n.id] = { x: cx, y: 100 + row * 82 };
        maxRows = Math.max(maxRows, row + 1);
      });
    });

    for (const n of KNOWLEDGE_NODES) {
      if (!posMap[n.id]) posMap[n.id] = { x: n.x, y: n.y };
    }

    return {
      positions: posMap,
      viewBoxHeight: Math.max(460, 150 + maxRows * 82),
      isCompact: true,
      lanes: SUBJECT_SWIMLANES,
    };
  }, [subjectFilter]);

  const edges = useMemo(() => {
    const result: {
      id: string;
      from: KnowledgeNode;
      to: KnowledgeNode;
      type: 'vertical' | 'cross';
      label?: string;
      isWeakPath: boolean;
    }[] = [];

    for (const node of KNOWLEDGE_NODES) {
      for (const preId of node.prerequisites) {
        const preNode = NODE_MAP[preId];
        if (!preNode) continue;
        const isWeakPath =
          Boolean(weakNodeStats[preId]) || Boolean(weakNodeStats[node.id]);
        result.push({
          id: `v_${preId}_${node.id}`,
          from: preNode,
          to: node,
          type: 'vertical',
          isWeakPath,
        });
      }

      for (const link of node.crossSubjectLinks) {
        const targetNode = NODE_MAP[link.targetId];
        if (!targetNode) continue;
        const isWeakPath =
          Boolean(weakNodeStats[node.id]) || Boolean(weakNodeStats[link.targetId]);
        result.push({
          id: `c_${node.id}_${link.targetId}`,
          from: node,
          to: targetNode,
          type: 'cross',
          label: link.relation,
          isWeakPath,
        });
      }
    }
    return result;
  }, [weakNodeStats]);

  const connectedIds = useMemo(() => {
    const set = new Set<string>([selectedNode.id]);
    for (const preId of selectedNode.prerequisites) set.add(preId);
    for (const link of selectedNode.crossSubjectLinks) set.add(link.targetId);
    for (const n of KNOWLEDGE_NODES) {
      if (n.prerequisites.includes(selectedNode.id)) set.add(n.id);
      if (n.crossSubjectLinks.some((l) => l.targetId === selectedNode.id)) {
        set.add(n.id);
      }
    }
    return set;
  }, [selectedNode]);

  const downstreamNodes = useMemo(
    () => getDirectDependents(selectedNode.id),
    [selectedNode.id]
  );

  const incomingCrossLinks = useMemo(() => {
    const list: { source: KnowledgeNode; relation: string }[] = [];
    for (const n of KNOWLEDGE_NODES) {
      for (const l of n.crossSubjectLinks) {
        if (l.targetId === selectedNode.id) {
          list.push({ source: n, relation: l.relation });
        }
      }
    }
    return list;
  }, [selectedNode.id]);

  const handleSelectNode = (nodeId: string) => {
    onSelectNode(nodeId);
    setShowSampleAnswer(false);
    setAiInsight(null);
    setAiError(null);
    const target = NODE_MAP[nodeId];
    if (target) {
      setExpandedSubjects((prev) => ({ ...prev, [target.subject]: true }));
    }
  };

  const handleRequestAiInsight = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiInsight(null);
    try {
      const linkedTitles = [
        ...selectedNode.crossSubjectLinks
          .map((l) => NODE_MAP[l.targetId]?.title)
          .filter(Boolean),
        ...incomingCrossLinks.map((l) => l.source.title),
      ];
      const res = await fetch('/api/cross-subject-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodeTitle: selectedNode.title,
          stageLabel: STAGE_MAP[selectedNode.stage].label,
          subjectLabel: SUBJECT_MAP[selectedNode.subject].label,
          linkedTitles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'AI 跨学科推演请求失败');
      } else {
        setAiInsight(data.insight);
      }
    } catch {
      setAiError('当前为离线或无服务端环境，已展示静态跨学科知识关联。');
    } finally {
      setAiLoading(false);
    }
  };

  const selectedMastery =
    nodeMasteryMap[selectedNode.id] ?? selectedNode.baseMastery;
  const selectedWeakCount = weakNodeStats[selectedNode.id]?.rootCause ?? 0;
  const selectedQStats = questionCountByNode[selectedNode.id] ?? {
    builtin: 0,
    local: 0,
  };

  const renderCatalogSidebar = () => (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
      <div className="p-3.5 border-b border-slate-100 space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索知识点、公式、课标..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors ${
              stageFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            全部
          </button>
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStageFilter(s.id)}
              className={`flex-1 py-1 text-[11px] font-medium rounded transition-colors ${
                stageFilter === s.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <select
          aria-label="按学科筛选目录"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="all">全部学科（{KNOWLEDGE_NODES.length} 个知识点）</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100">
        {catalogTreeGroups.map(({ subject, nodes }) => {
          const isExpanded =
            Boolean(searchQuery.trim()) ||
            subjectFilter !== 'all' ||
            Boolean(expandedSubjects[subject.id]);
          return (
            <div key={subject.id}>
              <button
                type="button"
                onClick={() =>
                  setExpandedSubjects((prev) => ({
                    ...prev,
                    [subject.id]: !isExpanded,
                  }))
                }
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <span className="flex items-center gap-2">
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{subject.label}</span>
                </span>
                <span className="text-[11px] font-normal text-slate-400 tabular-nums">
                  {nodes.length}
                </span>
              </button>

              {isExpanded && (
                <div className="pb-1.5 px-2 space-y-0.5">
                  {nodes.map((node) => {
                    const active = node.id === selectedNode.id;
                    const stPal = STAGE_PALETTE[node.stage];
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => {
                          handleSelectNode(node.id);
                          setMobileTreeOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start gap-2 ${
                          active
                            ? 'bg-teal-50 text-teal-900 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-xs mt-1.5 shrink-0"
                          style={{ backgroundColor: stPal.stroke }}
                        />
                        <span className="flex-1 leading-snug">
                          {node.title}
                          <span className="block text-[10px] font-normal text-slate-400 mt-0.5">
                            {stPal.label} · {getNodeEditionGradeLabel(node, textbookEdition)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header Row with View Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            K12 全学科知识图谱与先修溯源浏览器
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            按学段分色展示先修拓扑（小学青绿 · 初中蔚蓝 · 高中品红），支持局部祖先层数追溯与一键先修诊断。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileTreeOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <ListTree className="w-3.5 h-3.5 text-teal-700" />
            {mobileTreeOpen ? '收起目录' : '展开目录'}
          </button>

          <div
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
            role="group"
            aria-label="切换教材版本"
          >
            <button
              type="button"
              onClick={() => onChangeTextbookEdition('shanghai')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                textbookEdition === 'shanghai'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              上教版（五四制）
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setDisplayMode('local')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                displayMode === 'local'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              局部先修拓扑图
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('panorama')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                displayMode === 'panorama'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              十科全景总览图
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Zone: Collapsible Directory Tree (in Local Mode or Mobile Drawer) */}
        {displayMode === 'local' && (
          <aside className="hidden lg:block lg:col-span-3">
            {renderCatalogSidebar()}
          </aside>
        )}

        {mobileTreeOpen && (
          <div className="lg:hidden">{renderCatalogSidebar()}</div>
        )}

        {/* Center Zone: Local DAG or Panorama SVG */}
        <div
          className={`${
            displayMode === 'local' ? 'lg:col-span-5' : 'lg:col-span-7'
          } bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden`}
        >
          {displayMode === 'local' ? (
            <>
              {/* Local DAG Controls */}
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {([1, 2, 3, 'all'] as AncestorDepth[]).map((depth) => (
                      <button
                        key={String(depth)}
                        type="button"
                        onClick={() => setAncestorDepth(depth)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                          ancestorDepth === depth
                            ? 'bg-white text-teal-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {depth === 'all' ? '全部祖先' : `向上 ${depth} 层`}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIncludeCrossInLocal((v) => !v)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                        includeCrossInLocal
                          ? 'border-teal-300 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {includeCrossInLocal ? '含跨科关联' : '仅纵向先修'}
                    </button>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label="缩小"
                        onClick={() =>
                          setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))
                        }
                        className="p-1 text-slate-600 hover:bg-slate-200/60 rounded"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="适配画面"
                        onClick={() => setZoom(1)}
                        className="p-1 text-slate-600 hover:bg-slate-200/60 rounded text-[11px]"
                        title="适配画面"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="放大"
                        onClick={() =>
                          setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))
                        }
                        className="p-1 text-slate-600 hover:bg-slate-200/60 rounded"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Stage & Edge Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                    小学
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                    初中
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-fuchsia-600 inline-block" />
                    高中
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-4 h-0.5 bg-slate-500 inline-block" />
                    硬先修
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-4 border-t-2 border-dashed border-slate-400 inline-block" />
                    软先修
                  </span>
                  <span className="text-slate-400 ml-auto tabular-nums">
                    祖先总计 {localSubgraph.totalAncestorCount} 节点
                  </span>
                </div>
              </div>

              {/* Local DAG SVG */}
              <div className="relative overflow-auto bg-[#FAFBFC] min-h-[440px] max-h-[680px]">
                <div
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                  }}
                >
                  <svg
                    viewBox={`0 0 ${localSubgraph.width} ${localSubgraph.height}`}
                    className="w-full h-auto min-w-[540px] select-none"
                    role="img"
                    aria-label="局部先修知识图谱"
                  >
                    <defs>
                      <marker
                        id="local-arrow-hard"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#475569" />
                      </marker>
                      <marker
                        id="local-arrow-soft"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#94A3B8" />
                      </marker>
                      <marker
                        id="local-arrow-cross"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#D97706" />
                      </marker>
                    </defs>

                    {/* Directed Prerequisite Edges */}
                    {localSubgraph.edges.map((edge) => {
                      const p1 = localSubgraph.nodes.find(
                        (n) => n.node.id === edge.fromId
                      );
                      const p2 = localSubgraph.nodes.find(
                        (n) => n.node.id === edge.toId
                      );
                      if (!p1 || !p2) return null;
                      const x1 = p1.x + 84;
                      const y1 = p1.y;
                      const x2 = p2.x - 88;
                      const y2 = p2.y;
                      const cx = (x1 + x2) / 2;
                      return (
                        <path
                          key={`${edge.fromId}_${edge.toId}`}
                          d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke={edge.strength === 'hard' ? '#475569' : '#94A3B8'}
                          strokeWidth={edge.strength === 'hard' ? 2 : 1.5}
                          strokeDasharray={edge.strength === 'soft' ? '5 4' : undefined}
                          markerEnd={
                            edge.strength === 'hard'
                              ? 'url(#local-arrow-hard)'
                              : 'url(#local-arrow-soft)'
                          }
                        />
                      );
                    })}

                    {/* Cross-Subject Links */}
                    {localSubgraph.crossLinks.map((cl) => {
                      const p1 = localSubgraph.nodes.find(
                        (n) => n.node.id === cl.fromId
                      );
                      const p2 = localSubgraph.nodes.find(
                        (n) => n.node.id === cl.toId
                      );
                      if (!p1 || !p2) return null;
                      return (
                        <path
                          key={`cross_${cl.fromId}_${cl.toId}`}
                          d={`M ${p1.x} ${p1.y + 30} Q ${(p1.x + p2.x) / 2} ${
                            Math.max(p1.y, p2.y) + 64
                          } ${p2.x} ${p2.y + 30}`}
                          fill="none"
                          stroke="#D97706"
                          strokeWidth={1.6}
                          strokeDasharray="4 4"
                          markerEnd="url(#local-arrow-cross)"
                        />
                      );
                    })}

                    {/* Nodes */}
                    {localSubgraph.nodes.map(({ node, layer, x, y }) => {
                      const pal = STAGE_PALETTE[node.stage];
                      const isFocus = node.id === selectedNode.id;
                      const hasWeak = Boolean(weakNodeStats[node.id]);
                      const mastery = nodeMasteryMap[node.id] ?? node.baseMastery;
                      const w = 168;
                      const h = 58;
                      return (
                        <g
                          key={node.id}
                          transform={`translate(${x - w / 2}, ${y - h / 2})`}
                          onClick={() => handleSelectNode(node.id)}
                          className="cursor-pointer"
                        >
                          <title>{`${SUBJECT_MAP[node.subject].label} · ${node.gradeLabel} · ${node.title}`}</title>
                          {isFocus && (
                            <rect
                              x={-4}
                              y={-4}
                              width={w + 8}
                              height={h + 8}
                              rx={13}
                              fill="none"
                              stroke={pal.stroke}
                              strokeWidth={2}
                            />
                          )}
                          <rect
                            width={w}
                            height={h}
                            rx={9}
                            fill={isFocus ? pal.selectedFill : pal.fill}
                            stroke={hasWeak ? '#DC2626' : pal.stroke}
                            strokeWidth={isFocus ? 2 : 1.4}
                          />
                          <text
                            x={10}
                            y={19}
                            fontSize="10"
                            fontWeight="600"
                            fill={pal.labelColor}
                          >
                            {pal.label} · {SUBJECT_MAP[node.subject].label}
                            {layer === 0 ? ' [当前]' : layer > 0 ? ' [后续]' : ''}
                          </text>
                          <text
                            x={w - 10}
                            y={19}
                            textAnchor="end"
                            fontSize="10"
                            fontWeight="600"
                            fill="#475569"
                          >
                            {mastery}%
                          </text>
                          <text
                            x={10}
                            y={40}
                            fontSize="12"
                            fontWeight="600"
                            fill="#0F172A"
                          >
                            {node.title.length > 12
                              ? `${node.title.slice(0, 12)}…`
                              : node.title}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </>
          ) : (
            /* Full 10-Subject Panorama Mode */
            <>
              <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <select
                    aria-label="按学科筛选全景"
                    value={subjectFilter}
                    onChange={(e) =>
                      setSubjectFilter(e.target.value as SubjectId | 'all')
                    }
                    className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    <option value="all">全部 10 学科</option>
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                    {(['all', 'cross', 'weak'] as EdgeFilterMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEdgeMode(m)}
                        className={`px-2 py-1 rounded text-[11px] font-medium ${
                          edgeMode === m
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        {m === 'all'
                          ? '全量连线'
                          : m === 'cross'
                          ? '跨科关联'
                          : '错题溯源'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="缩小图谱"
                    onClick={() =>
                      setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))
                    }
                    className="p-1.5 text-slate-600 hover:bg-slate-200/60 rounded"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-1.5 text-xs font-mono tabular-nums text-slate-600">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="放大图谱"
                    onClick={() =>
                      setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))
                    }
                    className="p-1.5 text-slate-600 hover:bg-slate-200/60 rounded"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="重置缩放"
                    onClick={() => setZoom(1)}
                    className="p-1.5 text-slate-600 hover:bg-slate-200/60 rounded"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative overflow-auto bg-[#FAFBFC] max-h-[760px] min-h-[500px]">
                <div
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                    width: `${100 / Math.min(1, zoom)}%`,
                  }}
                >
                  <svg
                    viewBox={`0 0 1260 ${layoutData.viewBoxHeight}`}
                    className="w-full h-auto min-w-[820px] select-none"
                    role="img"
                    aria-label="学脉通 K12 全学科精细知识图谱"
                  >
                    <defs>
                      <marker
                        id="arrow-vertical"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#94A3B8" />
                      </marker>
                      <marker
                        id="arrow-active"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0F766E" />
                      </marker>
                      <marker
                        id="arrow-weak"
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="6"
                        markerHeight="6"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#DC2626" />
                      </marker>
                    </defs>

                    <g>
                      <rect
                        x="18"
                        y="16"
                        width="350"
                        height={layoutData.viewBoxHeight - 32}
                        rx="10"
                        fill="#FFFFFF"
                        stroke="#E2E8F0"
                      />
                      <text x="34" y="40" fontSize="13" fontWeight="600" fill="#0F766E">
                        小学基础层 · 1-6 年级
                      </text>
                      <rect
                        x="386"
                        y="16"
                        width="376"
                        height={layoutData.viewBoxHeight - 32}
                        rx="10"
                        fill="#FFFFFF"
                        stroke="#E2E8F0"
                      />
                      <text x="402" y="40" fontSize="13" fontWeight="600" fill="#1D4ED8">
                        初中承接层 · 7-9 年级
                      </text>
                      <rect
                        x="780"
                        y="16"
                        width="460"
                        height={layoutData.viewBoxHeight - 32}
                        rx="10"
                        fill="#FFFFFF"
                        stroke="#E2E8F0"
                      />
                      <text x="796" y="40" fontSize="13" fontWeight="600" fill="#A21CAF">
                        高中综合与跨科层 · 10-12 年级
                      </text>
                    </g>

                    {!layoutData.isCompact && (
                      <g>
                        {layoutData.lanes.map((lane) => (
                          <g key={lane.label}>
                            <line
                              x1="24"
                              y1={lane.y}
                              x2="1236"
                              y2={lane.y}
                              stroke="#F1F5F9"
                              strokeWidth="1"
                            />
                            <text
                              x="28"
                              y={lane.y + 15}
                              fontSize="10"
                              fontWeight="600"
                              fill="#94A3B8"
                            >
                              {lane.label}
                            </text>
                          </g>
                        ))}
                      </g>
                    )}

                    <g>
                      {edges.map((edge) => {
                        if (edgeMode === 'cross' && edge.type !== 'cross') return null;
                        if (edgeMode === 'weak' && !edge.isWeakPath) return null;

                        const fromVisible =
                          layoutData.isCompact
                            ? visibleNodeIds.has(edge.from.id) ||
                              visibleNodeIds.has(edge.to.id)
                            : visibleNodeIds.has(edge.from.id) &&
                              visibleNodeIds.has(edge.to.id);
                        if (
                          layoutData.isCompact &&
                          edge.from.subject !== subjectFilter &&
                          edge.to.subject !== subjectFilter
                        ) {
                          return null;
                        }

                        const touchesSelected =
                          edge.from.id === selectedNode.id ||
                          edge.to.id === selectedNode.id;
                        const p1 = layoutData.positions[edge.from.id];
                        const p2 = layoutData.positions[edge.to.id];
                        if (!p1 || !p2) return null;

                        const dx = (p2.x - p1.x) * 0.42;
                        const d =
                          Math.abs(p2.x - p1.x) < 35
                            ? `M ${p1.x} ${p1.y} C ${p1.x + 56} ${p1.y}, ${p2.x + 56} ${p2.y}, ${p2.x} ${p2.y}`
                            : `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;

                        let stroke = edge.type === 'cross' ? '#0D9488' : '#CBD5E1';
                        let strokeWidth = touchesSelected ? 2.4 : 1.2;
                        let opacity = fromVisible ? (touchesSelected ? 0.95 : 0.45) : 0.08;
                        let markerEnd =
                          edge.type === 'vertical' ? 'url(#arrow-vertical)' : undefined;

                        if (edge.isWeakPath && (edgeMode === 'weak' || touchesSelected)) {
                          stroke = '#DC2626';
                          strokeWidth = touchesSelected ? 2.6 : 1.7;
                          opacity = fromVisible ? 0.9 : 0.16;
                          if (edge.type === 'vertical') markerEnd = 'url(#arrow-weak)';
                        } else if (touchesSelected) {
                          stroke = edge.type === 'cross' ? '#0F766E' : '#0F766E';
                          if (edge.type === 'vertical') markerEnd = 'url(#arrow-active)';
                        }

                        return (
                          <path
                            key={edge.id}
                            d={d}
                            fill="none"
                            stroke={stroke}
                            strokeWidth={strokeWidth}
                            strokeDasharray={edge.type === 'cross' ? '5 4' : undefined}
                            opacity={opacity}
                            markerEnd={markerEnd}
                          />
                        );
                      })}
                    </g>

                    <g>
                      {KNOWLEDGE_NODES.map((node) => {
                        const isPrimarySubject =
                          subjectFilter === 'all' || node.subject === subjectFilter;
                        const isNeighbor = connectedIds.has(node.id);
                        const isVisible = layoutData.isCompact
                          ? isPrimarySubject || isNeighbor
                          : visibleNodeIds.has(node.id);
                        if (layoutData.isCompact && !isVisible) return null;

                        const pos = layoutData.positions[node.id];
                        if (!pos) return null;

                        const isSelected = node.id === selectedNode.id;
                        const mastery = nodeMasteryMap[node.id] ?? node.baseMastery;
                        const sub = SUBJECT_MAP[node.subject];
                        const pal = STAGE_PALETTE[node.stage];
                        const hasWeakness = Boolean(weakNodeStats[node.id]);
                        const boxW = 152;
                        const boxH = 48;
                        const rx = pos.x - boxW / 2;
                        const ry = pos.y - boxH / 2;
                        const dimmed =
                          !visibleNodeIds.has(node.id) && !layoutData.isCompact
                            ? true
                            : selectedNodeId && !isNeighbor && edgeMode !== 'weak';

                        return (
                          <g
                            key={node.id}
                            transform={`translate(${rx}, ${ry})`}
                            onClick={() => handleSelectNode(node.id)}
                            className="cursor-pointer"
                            opacity={dimmed ? 0.45 : 1}
                          >
                            <rect
                              width={boxW}
                              height={boxH}
                              rx="8"
                              fill={isSelected ? pal.selectedFill : '#FFFFFF'}
                              stroke={
                                isSelected
                                  ? pal.stroke
                                  : hasWeakness
                                  ? '#DC2626'
                                  : '#CBD5E1'
                              }
                              strokeWidth={isSelected ? 2 : hasWeakness ? 1.5 : 1}
                            />
                            <circle cx="13" cy="15" r="3.5" fill={pal.stroke} />
                            <text
                              x="22"
                              y="18"
                              fontSize="9.5"
                              fontWeight="600"
                              fill={pal.labelColor}
                            >
                              {sub.label} · {getNodeEditionGradeLabel(node, textbookEdition)}
                            </text>
                            <text
                              x={boxW - 9}
                              y="18"
                              textAnchor="end"
                              fontSize="9.5"
                              fontWeight="600"
                              fill="#475569"
                            >
                              {mastery}%
                            </text>
                            <text
                              x="10"
                              y="35"
                              fontSize="11"
                              fontWeight="600"
                              fill="#0F172A"
                            >
                              {node.title.length > 11
                                ? `${node.title.slice(0, 11)}…`
                                : node.title}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  </svg>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Zone: Node Details, Mastery Criteria, Standards, Sample Q, Prerequisites */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {/* Unboxed Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="font-semibold"
                style={{ color: STAGE_PALETTE[selectedNode.stage].labelColor }}
              >
                {SUBJECT_MAP[selectedNode.subject].label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{STAGE_MAP[selectedNode.stage].label}</span>
              <span aria-hidden="true">·</span>
              <span>{getNodeEditionGradeLabel(selectedNode, textbookEdition)}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedMeta.cognitiveType}</span>
            </div>
            <span className="font-mono font-semibold text-teal-700 tabular-nums">
              掌握 {selectedMastery}%
            </span>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
              {selectedNode.title}
            </h2>
            <p className="text-[11px] text-slate-500 mt-1">
              上教版教材章节：{selectedMeta.chapter} · {selectedMeta.domain}
            </p>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              {selectedNode.description}
            </p>
          </div>

          {/* Primary Action: Diagnose this node (cn-math-taxonomy signature) + Practice & Doubao */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => onDiagnoseNode(selectedNode)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              <Target className="w-4 h-4 shrink-0" />
              诊断这个知识点（沿先修回溯根因）
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onPracticeNode(selectedNode)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                刷题 ({selectedQStats.builtin + selectedQStats.local})
              </button>
              <button
                type="button"
                onClick={() => onOpenQuestionGenerator(selectedNode)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                豆包找题入库
              </button>
            </div>
            {onOpenQuestionScanner && (
              <button
                type="button"
                onClick={() => onOpenQuestionScanner(selectedNode)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                拍照 / Word·PDF 导题入「{selectedNode.title}」
              </button>
            )}
          </div>

          {selectedWeakCount > 0 && (
            <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900 leading-relaxed">
                当前有 <strong className="tabular-nums">{selectedWeakCount}</strong> 道未掌握错题回溯至此节点。
              </div>
            </div>
          )}

          {/* Mastery Criteria & Curriculum Standard Alignment */}
          <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-2">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-teal-700" />
              掌握标准与国家课程标准对齐
            </div>
            <div className="text-[11px] font-medium text-teal-800">
              {selectedMeta.standardCode}
            </div>
            <ul className="space-y-1 text-xs text-slate-700 leading-relaxed">
              {selectedMeta.masteryCriteria.map((c, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-teal-700 font-bold shrink-0">✓</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Formulas */}
          <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">
              核心公式与细节法则
            </div>
            <ul className="space-y-1 text-xs font-mono text-slate-900 leading-relaxed">
              {(selectedNode.formulas.length > 0
                ? selectedNode.formulas
                : [selectedNode.coreFormulaOrRule]
              ).map((f, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-teal-700 font-semibold shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Sample Diagnostic Question (Collapsed Answer, cn-math-taxonomy style) */}
          {sampleQuestion && (
            <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  典型样题预览
                </span>
                <span className="text-slate-400 tabular-nums">
                  {sampleQuestion.difficulty}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {sampleQuestion.stem}
              </p>
              <button
                type="button"
                onClick={() => setShowSampleAnswer((v) => !v)}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                {showSampleAnswer ? '收起答案与解析' : '展开参考答案与解析'}
              </button>
              {showSampleAnswer && (
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-900">
                    答案：{getCorrectAnswerDisplay(sampleQuestion)}
                  </div>
                  <p className="leading-relaxed">{sampleQuestion.analysis}</p>
                </div>
              )}
            </div>
          )}

          {/* Prerequisites & Dependents */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Layers className="w-3.5 h-3.5 text-teal-700" />
              先修依赖与后续解锁
            </div>

            {selectedNode.prerequisites.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] text-slate-500">前置先修依赖：</div>
                <div className="space-y-1">
                  {selectedNode.prerequisites.map((preId) => {
                    const pre = NODE_MAP[preId];
                    if (!pre) return null;
                    const edgeMeta = getDependencyEdgeMeta(preId, selectedNode.id);
                    return (
                      <button
                        key={preId}
                        type="button"
                        onClick={() => handleSelectNode(preId)}
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 hover:bg-teal-50 hover:text-teal-800 text-slate-700 rounded-md transition-colors text-left flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {SUBJECT_MAP[pre.subject].label} · {pre.title}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          {edgeMeta.strength === 'hard' ? '硬先修' : '软先修'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {downstreamNodes.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] text-slate-500">被以下知识点依赖：</div>
                <div className="flex flex-wrap gap-1.5">
                  {downstreamNodes.map((dn) => (
                    <button
                      key={dn.id}
                      type="button"
                      onClick={() => handleSelectNode(dn.id)}
                      className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-slate-700 rounded-md transition-colors text-left"
                    >
                      {SUBJECT_MAP[dn.subject].label} · {dn.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Cross-Subject Links */}
          {(selectedNode.crossSubjectLinks.length > 0 ||
            incomingCrossLinks.length > 0) && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <GitBranch className="w-3.5 h-3.5 text-amber-600" />
                  跨学科知识迁移
                </div>
                <button
                  type="button"
                  onClick={handleRequestAiInsight}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  {aiLoading ? '推演中...' : 'AI 跨科解析'}
                </button>
              </div>
              <ul className="space-y-1.5">
                {selectedNode.crossSubjectLinks.map((link) => {
                  const target = NODE_MAP[link.targetId];
                  if (!target) return null;
                  return (
                    <li key={link.targetId} className="text-xs text-slate-600">
                      <button
                        type="button"
                        onClick={() => handleSelectNode(target.id)}
                        className="font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                      >
                        {SUBJECT_MAP[target.subject].label} · {target.title}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <div className="text-slate-500 text-[11px]">{link.relation}</div>
                    </li>
                  );
                })}
                {incomingCrossLinks.map((inc) => (
                  <li key={inc.source.id} className="text-xs text-slate-600">
                    <button
                      type="button"
                      onClick={() => handleSelectNode(inc.source.id)}
                      className="font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                    >
                      {SUBJECT_MAP[inc.source.subject].label} · {inc.source.title}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <div className="text-slate-500 text-[11px]">{inc.relation}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {aiInsight && (
            <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-lg text-xs text-slate-800 leading-relaxed">
              {aiInsight}
            </div>
          )}
          {aiError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
              {aiError}
            </div>
          )}

          <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Database className="w-3 h-3" />
              节点编号：{selectedNode.id}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
};
