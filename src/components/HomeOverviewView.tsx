import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  Compass,
  GitBranch,
  Target,
} from 'lucide-react';
import {
  KNOWLEDGE_NODES,
  QUESTIONS,
  STAGE_MAP,
  STAGES,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import { getNodeEditionGradeLabel, getNodeTaxonomyMeta } from '../data/taxonomyMetadata';
import {
  DailyProgress,
  KnowledgeNode,
  MistakeRecord,
  Question,
  StageId,
  SubjectId,
  TextbookEdition,
} from '../types/curriculum';

interface HomeOverviewViewProps {
  nodeMasteryMap: Record<string, number>;
  mistakes: MistakeRecord[];
  localQuestions: Question[];
  dailyProgress: DailyProgress[];
  textbookEdition: TextbookEdition;
  onChangeTextbookEdition: (ed: TextbookEdition) => void;
  onOpenGraphAtNode: (nodeId: string) => void;
  onStartDiagnosisAtNode: (nodeId: string) => void;
  onStartStageDiagnosis: (subject: SubjectId | 'all', stage: StageId) => void;
  onGoPractice: () => void;
  onGoReport: () => void;
  onOpenQuestionScanner?: () => void;
}

const STAGE_STYLE: Record<
  StageId,
  { accentText: string; dotBg: string; border: string; badgeText: string }
> = {
  primary: {
    accentText: 'text-teal-700',
    dotBg: 'bg-teal-600',
    border: 'border-teal-200 hover:border-teal-400',
    badgeText: '小学 · 青绿底座',
  },
  junior: {
    accentText: 'text-blue-700',
    dotBg: 'bg-blue-600',
    border: 'border-blue-200 hover:border-blue-400',
    badgeText: '初中 · 蔚蓝进阶',
  },
  senior: {
    accentText: 'text-fuchsia-700',
    dotBg: 'bg-fuchsia-600',
    border: 'border-fuchsia-200 hover:border-fuchsia-400',
    badgeText: '高中 · 品红高阶',
  },
};

export const HomeOverviewView: React.FC<HomeOverviewViewProps> = ({
  nodeMasteryMap,
  mistakes,
  localQuestions,
  dailyProgress,
  textbookEdition,
  onChangeTextbookEdition,
  onOpenGraphAtNode,
  onStartDiagnosisAtNode,
  onStartStageDiagnosis,
  onGoPractice,
  onGoReport,
  onOpenQuestionScanner,
}) => {
  const [activeSubject, setActiveSubject] = useState<SubjectId | 'all'>('math');

  const stats = useMemo(() => {
    const filteredNodes =
      activeSubject === 'all'
        ? KNOWLEDGE_NODES
        : KNOWLEDGE_NODES.filter((n) => n.subject === activeSubject);
    const filteredNodeIds = new Set(filteredNodes.map((n) => n.id));

    let edgeCount = 0;
    let masterySum = 0;
    for (const n of filteredNodes) {
      edgeCount += n.prerequisites.length;
      masterySum += nodeMasteryMap[n.id] ?? n.baseMastery;
    }

    let questionCount = 0;
    for (const q of QUESTIONS) {
      if (!filteredNodeIds.has(q.knowledgeNodeId)) continue;
      if (q.edition === textbookEdition || q.edition === 'general' || !q.edition) {
        questionCount += 1;
      }
    }
    for (const q of localQuestions) {
      if (filteredNodeIds.has(q.knowledgeNodeId)) questionCount += 1;
    }

    return {
      nodeCount: filteredNodes.length,
      edgeCount,
      questionCount,
      avgMastery:
        filteredNodes.length > 0
          ? Math.round(masterySum / filteredNodes.length)
          : 0,
      nodes: filteredNodes,
    };
  }, [activeSubject, localQuestions, nodeMasteryMap, textbookEdition]);

  const unmasteredCount = useMemo(
    () => mistakes.filter((m) => m.status !== 'mastered').length,
    [mistakes]
  );

  const totalPracticed = useMemo(
    () => dailyProgress.reduce((sum, d) => sum + d.practicedCount, 0),
    [dailyProgress]
  );

  const groupedByStage = useMemo(() => {
    const map: Record<StageId, KnowledgeNode[]> = {
      primary: [],
      junior: [],
      senior: [],
    };
    for (const n of stats.nodes) {
      map[n.stage].push(n);
    }
    return map;
  }, [stats.nodes]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Hero + Three-Step Diagnostic Flow */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-teal-700 tracking-wide">
                学脉通 · {KNOWLEDGE_NODES.length} 个 K12 全科知识点与先修溯源引擎
              </div>
              <div
                role="group"
                aria-label="教材版本切换"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                <button
                  type="button"
                  onClick={() => onChangeTextbookEdition('shanghai')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    textbookEdition === 'shanghai'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  上教版（沪教五四制）
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTextbookEdition('renjiao')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    textbookEdition === 'renjiao'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  人教版（统编六三制）
                </button>
              </div>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance leading-snug">
              做错一道题，沿着先修链精准找出真正卡住的基础知识点
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              全面拆分并对齐<strong>上教版（沪教五四制）</strong>与<strong>人教版（统编六三制）</strong>两套教材体系，覆盖 {KNOWLEDGE_NODES.length} 个精细知识点与 {(QUESTIONS.length + localQuestions.length).toLocaleString()} 道梯度题库，支持拍照/PDF自动识题转电子题入库与错题溯源。
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  onStartDiagnosisAtNode(stats.nodes[0]?.id ?? 'sen_math_deriv')
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
              >
                <Target className="w-4 h-4" />
                开始自适应前置诊断
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenGraphAtNode(stats.nodes[0]?.id ?? 'sen_math_deriv')
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors"
              >
                <GitBranch className="w-4 h-4 text-teal-700" />
                浏览局部知识图谱
              </button>
              {onOpenQuestionScanner && (
                <button
                  type="button"
                  onClick={onOpenQuestionScanner}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-teal-800 text-sm font-medium transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  拍照 / Word·PDF 批量导题
                </button>
              )}
              <button
                type="button"
                onClick={onGoPractice}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                题库刷题
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3-Step Workflow */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-3">
            {[
              {
                step: '01',
                title: '选定目标知识点或整册范围',
                desc: '支持高中导数、初中方程或整册课本切入，无需从头刷题海。',
              },
              {
                step: '02',
                title: '自适应先修回溯答题',
                desc: '答对稳步确认；一旦答错，立即沿先修边回溯初中、小学前置点。',
              },
              {
                step: '03',
                title: '输出根因定位图与补漏路径',
                desc: '生成红框根因拓扑图、拓扑序学习清单及长图报告，错题自动归档。',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80"
              >
                <span className="font-mono text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-md px-2 py-1 shrink-0 tabular-nums">
                  {item.step}
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subject Switcher + Dynamic 4 KPI Strip */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveSubject('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeSubject === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全科总览
            </button>
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSubject(s.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeSubject === s.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onGoReport}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            累计练 {totalPracticed} 题 · 待攻克错题 {unmasteredCount} 道 · 查看学情报告 →
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">当前学科知识点</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats.nodeCount}
              <span className="text-xs font-normal text-slate-500 ml-1">个</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">有向先修关系边</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats.edgeCount}
              <span className="text-xs font-normal text-slate-500 ml-1">条</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">配套题库容量</div>
            <div className="text-2xl font-bold text-teal-700 mt-1 tabular-nums">
              {stats.questionCount.toLocaleString()}
              <span className="text-xs font-normal text-slate-500 ml-1">道</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">当前平均掌握度</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {stats.avgMastery}%
            </div>
          </div>
        </div>
      </section>

      {/* Stage & Grade/Book Entry Grid (cn-math-taxonomy signature layout) */}
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {activeSubject === 'all'
                ? '全学科分学段知识脉络入口'
                : `${SUBJECT_MAP[activeSubject].label}：小学至高中知识与诊断入口`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              点击任意知识点卡片查看局部先修图谱与课标要求，或点击各学段「整段筛查」一键发起前置诊断
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {STAGES.map((stage) => {
            const list = groupedByStage[stage.id];
            if (list.length === 0) return null;
            const style = STAGE_STYLE[stage.id];

            return (
              <div
                key={stage.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-sm ${style.dotBg}`} />
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {STAGE_MAP[stage.id].label}（{STAGE_MAP[stage.id].grades}）
                    </h3>
                    <span className="text-xs text-slate-400">·</span>
                    <span className={`text-xs font-medium ${style.accentText}`}>
                      {list.length} 个核心知识点
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onStartStageDiagnosis(activeSubject, stage.id)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5 text-teal-700" />
                    发起{stage.label}整段诊断
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {list.map((node) => {
                    const meta = getNodeTaxonomyMeta(node, textbookEdition);
                    const edGrade = getNodeEditionGradeLabel(node, textbookEdition);
                    const mastery = nodeMasteryMap[node.id] ?? node.baseMastery;
                    return (
                      <div
                        key={node.id}
                        className={`rounded-xl border p-4 bg-white transition-colors flex flex-col justify-between gap-3 ${style.border}`}
                      >
                        <div className="space-y-1.5">
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                            <span>{SUBJECT_MAP[node.subject].label}</span>
                            <span aria-hidden="true">·</span>
                            <span>{edGrade}</span>
                            <span aria-hidden="true">·</span>
                            <span>{meta.domain}</span>
                          </div>
                          <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                            {node.title}
                          </h4>
                          <p className="text-[11px] text-teal-800/80 line-clamp-1">
                            {meta.chapter}
                          </p>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {node.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <span className="text-xs text-slate-500 tabular-nums">
                            先修 {node.prerequisites.length} · 掌握 {mastery}%
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenGraphAtNode(node.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-teal-700 px-2 py-1 rounded hover:bg-teal-50 transition-colors"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              图谱
                            </button>
                            <button
                              type="button"
                              onClick={() => onStartDiagnosisAtNode(node.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 px-2 py-1 rounded bg-teal-50 hover:bg-teal-100 transition-colors"
                            >
                              诊断
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
