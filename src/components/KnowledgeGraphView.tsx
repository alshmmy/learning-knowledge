import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Database,
  GitBranch,
  Layers,
  PlusCircle,
  RotateCcw,
  Search,
  Sparkles,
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
  KnowledgeNode,
  MistakeRecord,
  Question,
  StageId,
  SubjectId,
} from '../types/curriculum';

interface KnowledgeGraphViewProps {
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  nodeMasteryMap: Record<string, number>;
  mistakes: MistakeRecord[];
  localQuestions: Question[];
  onPracticeNode: (node: KnowledgeNode) => void;
  onOpenQuestionGenerator: (node: KnowledgeNode) => void;
}

type EdgeFilterMode = 'all' | 'cross' | 'weak';

const SUBJECT_SWIMLANES: { label: string; y: number; h: number }[] = [
  { label: '数学', y: 54, h: 212 },
  { label: '科学 / 物理', y: 278, h: 234 },
  { label: '化学', y: 524, h: 154 },
  { label: '生物 / 生命', y: 690, h: 168 },
  { label: '语文', y: 874, h: 112 },
  { label: '英语', y: 1002, h: 112 },
  { label: '历史', y: 1138, h: 112 },
  { label: '地理', y: 1258, h: 108 },
  { label: '道法 / 政治', y: 1376, h: 102 },
];

