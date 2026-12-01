import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Layers, Sparkles } from 'lucide-react';
import { Question } from '../types/curriculum';
import {
  MATH_DOMAINS,
  MathDomain,
  PRIMARY_MATH_GRADE_BOOKS,
  PRIMARY_MATH_UNITS,
  SYLLABUS_SOURCE_NOTE,
  unitQuestionCount,
} from '../data/primaryMathSyllabus';
import {
  JUNIOR_ADDED_CHAPTERS,
  JUNIOR_LEGACY_ONLY,
  JUNIOR_MATH_BOOKS,
  JUNIOR_MATH_CHAPTERS,
  JUNIOR_SOURCE_NOTE,
} from '../data/juniorMathSyllabus';

interface SyllabusViewProps {
  questions: Question[];
  onPracticeNode?: (nodeId: string) => void;
}

type Stage = 'primary' | 'junior';

const DOMAIN_STYLE: Record<MathDomain, { dot: string; chip: string; bar: string }> = {
  数与代数: { dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-200', bar: 'bg-rose-500' },
  图形与几何: { dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-200', bar: 'bg-amber-500' },
  统计与概率: { dot: 'bg-yellow-500', chip: 'bg-yellow-50 text-yellow-700 ring-yellow-200', bar: 'bg-yellow-500' },
  综合与实践: { dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', bar: 'bg-emerald-500' },
};

function countByNodes(nodeIds: string[], questions: Question[]): number {
  if (nodeIds.length === 0) return 0;
  return questions.filter((q) => nodeIds.includes(q.knowledgeNodeId)).length;
}

function Badge({ count, hasNode }: { count: number; hasNode: boolean }) {
  if (count > 0) {
    return (
      <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
        {count} 题
      </span>
    );
  }
  return (
    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 text-slate-400 ring-1 ring-slate-200">
      {hasNode ? '待补题' : '未建知识点'}
    </span>
  );
}

export default function SyllabusView({ questions, onPracticeNode }: SyllabusViewProps) {
  const [stage, setStage] = useState<Stage>('primary');
  const [activeDomain, setActiveDomain] = useState<MathDomain | '全部'>('全部');
  const [openBooks, setOpenBooks] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    PRIMARY_MATH_GRADE_BOOKS.forEach((b) => {
      init[b.gradeBook] = b.grade === 1;
    });
    return init;
  });
  const [openJunior, setOpenJunior] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    JUNIOR_MATH_BOOKS.forEach((b) => {
      init[b.gradeBook] = b.grade === 6;
    });
    return init;
  });

  const primaryStats = useMemo(() => {
    const total = PRIMARY_MATH_UNITS.length;
    const withNode = PRIMARY_MATH_UNITS.filter((u) => u.nodeIds.length > 0).length;
    const coveredUnits = PRIMARY_MATH_UNITS.filter((u) => unitQuestionCount(u, questions) > 0).length;
    return { total, withNode, coveredUnits };
  }, [questions]);

  const juniorStats = useMemo(() => {
    const total = JUNIOR_MATH_CHAPTERS.length;
    const withNode = JUNIOR_MATH_CHAPTERS.filter((c) => c.nodeIds.length > 0).length;
    const covered = JUNIOR_MATH_CHAPTERS.filter((c) => countByNodes(c.nodeIds, questions) > 0).length;
    return { total, withNode, covered };
  }, [questions]);

  const groups = useMemo(
    () =>
      PRIMARY_MATH_GRADE_BOOKS.map((b) => ({
        ...b,
        units: b.units.filter((u) => activeDomain === '全部' || u.domain === activeDomain),
      })).filter((b) => b.units.length > 0),
    [activeDomain]
  );

  const domainCounts = useMemo(
    () =>
      MATH_DOMAINS.map((d) => ({
        domain: d,
        count: PRIMARY_MATH_UNITS.filter((u) => u.domain === d).length,
      })),
    []
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-slate-500" />
              教材目录 · 沪教版数学
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {stage === 'primary'
                ? '小学数学按教材原文的四大领域拆解：数与代数、图形与几何、统计与概率、综合与实践。'
                : '初中数学按新教材 33 章排列，并与旧教材 28 章逐册对照；新增章节单独标出。'}
              题量徽标表示该单元/章节现在能练几道题。
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {(stage === 'primary'
              ? [
                  { k: '单元', v: primaryStats.total },
                  { k: '已接知识点', v: `${primaryStats.withNode}/${primaryStats.total}` },
                  { k: '有题可练', v: primaryStats.coveredUnits },
                ]
              : [
                  { k: '新教材章节', v: juniorStats.total },
                  { k: '已接知识点', v: `${juniorStats.withNode}/${juniorStats.total}` },
                  { k: '有题可练', v: juniorStats.covered },
                ]
            ).map((s) => (
              <div key={s.k} className="rounded-xl bg-slate-50 px-3 py-2 min-w-[82px]">
                <div className="text-[11px] text-slate-500">{s.k}</div>
                <div className="text-base font-semibold tabular-nums text-slate-900">{s.v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 items-center">
          {(
            [
              { id: 'primary', label: '小学（1–6 年级）' },
              { id: 'junior', label: '初中（六–九年级）' },
            ] as { id: Stage; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStage(s.id)}
              className={`px-3 py-1.5 rounded-lg text-sm ring-1 transition ${
                stage === s.id
                  ? 'bg-slate-900 text-white ring-slate-900'
                  : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {s.label}
            </button>
          ))}
          {stage === 'primary' && (
            <>
              <span className="w-px h-5 bg-slate-200 mx-1" />
              <button
                type="button"
                onClick={() => setActiveDomain('全部')}
                className={`px-3 py-1.5 rounded-lg text-sm ring-1 transition ${
                  activeDomain === '全部'
                    ? 'bg-slate-900 text-white ring-slate-900'
                    : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                全部领域
              </button>
              {domainCounts.map((d) => (
                <button
                  key={d.domain}
                  type="button"
                  onClick={() => setActiveDomain(d.domain)}
                  className={`px-3 py-1.5 rounded-lg text-sm ring-1 transition ${
                    activeDomain === d.domain
                      ? 'bg-slate-900 text-white ring-slate-900'
                      : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className={`inline-block w-2 h-2 rounded-full mr-1.5 align-middle ${DOMAIN_STYLE[d.domain].dot}`} />
                  {d.domain}
                  <span className="ml-1.5 text-xs opacity-70 tabular-nums">{d.count}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </header>

      {stage === 'primary' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => {
            const open = openBooks[group.gradeBook];
            return (
              <section key={group.gradeBook} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenBooks((p) => ({ ...p, [group.gradeBook]: !open }))}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition"
                >
                  <div className="flex items-center gap-2">
                    {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    <span className="font-semibold text-slate-900">{group.gradeBook}</span>
                    <span className="text-xs text-slate-500 tabular-nums">{group.units.length} 个单元</span>
                  </div>
                  <span className="text-xs text-slate-400">
                    沪教版 · {group.grade} 年级 · {group.term}学期
                  </span>
                </button>

                {open && (
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {group.units.map((unit) => {
                      const count = unitQuestionCount(unit, questions);
                      const hasNode = unit.nodeIds.length > 0;
                      return (
                        <li key={unit.id} className="px-4 py-2.5 flex items-start gap-3 hover:bg-slate-50/70">
                          <span className="mt-0.5 text-[11px] w-4 text-right tabular-nums text-slate-400">{unit.order}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`inline-block w-1.5 h-1.5 rounded-full ${DOMAIN_STYLE[unit.domain].dot}`} title={unit.domain} />
                              <span className="text-sm text-slate-800">{unit.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded ring-1 bg-slate-50 text-slate-500 ring-slate-200">{unit.domain}</span>
                            </div>
                            {unit.note && <div className="mt-0.5 text-[11px] text-slate-400">{unit.note}</div>}
                          </div>
                          <div className="shrink-0 flex items-center gap-2">
                            <Badge count={count} hasNode={hasNode} />
                            {hasNode && count > 0 && onPracticeNode && (
                              <button
                                type="button"
                                onClick={() => onPracticeNode(unit.nodeIds[0])}
                                className="text-[11px] text-blue-700 hover:underline"
                              >
                                练这单元
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {stage === 'junior' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {JUNIOR_MATH_BOOKS.map((book) => {
            const open = openJunior[book.gradeBook];
            return (
              <section key={book.gradeBook} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenJunior((p) => ({ ...p, [book.gradeBook]: !open }))}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition"
                >
                  <div className="flex items-center gap-2">
                    {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    <span className="font-semibold text-slate-900">{book.gradeBook}</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      新 {book.chapters.length} 章
                      {book.legacyChapters.length > 0 && ` · 旧 ${book.legacyChapters.length} 章`}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">沪教版初中 · {book.term}学期</span>
                </button>

                {open && (
                  <div className="border-t border-slate-100 grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-semibold text-rose-600">新教材（33 章体系）</div>
                      <ul className="space-y-0.5">
                        {book.chapters.map((c) => {
                          const count = countByNodes(c.nodeIds, questions);
                          return (
                            <li key={c.no} className="px-2 py-1.5 rounded hover:bg-slate-50 flex items-center gap-2">
                              <span className="text-[11px] w-5 text-right tabular-nums text-slate-400">{c.no}</span>
                              <span className="text-sm text-slate-800 flex-1 min-w-0">{c.title}</span>
                              {c.added && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 ring-1 ring-amber-200 whitespace-nowrap">
                                  新增
                                </span>
                              )}
                              <Badge count={count} hasNode={c.nodeIds.length > 0} />
                              {count > 0 && onPracticeNode && (
                                <button
                                  type="button"
                                  onClick={() => onPracticeNode(c.nodeIds[0])}
                                  className="text-[11px] text-blue-700 hover:underline whitespace-nowrap"
                                >
                                  练
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-semibold text-slate-500">旧教材（28 章体系）</div>
                      {book.legacyChapters.length === 0 ? (
                        <div className="px-2 py-3 text-xs text-slate-400">旧教材在本册没有单列章节</div>
                      ) : (
                        <ul className="space-y-0.5">
                          {book.legacyChapters.map((c) => (
                            <li key={c.no} className="px-2 py-1.5 rounded flex items-center gap-2 hover:bg-slate-50">
                              <span className="text-[11px] w-5 text-right tabular-nums text-slate-400">{c.no}</span>
                              <span className={`text-sm flex-1 min-w-0 ${c.legacyOnly ? 'text-slate-400 line-through decoration-slate-300' : 'text-slate-700'}`}>
                                {c.title}
                              </span>
                              {c.legacyOnly && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 ring-1 ring-slate-200 whitespace-nowrap">
                                  旧版独有
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {stage === 'junior' && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
            <Sparkles className="w-4 h-4" />
            新教材新增章节 {JUNIOR_ADDED_CHAPTERS.length} 个
          </div>
          <ul className="mt-2 grid sm:grid-cols-2 gap-1.5 text-sm text-slate-700">
            {JUNIOR_ADDED_CHAPTERS.map((c) => {
              const book = JUNIOR_MATH_BOOKS.find((b) => b.chapters.some((x) => x.no === c.no));
              return (
                <li key={c.no} className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 tabular-nums">第 {c.no} 章</span>
                  <span>{c.title}</span>
                  <span className="text-[11px] text-slate-500">{book?.gradeBook}</span>
                </li>
              );
            })}
          </ul>
          {JUNIOR_LEGACY_ONLY.length > 0 && (
            <>
              <div className="mt-3 text-sm font-semibold text-slate-700">
                旧教材独有（新教材不再单列）{JUNIOR_LEGACY_ONLY.length} 个
              </div>
              <ul className="mt-1.5 grid sm:grid-cols-2 gap-1.5 text-sm text-slate-600">
                {JUNIOR_LEGACY_ONLY.map((c) => (
                  <li key={`${c.gradeBook}-${c.no}`} className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">{c.gradeBook}</span>
                    <span>{c.title}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <footer className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500 leading-relaxed">
        <div className="flex items-center gap-1.5 text-slate-700 font-medium mb-1">
          <Layers className="w-3.5 h-3.5" />
          口径说明
        </div>
        <p>{stage === 'primary' ? SYLLABUS_SOURCE_NOTE : JUNIOR_SOURCE_NOTE}</p>
        <p className="mt-1">
          标「未建知识点」表示知识图谱里还没有对应节点，属于待补清单；标「待补题」表示已有节点但题库暂时没有题（模板生成题已全部下线，现有 122 道人工题覆盖不到全部单元/章节）。
        </p>
      </footer>
    </div>
  );
}
