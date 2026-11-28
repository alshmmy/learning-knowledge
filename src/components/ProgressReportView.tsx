import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, FileDown, Loader2, Printer, TrendingUp } from 'lucide-react';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import {
  KNOWLEDGE_NODES,
  NODE_MAP,
  STAGE_MAP,
  STAGES,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import {
  DailyProgress,
  MistakeRecord,
  MistakeStatus,
  StageId,
  SubjectId,
} from '../types/curriculum';
import {
  getCorrectAnswerDisplay,
  getMistakeQuestion,
  getQuestionTypeLabel,
} from '../utils/questionEvaluator';

interface ProgressReportViewProps {
  nodeMasteryMap: Record<string, number>;
  mistakes: MistakeRecord[];
  dailyProgress: DailyProgress[];
  totalPracticed: number;
  onInspectNode: (nodeId: string) => void;
  onStartTargetedExam: () => void;
}

const STATUS_TEXT: Record<MistakeStatus, { label: string; cls: string }> = {
  unmastered: { label: '待攻克', cls: 'text-rose-700' },
  reviewing: { label: '巩固中', cls: 'text-amber-700' },
  mastered: { label: '已掌握', cls: 'text-emerald-700' },
};

export const ProgressReportView: React.FC<ProgressReportViewProps> = ({
  nodeMasteryMap,
  mistakes,
  dailyProgress,
  totalPracticed,
  onInspectNode,
  onStartTargetedExam,
}) => {
  const reportRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const overallMastery = useMemo(() => {
    const sum = KNOWLEDGE_NODES.reduce(
      (acc, n) => acc + (nodeMasteryMap[n.id] ?? n.baseMastery),
      0
    );
    return Math.round(sum / KNOWLEDGE_NODES.length);
  }, [nodeMasteryMap]);

  const stageStats = useMemo(() => {
    return STAGES.map((st) => {
      const nodes = KNOWLEDGE_NODES.filter((n) => n.stage === st.id);
      const avg = Math.round(
        nodes.reduce((acc, n) => acc + (nodeMasteryMap[n.id] ?? n.baseMastery), 0) /
          nodes.length
      );
      return { ...st, avg, count: nodes.length };
    });
  }, [nodeMasteryMap]);

  const subjectStats = useMemo(() => {
    return SUBJECTS.map((sub) => {
      const nodes = KNOWLEDGE_NODES.filter((n) => n.subject === sub.id);
      const avg =
        nodes.length > 0
          ? Math.round(
              nodes.reduce(
                (acc, n) => acc + (nodeMasteryMap[n.id] ?? n.baseMastery),
                0
              ) / nodes.length
            )
          : 0;
      const activeMistakes = mistakes.filter((m) => {
        if (m.status === 'mastered') return false;
        const fNode = NODE_MAP[m.linkedFoundationNodeId];
        return fNode?.subject === sub.id;
      }).length;
      return { ...sub, avg, nodeCount: nodes.length, activeMistakes };
    }).sort((a, b) => a.avg - b.avg);
  }, [nodeMasteryMap, mistakes]);

  const weakestNodes = useMemo(() => {
    return [...KNOWLEDGE_NODES]
      .map((n) => ({
        node: n,
        mastery: nodeMasteryMap[n.id] ?? n.baseMastery,
        linkedMistakes: mistakes.filter(
          (m) => m.status !== 'mastered' && m.linkedFoundationNodeId === n.id
        ).length,
      }))
      .sort((a, b) => a.mastery - b.mastery)
      .slice(0, 4);
  }, [nodeMasteryMap, mistakes]);

  const errorTypeDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of mistakes) {
      counts[m.errorType] = (counts[m.errorType] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [mistakes]);

  const unmasteredCount = mistakes.filter((m) => m.status === 'unmastered').length;
  const masteredMistakesCount = mistakes.filter((m) => m.status === 'mastered').length;
  const clearanceRate =
    mistakes.length > 0
      ? Math.round((masteredMistakesCount / mistakes.length) * 100)
      : 100;

  const chartData = useMemo(() => {
    const slice = dailyProgress.slice(-14);
    const w = 580;
    const h = 190;
    const padL = 36;
    const padR = 16;
    const padT = 18;
    const padB = 28;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const points = slice.map((d, idx) => {
      const x =
        slice.length > 1
          ? padL + (idx / (slice.length - 1)) * innerW
          : padL + innerW / 2;
      const rate =
        d.practicedCount > 0 ? Math.round((d.correctCount / d.practicedCount) * 100) : 0;
      const y = padT + innerH - (rate / 100) * innerH;
      const barH = Math.min(innerH * 0.45, d.mistakesCleared * 14);
      return { ...d, x, y, rate, barH };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
    return { w, h, padL, padT, padB, innerH, points, polyline };
  }, [dailyProgress]);

  const radarSubjects = useMemo(() => {
    const picked: SubjectId[] = [
      'math',
      'chinese',
      'english',
      'physics',
      'chemistry',
      'biology',
      'history',
      'geography',
    ];
    return picked.map((id) => subjectStats.find((s) => s.id === id)!).filter(Boolean);
  }, [subjectStats]);

  const radarGeometry = useMemo(() => {
    const cx = 150;
    const cy = 140;
    const r = 98;
    const count = radarSubjects.length;
    const axes = radarSubjects.map((sub, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const ax = cx + r * Math.cos(angle);
      const ay = cy + r * Math.sin(angle);
      const lx = cx + (r + 22) * Math.cos(angle);
      const ly = cy + (r + 22) * Math.sin(angle);
      const valR = (sub.avg / 100) * r;
      const vx = cx + valR * Math.cos(angle);
      const vy = cy + valR * Math.sin(angle);
      return { sub, ax, ay, lx, ly, vx, vy };
    });
    const polygonPoints = axes.map((a) => `${a.vx},${a.vy}`).join(' ');
    return { cx, cy, r, axes, polygonPoints };
  }, [radarSubjects]);

  const handleExportPdf = async () => {
    if (!reportRef.current || exportingPdf) return;
    setExportingPdf(true);
    setExportError(null);

    try {
      const target = reportRef.current;
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#F7F8FA',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableWidth = pageWidth - margin * 2;
      const usableHeight = pageHeight - margin * 2;
      const imgHeight = (canvas.height * usableWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = margin;

      pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
      heightLeft -= usableHeight;

      while (heightLeft > 0) {
        position = margin - (imgHeight - heightLeft);
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
        heightLeft -= usableHeight;
      }

      const today = new Date().toISOString().slice(0, 10);
      pdf.save(`脉络学研_学习进度与错题分析报告_${today}.pdf`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'PDF 生成失败，请改用打印功能另存为 PDF。';
      setExportError(`导出 PDF 失败：${message}`);
    } finally {
      setExportingPdf(false);
    }
  };

  const todayDisplay = new Date().toLocaleDateString('zh-CN');

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            个性化学习进度与知识掌握报告
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            实时汇总全学科知识点熟练度、14天练习趋势与完整错题溯源明细，支持一键导出 PDF 给家长或老师查阅。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            {exportingPdf ? '正在生成 PDF...' : '导出 PDF 报告（含错题分析）'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            打印
          </button>

          <button
            type="button"
            onClick={onStartTargetedExam}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            生成薄弱点提分卷
          </button>
        </div>
      </div>

      {exportError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 no-print">
          {exportError}
        </div>
      )}

      {/* Printable & PDF Exportable Report Container */}
      <div ref={reportRef} className="space-y-6">
        {/* Report Document Masthead */}
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-display text-lg font-bold text-slate-900">
              脉络学研 · K12 个性化学习进度与错题分析报告
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              适用对象：学生本人 / 家长 / 学科教师审阅 · 涵盖小学至高中全学科关联诊断
            </div>
          </div>
          <div className="text-xs font-mono text-slate-600 tabular-nums">
            报告生成日期：{todayDisplay}
          </div>
        </div>

        {/* 4-column Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">全学科综合掌握度</div>
            <div className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {overallMastery}%
            </div>
            <div className="mt-1 text-xs text-emerald-700">
              覆盖 {KNOWLEDGE_NODES.length} 个核心课标节点
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">累计练习题量</div>
            <div className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {totalPracticed} 题
            </div>
            <div className="mt-1 text-xs text-slate-500">
              近 14 天保持持续练习记录
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">当前待攻克错题</div>
            <div className="mt-2 font-display text-3xl font-bold text-rose-700 tabular-nums">
              {unmasteredCount} 题
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              历史错题清零率 {clearanceRate}%
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">三学段纵向贯通度</div>
            <div className="mt-2 flex items-baseline gap-2.5 text-sm font-mono font-semibold tabular-nums text-slate-900">
              {stageStats.map((st, idx) => (
                <React.Fragment key={st.id}>
                  <span>
                    {st.label.slice(0, 2)} {st.avg}%
                  </span>
                  {idx < stageStats.length - 1 && (
                    <span className="text-slate-300">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              小学筑基稳健，高中跨科待强化
            </div>
          </div>
        </div>

        {/* Charts Row: 14-day Trend + Subject Radar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-blue-700" />
                近 14 天练习正确率与错题清零趋势
              </h2>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-blue-700 inline-block" /> 正确率 (%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500/35 rounded-sm inline-block" /> 攻克错题数
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartData.w} ${chartData.h}`}
                className="w-full h-auto min-w-[460px]"
                role="img"
                aria-label="14天练习正确率与错题清零趋势图"
              >
                {[0, 25, 50, 75, 100].map((val) => {
                  const y =
                    chartData.padT +
                    chartData.innerH -
                    (val / 100) * chartData.innerH;
                  return (
                    <g key={val}>
                      <line
                        x1={chartData.padL}
                        y1={y}
                        x2={chartData.w - 16}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartData.padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#94A3B8"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {chartData.points.map((p) => (
                  <rect
                    key={`bar_${p.date}`}
                    x={p.x - 6}
                    y={chartData.padT + chartData.innerH - p.barH}
                    width="12"
                    height={p.barH}
                    rx="2"
                    fill="#10B981"
                    opacity="0.28"
                  />
                ))}

                <polyline
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  points={chartData.polyline}
                />

                {chartData.points.map((p, idx) => (
                  <g key={p.date}>
                    <circle cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2" />
                    {idx % 2 === 0 && (
                      <text
                        x={p.x}
                        y={chartData.h - 6}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#64748B"
                      >
                        {p.date}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between mb-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                主干学科掌握度雷达图
              </h2>
              <span className="text-xs text-slate-500">满分 100%</span>
            </div>

            <svg viewBox="0 0 300 280" className="w-full max-w-[300px] h-auto">
              {[25, 50, 75, 100].map((pct) => {
                const r = (pct / 100) * radarGeometry.r;
                const pts = radarGeometry.axes
                  .map((_, i) => {
                    const angle = (Math.PI * 2 * i) / radarGeometry.axes.length - Math.PI / 2;
                    return `${radarGeometry.cx + r * Math.cos(angle)},${
                      radarGeometry.cy + r * Math.sin(angle)
                    }`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={pct}
                    points={pts}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                );
              })}

              {radarGeometry.axes.map((a) => (
                <g key={a.sub.id}>
                  <line
                    x1={radarGeometry.cx}
                    y1={radarGeometry.cy}
                    x2={a.ax}
                    y2={a.ay}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x={a.lx}
                    y={a.ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#334155"
                  >
                    {a.sub.label}
                  </text>
                </g>
              ))}

              <polygon
                points={radarGeometry.polygonPoints}
                fill="#2563EB"
                fillOpacity="0.16"
                stroke="#1D4ED8"
                strokeWidth="2"
              />
              {radarGeometry.axes.map((a) => (
                <circle
                  key={`pt_${a.sub.id}`}
                  cx={a.vx}
                  cy={a.vy}
                  r="3.5"
                  fill="#1D4ED8"
                />
              ))}
            </svg>
          </div>
        </div>

        {/* All 10 Subjects Breakdown + Weak Nodes & Error Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              全 10 科知识掌握度明细
            </h2>
            <div className="space-y-3">
              {subjectStats.map((sub) => (
                <div key={sub.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{sub.label}</span>
                      <span className="text-slate-400">
                        {sub.nodeCount} 个核心节点
                        {sub.activeMistakes > 0 ? ` · ${sub.activeMistakes} 题待攻克` : ''}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        sub.avg < 65
                          ? 'text-rose-700'
                          : sub.avg < 80
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {sub.avg}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${sub.avg}%`,
                        backgroundColor: sub.colorHex,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                急需补漏的前置与薄弱知识点
              </h2>
              <div className="divide-y divide-slate-100">
                {weakestNodes.map(({ node, mastery, linkedMistakes }) => (
                  <div
                    key={node.id}
                    className="py-3 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs text-slate-500">
                        {STAGE_MAP[node.stage as StageId].label} · {SUBJECT_MAP[node.subject].label} ·{' '}
                        {node.gradeLabel}
                        {linkedMistakes > 0 ? ` · 关联 ${linkedMistakes} 道待攻克错题` : ''}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {node.title}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold text-rose-700 tabular-nums">
                        {mastery}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectNode(node.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors no-print"
                      >
                        查看脉络
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900">
                高频错因类型分布
              </h2>
              {errorTypeDistribution.length === 0 ? (
                <p className="text-xs text-slate-500">暂无错因统计数据。</p>
              ) : (
                <ul className="space-y-2.5">
                  {errorTypeDistribution.map(([type, count]) => (
                    <li
                      key={type}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="text-slate-800 font-medium">{type}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        出现 {count} 次
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Full Mistake Analysis Section (Included in PDF for Parents & Teachers) */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                错题诊断分析明细（供家长与教师审阅）
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                完整记录错题原题、学生误解答案、标准答案、溯源基础知识点及复盘笔记，导出 PDF 时自动随报告一并生成。
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              共 {mistakes.length} 条记录
            </span>
          </div>

          {mistakes.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              当前暂无错题记录。
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {mistakes.map((m, idx) => {
                const q = getMistakeQuestion(m);
                if (!q) return null;
                const foundation = NODE_MAP[m.linkedFoundationNodeId];
                const st = STATUS_TEXT[m.status];

                return (
                  <div key={m.id} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-500">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span
                          className="font-semibold"
                          style={{ color: SUBJECT_MAP[q.subject].textHex }}
                        >
                          {SUBJECT_MAP[q.subject].label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{STAGE_MAP[q.stage].label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.gradeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getQuestionTypeLabel(q.type)}</span>
                      </div>
                      <span className={`font-semibold ${st.cls}`}>
                        {st.label}（重练 {m.retryCount} 次 / 连对 {m.consecutiveCorrect} 次）
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900">{q.title}</div>
                    <p className="text-xs text-slate-700 leading-relaxed">{q.stem}</p>
                    {m.photoDataUrl && m.photoDataUrl.startsWith('data:image/') && (
                      <img
                        src={m.photoDataUrl}
                        alt="错题照片"
                        className="max-h-36 rounded border border-slate-200 object-contain bg-slate-50"
                      />
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200/70 rounded-lg p-3.5">
                      <div>
                        <span className="text-slate-500">学生错解：</span>
                        <span className="font-medium text-rose-700">{m.userAnswerDisplay}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">标准答案：</span>
                        <span className="font-medium text-emerald-700">
                          {getCorrectAnswerDisplay(q)}
                        </span>
                      </div>
                      <div className="md:col-span-2">
                        <span className="text-slate-500">问题点与错误剖析：</span>
                        <span className="font-semibold text-slate-900">{m.errorType}</span>
                        <span className="text-slate-700"> — {m.errorPoint}</span>
                      </div>
                      {foundation && (
                        <div className="md:col-span-2">
                          <span className="text-slate-500">溯源基础知识点：</span>
                          <span className="font-medium text-blue-800">
                            {STAGE_MAP[foundation.stage].label} ·{' '}
                            {SUBJECT_MAP[foundation.subject].label} · {foundation.title}
                          </span>
                          <span className="text-slate-600">（{m.rootCauseReason}）</span>
                        </div>
                      )}
                      {m.personalNote && (
                        <div className="md:col-span-2 text-slate-600">
                          <span className="text-slate-500">学生复盘笔记：</span>
                          {m.personalNote}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
