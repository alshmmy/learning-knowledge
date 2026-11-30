import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  Compass,
  GitBranch,
  GraduationCap,
  Layers,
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
  onPracticeNode?: (node: KnowledgeNode) => void;
}

const STAGE_STYLE: Record<
  StageId,
  { accentText: string; dotBg: string; border: string; ring: string; soft: string }
> = {
  primary: {
    accentText: 'text-teal-700',
    dotBg: 'bg-teal-600',
    border: 'border-teal-200 hover:border-teal-400',
    ring: 'ring-teal-600/20',
    soft: 'bg-teal-50/70',
  },
  junior: {
    accentText: 'text-blue-700',
    dotBg: 'bg-blue-600',
    border: 'border-blue-200 hover:border-blue-400',
    ring: 'ring-blue-600/20',
    soft: 'bg-blue-50/70',
  },
  senior: {
    accentText: 'text-fuchsia-700',
    dotBg: 'bg-fuchsia-600',
    border: 'border-fuchsia-200 hover:border-fuchsia-400',
    ring: 'ring-fuchsia-600/20',
    soft: 'bg-fuchsia-50/70',
  },
};

const GRADES_BY_STAGE: Record<StageId, string[]> = {
  primary: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'],
  junior: ['六年级', '七年级', '八年级', '九年级'],
  senior: ['高一', '高二', '高三'],
};

const GRADE_CHAR: Record<string, string> = {
  一年级: '一',
  二年级: '二',
  三年级: '三',
  四年级: '四',
  五年级: '五',
  六年级: '六',
  七年级: '七',
  八年级: '八',
  九年级: '九',
};

