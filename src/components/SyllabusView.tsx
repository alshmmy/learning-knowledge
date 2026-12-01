import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Layers } from 'lucide-react';
import { Question } from '../types/curriculum';
import {
  MATH_DOMAINS,
  MathDomain,
  PRIMARY_MATH_GRADE_BOOKS,
  PRIMARY_MATH_UNITS,
  SYLLABUS_SOURCE_NOTE,
  unitQuestionCount,
} from '../data/primaryMathSyllabus';

interface SyllabusViewProps {
  questions: Question[];
  onPracticeNode?: (nodeId: string) => void;
}

const DOMAIN_STYLE: Record<MathDomain, { dot: string; chip: string; bar: string }> = {
  数与代数: { dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-200', bar: 'bg-rose-500' },
  图形与几何: { dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-200', bar: 'bg-amber-500' },
  统计与概率: { dot: 'bg-yellow-500', chip: 'bg-yellow-50 text-yellow-700 ring-yellow-200', bar: 'bg-yellow-500' },
  综合与实践: { dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', bar: 'bg-emerald-500' },
};

export default function SyllabusView({ questions, onPracticeNode }: SyllabusViewProps) {
  const [activeDomain, setActiveDomain] = useState<MathDomain | '全部'>('全部');
  const [openBooks, setOpenBooks] = useState<Record<string, boolean>>(() => {
    // 默认展开一年级两册，其余收起，避免一屏塞满
    const init: Record<string, boolean> = {};
    PRIMARY_MATH_GRADE_BOOKS.forEach((b) => {
      init[b.gradeBook] = b.grade === 1;
    });
    return init;
  });

  const stats = useMemo(() => {
    const total = PRIMARY_MATH_UNITS.length;
    const withNode = PRIMARY_MATH_UNITS.filter((u) => u.nodeIds.length > 0).length;
    const coveredUnits = PRIMARY_MATH_UNITS.filter((u) => unitQuestionCount(u, questions) > 0).length;
    return { total, withNode, coveredUnits };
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
              教材目录 · 沪教版小学数学 1–6 年级
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              按教材原文的四大领域拆解：数与代数、图形与几何、统计与概率、综合与实践。点册次展开单元，
              每题量徽标显示该单元现在能练几道题。
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { k: '单元', v: stats.total },
              { k: '已接知识点', v: `${stats.withNode}/${stats.total}` },
              { k: '有题可练', v: stats.coveredUnits },
            ].map((s) => (
              <div key={s.k} className="rounded-xl bg-slate-50 px-3 py-2 min-w-[82px]">
                <div className="text-[11px] text-slate-500">{s.k}</div>
                <div className="text-base font-semibold tabular-nums text-slate-900">{s.v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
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
        </div>
      </header>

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
                  {open ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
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
                        <span className="mt-0.5 text-[11px] w-4 text-right tabular-nums text-slate-400">
                          {unit.order}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-block w-1.5 h-1.5 rounded-full ${DOMAIN_STYLE[unit.domain].dot}`}
                              title={unit.domain}
                            />
                            <span className="text-sm text-slate-800">{unit.title}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded ring-1 bg-slate-50 text-slate-500 ring-slate-200">
                              {unit.domain}
                            </span>
                          </div>
                          {unit.note && <div className="mt-0.5 text-[11px] text-slate-400">{unit.note}</div>}
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          {count > 0 ? (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
                              {count} 题
                            </span>
                          ) : (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 text-slate-400 ring-1 ring-slate-200">
                              {hasNode ? '待补题' : '未建知识点'}
                            </span>
                          )}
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

      <footer className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500 leading-relaxed">
        <div className="flex items-center gap-1.5 text-slate-700 font-medium mb-1">
          <Layers className="w-3.5 h-3.5" />
          口径说明
        </div>
        <p>{SYLLABUS_SOURCE_NOTE}</p>
        <p className="mt-1">
          标「未建知识点」的单元是知识图谱里还没有对应节点的部分，属于待补清单；标「待补题」的单元已有节点但题库暂时没有题（模板生成题已全部下线，现有 122 道人工题覆盖不到全部单元）。
        </p>
      </footer>
    </div>
  );
}