export const KnowledgeGraphView: React.FC<KnowledgeGraphViewProps> = ({
  selectedNodeId,
  onSelectNode,
  nodeMasteryMap,
  mistakes,
  localQuestions,
  onPracticeNode,
  onOpenQuestionGenerator,
}) => {
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [edgeMode, setEdgeMode] = useState<EdgeFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const selectedNode = NODE_MAP[selectedNodeId] ?? KNOWLEDGE_NODES[0];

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

  // Search results dropdown across titles, subConcepts, formulas, keyDetails
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return KNOWLEDGE_NODES.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.subConcepts.some((sc) => sc.toLowerCase().includes(q)) ||
        n.formulas.some((f) => f.toLowerCase().includes(q)) ||
        SUBJECT_MAP[n.subject].label.includes(q)
    ).slice(0, 8);
  }, [searchQuery]);

  // Count active unmastered mistakes pointing to each node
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

  const visibleNodeIds = useMemo(() => {
    return new Set(
      KNOWLEDGE_NODES.filter((n) => {
        if (stageFilter !== 'all' && n.stage !== stageFilter) return false;
        if (subjectFilter !== 'all' && n.subject !== subjectFilter) return false;
        return true;
      }).map((n) => n.id)
    );
  }, [stageFilter, subjectFilter]);

  // Dynamic compact layout when filtering to a single subject; full swimlane grid otherwise
  const layoutData = useMemo(() => {
    if (subjectFilter === 'all') {
      const posMap: Record<string, { x: number; y: number }> = {};
      for (const n of KNOWLEDGE_NODES) {
        posMap[n.id] = { x: n.x, y: n.y };
      }
      return {
        positions: posMap,
        viewBoxHeight: 1495,
        isCompact: false,
      };
    }

    // Compact layout: show subject nodes + their direct connected neighbors neatly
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
      // Put selected subject nodes first, cross-linked neighbors below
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

    // Fill fallback coordinates for any hidden nodes
    for (const n of KNOWLEDGE_NODES) {
      if (!posMap[n.id]) posMap[n.id] = { x: n.x, y: n.y };
    }

    return {
      positions: posMap,
      viewBoxHeight: Math.max(460, 150 + maxRows * 82),
      isCompact: true,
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
    () => KNOWLEDGE_NODES.filter((n) => n.prerequisites.includes(selectedNode.id)),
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
      setAiError('网络请求异常，请检查本地服务连接。');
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

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Page Title & Filter Deck */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            中国 K12 全学科精细知识图谱
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            已收录 <strong className="tabular-nums text-slate-900">{KNOWLEDGE_NODES.length}</strong> 个核心学科知识节点，覆盖小初高 10 科公式定理、细节陷阱与跨科关联。点击任意节点可查看细节并单独找题入库。
          </p>
        </div>

        {/* Filter & Search Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Concept Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索公式/细节/知识点..."
              className="pl-8 pr-3 py-1.5 w-48 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {searchMatches.length > 0 && (
              <div className="absolute left-0 top-full mt-1 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1 max-h-72 overflow-y-auto">
                {searchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelectNode(m.id);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 text-xs flex flex-col gap-0.5"
                  >
                    <div className="font-semibold text-slate-900">{m.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {STAGE_MAP[m.stage].label} · {SUBJECT_MAP[m.subject].label} ·{' '}
                      {m.gradeLabel}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                stageFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全学段
            </button>
            {STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStageFilter(s.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  stageFilter === s.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <select
            aria-label="按学科筛选"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">全部学科 (10科 · {KNOWLEDGE_NODES.length}节点)</option>
            {SUBJECTS.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.label} ({KNOWLEDGE_NODES.filter((n) => n.subject === sub.id).length}节点)
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setEdgeMode('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                edgeMode === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全量连线
            </button>
            <button
              type="button"
              onClick={() => setEdgeMode('cross')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                edgeMode === 'cross'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              跨科融合
            </button>
            <button
              type="button"
              onClick={() => setEdgeMode('weak')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                edgeMode === 'weak'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              错题溯源链
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Stage: Left Interactive Graph (7/12) + Right Deep Inspector (5/12) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Graph Canvas */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-slate-400 inline-block" />
                前置进阶
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-teal-600 inline-block" />
                跨科关联
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-rose-600 inline-block" />
                错因链路
              </span>
              {layoutData.isCompact && (
                <button
                  type="button"
                  onClick={() => setSubjectFilter('all')}
                  className="text-blue-700 font-medium hover:underline"
                >
                  显示全科全景图
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="缩小图谱"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono tabular-nums text-slate-600">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="放大图谱"
                onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="重置缩放"
                onClick={() => setZoom(1)}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative overflow-auto bg-[#FAFBFC] max-h-[820px] min-h-[540px]">
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                width: `${100 / Math.min(1, zoom)}%`,
              }}
              className="transition-transform duration-150"
            >
              <svg
                viewBox={`0 0 1160 ${layoutData.viewBoxHeight}`}
                className="w-full h-auto min-w-[820px] select-none"
                role="img"
                aria-label="中国K12全学科精细知识图谱"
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
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1D4ED8" />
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

                {/* Three Stage Background Columns */}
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
                  <text x="34" y="40" fontSize="13" fontWeight="600" fill="#0F172A">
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
                  <text x="402" y="40" fontSize="13" fontWeight="600" fill="#0F172A">
                    初中承接层 · 7-9 年级
                  </text>

                  <rect
                    x="780"
                    y="16"
                    width="362"
                    height={layoutData.viewBoxHeight - 32}
                    rx="10"
                    fill="#FFFFFF"
                    stroke="#E2E8F0"
                  />
                  <text x="796" y="40" fontSize="13" fontWeight="600" fill="#0F172A">
                    高中综合与跨科层 · 10-12 年级
                  </text>
                </g>

                {/* Horizontal Subject Swimlane Guides (Full View Only) */}
                {!layoutData.isCompact && (
                  <g>
                    {SUBJECT_SWIMLANES.map((lane) => (
                      <g key={lane.label}>
                        <line
                          x1="24"
                          y1={lane.y}
                          x2="1136"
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

                {/* Edges */}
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
                      stroke = edge.type === 'cross' ? '#0F766E' : '#1D4ED8';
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

                {/* Nodes */}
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
                    const hasWeakness = Boolean(weakNodeStats[node.id]);
                    const qTotal =
                      (questionCountByNode[node.id]?.builtin ?? 0) +
                      (questionCountByNode[node.id]?.local ?? 0);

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
                        onClick={() => {
                          onSelectNode(node.id);
                          setAiInsight(null);
                          setAiError(null);
                        }}
                        className="cursor-pointer"
                        opacity={dimmed ? 0.45 : 1}
                      >
                        <rect
                          width={boxW}
                          height={boxH}
                          rx="8"
                          fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                          stroke={
                            isSelected
                              ? '#1D4ED8'
                              : hasWeakness
                              ? '#DC2626'
                              : '#CBD5E1'
                          }
                          strokeWidth={isSelected ? 2 : hasWeakness ? 1.5 : 1}
                        />
                        <circle cx="13" cy="15" r="3.5" fill={sub.colorHex} />
                        <text
                          x="22"
                          y="18"
                          fontSize="9.5"
                          fontWeight="600"
                          fill={sub.textHex}
                        >
                          {sub.label} · {node.gradeLabel}
                        </text>
                        <text
                          x={boxW - 9}
                          y="18"
                          textAnchor="end"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="600"
                          fill={
                            mastery < 65
                              ? '#DC2626'
                              : mastery < 80
                              ? '#D97706'
                              : '#059669'
                          }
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
                        {qTotal > 0 && (
                          <text
                            x={boxW - 9}
                            y="36"
                            textAnchor="end"
                            fontSize="9"
                            fontFamily="IBM Plex Mono, monospace"
                            fill="#64748B"
                          >
                            {qTotal}题
                          </text>
                        )}
                        {hasWeakness && (
                          <g transform={`translate(${boxW - 8}, -4)`}>
                            <circle r="6.5" fill="#DC2626" />
                            <text
                              textAnchor="middle"
                              y="3"
                              fontSize="8.5"
                              fontWeight="700"
                              fill="#FFFFFF"
                            >
                              !
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          </div>
        </div>

        {/* Right Zone: Deep Node Details, Formulas, Sub-concepts & Per-Node Question Generation */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          {/* Metadata Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span
                className="font-semibold"
                style={{ color: SUBJECT_MAP[selectedNode.subject].textHex }}
              >
                {SUBJECT_MAP[selectedNode.subject].label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{STAGE_MAP[selectedNode.stage].label}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedNode.gradeLabel}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-slate-600 tabular-nums">
                <Database className="w-3.5 h-3.5 text-blue-700" />
                内置 {selectedQStats.builtin} · 本地 {selectedQStats.local} 题
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  selectedMastery < 65
                    ? 'text-rose-600'
                    : selectedMastery < 80
                    ? 'text-amber-600'
                    : 'text-emerald-700'
                }`}
              >
                掌握 {selectedMastery}%
              </span>
            </div>
          </div>

          {/* Title & Description */}
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {selectedNode.title}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {selectedNode.description}
            </p>
          </div>

          {/* Action CTA Deck (Top priority for per-node practice & Doubao question gen!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenQuestionGenerator(selectedNode)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              为本知识点找题 / 出题
            </button>
            <button
              type="button"
              onClick={() => onPracticeNode(selectedNode)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <BookOpen className="w-4 h-4 text-blue-700 shrink-0" />
              做本知识点题目 ({selectedQStats.builtin + selectedQStats.local})
            </button>
          </div>

          {selectedWeakCount > 0 && (
            <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-900 leading-relaxed">
                当前有 <strong className="tabular-nums">{selectedWeakCount}</strong> 道未掌握错题回溯至本知识点，建议先看下方易错细节再做针对性刷题。
              </div>
            </div>
          )}

          {/* Sub-concepts Breakdown */}
          {selectedNode.subConcepts.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-700">
                细分知识点拆解
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.subConcepts.map((sc) => (
                  <span
                    key={sc}
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded-md"
                  >
                    {sc}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Formulas & Theorems List */}
          <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              核心公式、定理与答题法则
            </div>
            <ul className="space-y-1.5 text-xs font-mono text-slate-900 leading-relaxed">
              {(selectedNode.formulas.length > 0
                ? selectedNode.formulas
                : [selectedNode.coreFormulaOrRule]
              ).map((f, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="text-blue-700 font-semibold shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Key Details & Exam Traps */}
          {selectedNode.keyDetails.length > 0 && (
            <div className="p-3.5 bg-amber-50/60 border border-amber-200/80 rounded-lg space-y-1.5">
              <div className="text-xs font-semibold text-amber-950">
                细节要点与高频易错陷阱
              </div>
              <ul className="space-y-1.5 text-xs text-amber-950/90 leading-relaxed">
                {selectedNode.keyDetails.map((detail, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-amber-700 font-bold shrink-0">•</span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Vertical Progression Chain */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Layers className="w-3.5 h-3.5 text-blue-700" />
              同科纵向脉络（前置基石 → 后续进阶）
            </div>

            {selectedNode.prerequisites.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] text-slate-500">前置基础知识点：</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.prerequisites.map((preId) => {
                    const pre = NODE_MAP[preId];
                    if (!pre) return null;
                    return (
                      <button
                        key={preId}
                        type="button"
                        onClick={() => onSelectNode(preId)}
                        className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-md transition-colors text-left"
                      >
                        {SUBJECT_MAP[pre.subject].label} · {pre.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {downstreamNodes.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] text-slate-500">支撑的后续知识点：</div>
                <div className="flex flex-wrap gap-1.5">
                  {downstreamNodes.map((dn) => (
                    <button
                      key={dn.id}
                      type="button"
                      onClick={() => onSelectNode(dn.id)}
                      className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-md transition-colors text-left"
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
                  <GitBranch className="w-3.5 h-3.5 text-teal-700" />
                  跨学科知识关联
                </div>
                <button
                  type="button"
                  onClick={handleRequestAiInsight}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline disabled:opacity-50"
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
                    <li
                      key={link.targetId}
                      className="text-xs text-slate-600 leading-relaxed"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectNode(target.id)}
                        className="font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                      >
                        {SUBJECT_MAP[target.subject].label} · {target.title}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <div className="text-slate-500">{link.relation}</div>
                    </li>
                  );
                })}
                {incomingCrossLinks.map((inc) => (
                  <li
                    key={inc.source.id}
                    className="text-xs text-slate-600 leading-relaxed"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectNode(inc.source.id)}
                      className="font-medium text-teal-700 hover:underline inline-flex items-center gap-1"
                    >
                      {SUBJECT_MAP[inc.source.subject].label} · {inc.source.title}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <div className="text-slate-500">{inc.relation}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {aiInsight && (
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-slate-800 leading-relaxed">
              <div className="font-semibold text-blue-800 mb-1">
                跨学科融合学习策略
              </div>
              {aiInsight}
            </div>
          )}
          {aiError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
              {aiError}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