function nodeMatchesGrade(node: KnowledgeNode, grade: string): boolean {
  if (grade === '全部') return true;
  const label = node.gradeLabel ?? '';
  if (grade.startsWith('高')) return label.includes(grade);
  const ch = GRADE_CHAR[grade];
  if (!ch) return true;
  return label.includes(ch);
}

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
  onPracticeNode,
}) => {
  // 三级导航：学段 → 年级 → 科目
  const [stage, setStage] = useState<StageId>('junior');
  const [grade, setGrade] = useState<string>('全部');
  const [subject, setSubject] = useState<SubjectId | 'all'>('math');

  const editionIncluded = (q: Question) =>
    !q.edition || q.edition === 'general' || q.edition === textbookEdition;

  const questionCountByNode = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of QUESTIONS) {
      if (!editionIncluded(q)) continue;
      map.set(q.knowledgeNodeId, (map.get(q.knowledgeNodeId) ?? 0) + 1);
    }
    for (const q of localQuestions) {
      map.set(q.knowledgeNodeId, (map.get(q.knowledgeNodeId) ?? 0) + 1);
    }
    return map;
  }, [localQuestions, textbookEdition]);

  const stageNodes = useMemo(
    () => KNOWLEDGE_NODES.filter((n) => n.stage === stage),
    [stage]
  );

  const stageCounts = useMemo(() => {
    const map: Record<StageId, { nodes: number; questions: number }> = {
      primary: { nodes: 0, questions: 0 },
      junior: { nodes: 0, questions: 0 },
      senior: { nodes: 0, questions: 0 },
    };
    for (const n of KNOWLEDGE_NODES) {
      map[n.stage].nodes += 1;
      map[n.stage].questions += questionCountByNode.get(n.id) ?? 0;
    }
    return map;
  }, [questionCountByNode]);

  const gradeCounts = useMemo(
    () =>
      GRADES_BY_STAGE[stage].map((g) => ({
        grade: g,
        nodes: stageNodes.filter((n) => nodeMatchesGrade(n, g)).length,
      })),
    [stage, stageNodes]
  );

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const n of stageNodes) {
      if (nodeMatchesGrade(n, grade)) set.add(n.subject);
    }
    return SUBJECTS.filter((s) => set.has(s.id));
  }, [stageNodes, grade]);

  // 选中的科目在当前年级覆盖不到时，自动回落到首个可用科目
  const effectiveSubject = useMemo<SubjectId | 'all'>(() => {
    if (subject !== 'all' && availableSubjects.some((s) => s.id === subject)) return subject;
    return (availableSubjects[0]?.id as SubjectId) ?? 'all';
  }, [subject, availableSubjects]);

  const scopedNodes = useMemo(
    () =>
      stageNodes.filter(
        (n) =>
          nodeMatchesGrade(n, grade) &&
          (effectiveSubject === 'all' || n.subject === effectiveSubject)
      ),
    [stageNodes, grade, effectiveSubject]
  );

  const stats = useMemo(() => {
    let edgeCount = 0;
    let masterySum = 0;
    let questionCount = 0;
    for (const n of scopedNodes) {
      edgeCount += n.prerequisites.length;
      masterySum += nodeMasteryMap[n.id] ?? n.baseMastery;
      questionCount += questionCountByNode.get(n.id) ?? 0;
    }
    return {
      nodeCount: scopedNodes.length,
      edgeCount,
      questionCount,
      avgMastery: scopedNodes.length > 0 ? Math.round(masterySum / scopedNodes.length) : 0,
    };
  }, [scopedNodes, nodeMasteryMap, questionCountByNode]);

  const unmasteredCount = useMemo(
    () => mistakes.filter((m) => m.status !== 'mastered').length,
    [mistakes]
  );

  const totalPracticed = useMemo(
    () => dailyProgress.reduce((sum, d) => sum + d.practicedCount, 0),
    [dailyProgress]
  );

  const style = STAGE_STYLE[stage];

  const subjectCounts = useMemo(() => {
    const map = new Map<string, { nodes: number; questions: number }>();
    for (const s of availableSubjects) map.set(s.id, { nodes: 0, questions: 0 });
    for (const n of stageNodes) {
      if (!nodeMatchesGrade(n, grade)) continue;
      const entry = map.get(n.subject);
      if (!entry) continue;
      entry.nodes += 1;
      entry.questions += questionCountByNode.get(n.id) ?? 0;
    }
    return map;
  }, [availableSubjects, stageNodes, grade, questionCountByNode]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* ── Hero：一句话价值主张 + 主入口 ── */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-teal-700 tracking-wide">
                {KNOWLEDGE_NODES.length} 个 K12 全科知识点 · 先修溯源引擎
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                {textbookEdition === 'shanghai' ? '上教版（沪教五四制）' : '全国通用'}
              </span>
              <button
                type="button"
                onClick={() => onChangeTextbookEdition('shanghai')}
                className="text-[11px] text-slate-400 hover:text-slate-700"
              >
                教材体系
              </button>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight leading-snug">
              做错一道题，沿着先修链找出真正卡住的基础知识点
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              按<strong className="text-slate-800">学段 → 年级 → 科目</strong>逐层进入，直接看到该范围的知识点、
              先修关系与配套题目数量，再决定是先诊断还是直接刷题。
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartDiagnosisAtNode(scopedNodes[0]?.id ?? 'jun_math_eq')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
              >
                <Target className="w-4 h-4" />
                开始自适应前置诊断
              </button>
              {onOpenQuestionScanner && (
                <button
                  type="button"
                  onClick={onOpenQuestionScanner}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-teal-800 text-sm font-medium transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  拍照 / 文档批量导题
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

          <div className="lg:col-span-5 grid grid-cols-3 gap-2.5">
            {[
              { step: '01', title: '选范围', desc: '学段 · 年级 · 科目' },
              { step: '02', title: '自适应答题', desc: '答错即回溯先修' },
              { step: '03', title: '定位根因', desc: '生成补漏路径' },
            ].map((item) => (
              <div
                key={item.step}
                className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1"
              >
                <span className="font-mono text-[11px] font-semibold text-teal-700">
                  {item.step}
                </span>
                <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                <div className="text-[11px] text-slate-500 leading-snug">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 三级导航主面板 ── */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-700" />
              按学段 → 年级 → 科目，逐层进入
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              选定范围后，下方只展示该范围内的知识点、先修关系与题目数量
            </p>
          </div>
          <button
            type="button"
            onClick={onGoReport}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            累计练 {totalPracticed} 题 · 待攻克错题 {unmasteredCount} 道 · 学情报告 →
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 第一级：学段 */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-slate-900 text-white text-[10px]">1</span>
              学段
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {STAGES.map((st) => {
                const s = STAGE_STYLE[st.id];
                const c = stageCounts[st.id];
                const active = st.id === stage;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setStage(st.id);
                      setGrade('全部');
                    }}
                    className={`text-left rounded-xl border p-3.5 transition-all ${
                      active
                        ? `border-transparent ring-2 ${s.ring} ${s.soft}`
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-semibold ${active ? s.accentText : 'text-slate-900'}`}>
                        {STAGE_MAP[st.id].label}
                      </span>
                      <span className={`w-2 h-2 rounded-sm ${s.dotBg}`} />
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">{STAGE_MAP[st.id].grades}</div>
                    <div className="text-[11px] text-slate-600 mt-2 tabular-nums">
                      {c.nodes} 知识点 · {c.questions.toLocaleString()} 题
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 第二级：年级 */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-slate-900 text-white text-[10px]">2</span>
              年级
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setGrade('全部')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  grade === '全部'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                全部年级
              </button>
              {gradeCounts.map((g) => {
                const active = grade === g.grade;
                const empty = g.nodes === 0;
                return (
                  <button
                    key={g.grade}
                    type="button"
                    disabled={empty}
                    onClick={() => setGrade(g.grade)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors tabular-nums ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : empty
                        ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {g.grade}
                    <span className={`ml-1 ${active ? 'text-white/70' : 'text-slate-400'}`}>
                      {g.nodes}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 第三级：科目 */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-slate-900 text-white text-[10px]">3</span>
              科目
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSubject('all')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  effectiveSubject === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                全部科目
              </button>
              {availableSubjects.map((s) => {
                const c = subjectCounts.get(s.id) ?? { nodes: 0, questions: 0 };
                const active = effectiveSubject === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubject(s.id as SubjectId)}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xs font-medium">{s.label}</span>
                    <span className={`ml-1.5 text-[11px] tabular-nums ${active ? 'text-white/70' : 'text-slate-400'}`}>
                      {c.nodes} 点 / {c.questions.toLocaleString()} 题
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 当前范围 KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {[
              { label: '知识点', value: `${stats.nodeCount}`, unit: '个', cls: 'text-slate-900' },
              { label: '配套题目', value: stats.questionCount.toLocaleString(), unit: '道', cls: 'text-teal-700' },
              { label: '先修关系边', value: `${stats.edgeCount}`, unit: '条', cls: 'text-slate-900' },
              { label: '平均掌握度', value: `${stats.avgMastery}%`, unit: '', cls: 'text-slate-900' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-slate-50/80 border border-slate-200/80 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">{k.label}</div>
                <div className={`text-xl font-bold mt-0.5 tabular-nums ${k.cls}`}>
                  {k.value}
                  {k.unit && <span className="text-[11px] font-normal text-slate-500 ml-1">{k.unit}</span>}
                </div>
              </div>
            ))}
          </div>

          {/* 第四级：知识点与题目 */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-slate-900 text-white text-[10px]">4</span>
                知识点与题目
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartStageDiagnosis(effectiveSubject, stage)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 transition-colors"
                >
                  <Compass className="w-3.5 h-3.5 text-teal-700" />
                  发起{STAGE_MAP[stage].label}整段诊断
                </button>
                <button
                  type="button"
                  onClick={onGoPractice}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
                >
                  进入题库刷题
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {scopedNodes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                该范围暂无可展示的知识点，换个年级或科目试试。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {scopedNodes.map((node) => {
                  const meta = getNodeTaxonomyMeta(node, textbookEdition);
                  const edGrade = getNodeEditionGradeLabel(node, textbookEdition);
                  const mastery = nodeMasteryMap[node.id] ?? node.baseMastery;
                  const qCount = questionCountByNode.get(node.id) ?? 0;
                  return (
                    <div
                      key={node.id}
                      className={`rounded-xl border p-3.5 bg-white flex flex-col justify-between gap-3 transition-colors ${style.border}`}
                    >
                      <div className="space-y-1">
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span className={style.accentText}>{SUBJECT_MAP[node.subject].label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{edGrade}</span>
                          <span aria-hidden="true">·</span>
                          <span>{meta.domain}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-1">
                          {node.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                          {node.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {qCount.toLocaleString()} 题 · 先修 {node.prerequisites.length} · 掌握 {mastery}%
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenGraphAtNode(node.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-teal-700 px-1.5 py-1 rounded hover:bg-teal-50 transition-colors"
                          >
                            <BookOpen className="w-3 h-3" />
                            图谱
                          </button>
                          {onPracticeNode && (
                            <button
                              type="button"
                              onClick={() => onPracticeNode(node)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-teal-700 px-1.5 py-1 rounded hover:bg-teal-50 transition-colors"
                            >
                              练习
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onStartDiagnosisAtNode(node.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 px-1.5 py-1 rounded bg-teal-50 hover:bg-teal-100 transition-colors"
                          >
                            <Target className="w-3 h-3" />
                            诊断
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 全科快捷入口 ── */}
      <section className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 flex items-center gap-1.5">
          <GraduationCap className="w-3.5 h-3.5 text-teal-700" />
          全科快速跳转
        </span>
        <button
          type="button"
          onClick={() => setSubject('all')}
          className="px-2.5 py-1 text-[11px] rounded-full bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
        >
          全科总览
        </button>
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              const firstStage = (STAGES.find((st) =>
                KNOWLEDGE_NODES.some((n) => n.stage === st.id && n.subject === s.id)
              )?.id ?? 'junior') as StageId;
              setStage(firstStage);
              setGrade('全部');
              setSubject(s.id as SubjectId);
            }}
            className={`px-2.5 py-1 text-[11px] rounded-full border transition-colors ${
              effectiveSubject === s.id
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onOpenGraphAtNode(scopedNodes[0]?.id ?? 'jun_math_eq')}
          className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
        >
          <GitBranch className="w-3.5 h-3.5 text-teal-700" />
          浏览局部知识图谱
        </button>
      </section>
    </div>
  );
};
