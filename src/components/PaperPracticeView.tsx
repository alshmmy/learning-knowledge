import React, { useMemo, useState } from 'react';
import { FilePlus2, Layers, Sparkles } from 'lucide-react';
import {
  Question,
  QuestionType,
  StageId,
  StudentAnswerValue,
  SubjectId,
} from '../types/curriculum';
import { STAGE_MAP, STAGES, SUBJECT_MAP, SUBJECTS } from '../data/k12Curriculum';
import PaperRunner from './PaperRunner';

interface PaperPracticeViewProps {
  questions: Question[];
  onRecordAttempt: (payload: {
    question: Question;
    answer: StudentAnswerValue;
  }) => unknown;
  onStartMistakeExam?: () => void;
}

const TYPE_QUOTA: Record<QuestionType, number> = {
  choice: 0.45,
  multi_choice: 0.15,
  judge: 0.1,
  fill_blank: 0.3,
};

const SIZE_OPTIONS = [10, 15, 20, 25];

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** 按题型配额抽题；某题型不够时用其他题型补足，保证卷子题量完整 */
function buildPaperQuestions(pool: Question[], size: number): Question[] {
  const picked: Question[] = [];
  const used = new Set<string>();
  const byType: Record<string, Question[]> = {};
  for (const q of pool) {
    byType[q.type] = byType[q.type] ?? [];
    byType[q.type].push(q);
  }
  (Object.keys(byType) as QuestionType[]).forEach((t) => {
    byType[t] = shuffle(byType[t]);
  });

  (Object.keys(TYPE_QUOTA) as QuestionType[]).forEach((type) => {
    const want = Math.round(size * TYPE_QUOTA[type]);
    const candidates = byType[type] ?? [];
    for (const q of candidates) {
      if (picked.length >= size) break;
      if (picked.filter((p) => p.type === type).length >= want) break;
      if (used.has(q.id)) continue;
      picked.push(q);
      used.add(q.id);
    }
  });

  if (picked.length < size) {
    for (const q of shuffle(pool)) {
      if (picked.length >= size) break;
      if (used.has(q.id)) continue;
      picked.push(q);
      used.add(q.id);
    }
  }

  // 按题型顺序整理，卷面更接近真实试卷
  const order: QuestionType[] = ['choice', 'multi_choice', 'judge', 'fill_blank'];
  return picked.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
}

export const PaperPracticeView: React.FC<PaperPracticeViewProps> = ({
  questions,
  onRecordAttempt,
  onStartMistakeExam,
}) => {
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('math');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | '基础' | '进阶' | '压轴'>('all');
  const [size, setSize] = useState<number>(10);
  const [paper, setPaper] = useState<{ title: string; questions: Question[]; seed: number } | null>(null);

  const pool = useMemo(() => {
    return questions.filter((q) => {
      if (stageFilter !== 'all' && q.stage !== stageFilter) return false;
      if (subjectFilter !== 'all' && q.subject !== subjectFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [questions, stageFilter, subjectFilter, difficultyFilter]);

  const availableStages = STAGES;
  const availableSubjects =
    stageFilter === 'all' ? SUBJECTS : SUBJECTS.filter((s) => s.stages.includes(stageFilter));

  const distribute = () => {
    const stageLabel = stageFilter === 'all' ? '全学段' : STAGE_MAP[stageFilter].label;
    const subjectLabel = subjectFilter === 'all' ? '全科' : SUBJECT_MAP[subjectFilter].label;
    const actualSize = Math.min(size, pool.length);
    if (actualSize === 0) return;
    setPaper({
      title: `整卷练习 · ${stageLabel} ${subjectLabel} · ${actualSize} 题`,
      questions: buildPaperQuestions(pool, actualSize),
      seed: Date.now(),
    });
  };

  if (paper) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6">
        <PaperRunner
          key={paper.seed}
          title={paper.title}
          questions={paper.questions}
          onRecordAttempt={onRecordAttempt}
          onStartMistakeExam={onStartMistakeExam}
          onRebuild={() => {
            const actualSize = Math.min(size, pool.length);
            if (actualSize === 0) return;
            const stageLabel = stageFilter === 'all' ? '全学段' : STAGE_MAP[stageFilter].label;
            const subjectLabel = subjectFilter === 'all' ? '全科' : SUBJECT_MAP[subjectFilter].label;
            setPaper({
              title: `整卷练习 · ${stageLabel} ${subjectLabel} · ${actualSize} 题`,
              questions: buildPaperQuestions(pool, actualSize),
              seed: Date.now(),
            });
          }}
          onExit={() => setPaper(null)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="rounded-2xl border border-slate-200 bg-white p-5">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Layers className="w-5 h-5 text-slate-500" />
          整卷练习 · 一套卷子做完再批改
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          先把所有题型一次摆出来（单选、多选、判断、填空），全做完再交卷；答错的题自动进错题库，之后可用错题库再组一套卷。
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">学段</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs ring-1 ${
                  stageFilter === 'all' ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'
                }`}
              >
                全部
              </button>
              {availableStages.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStageFilter(st.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs ring-1 ${
                    stageFilter === st.id ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'
                  }`}
                >
                  {st.label.replace('阶段', '')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">科目</div>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value as SubjectId | 'all')}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
            >
              <option value="all">全部科目</option>
              {availableSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">难度</div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', '基础', '进阶', '压轴'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs ring-1 ${
                    difficultyFilter === d ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'
                  }`}
                >
                  {d === 'all' ? '全部' : d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">题量</div>
            <div className="flex flex-wrap gap-1.5">
              {SIZE_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSize(n)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs ring-1 tabular-nums ${
                    size === n ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200'
                  }`}
                >
                  {n} 题
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-sm text-slate-600">
            当前可抽题池 <span className="font-semibold tabular-nums text-slate-900">{pool.length}</span> 道
            {pool.length > 0 && pool.length < size && (
              <span className="ml-2 text-amber-700">题量不足 {size} 题，将按实际题量出卷</span>
            )}
          </div>
          <button
            type="button"
            onClick={distribute}
            disabled={pool.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            <FilePlus2 className="w-4 h-4" />
            出一整套卷
          </button>
        </div>
      </header>

      {pool.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          当前筛选条件下没有题目，换一个学段或科目试试。
        </div>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Sparkles className="w-4 h-4 text-amber-500" />
            这套卷会怎么出
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            <li>· 题型按比例分配：单选约 45%、多选约 15%、判断约 10%、填空约 30%，某题型不够时用其他题型补足。</li>
            <li>· 交卷后按知识点逐题判分，错题自动写入错题库并记录错因。</li>
            <li>· 交卷后可一键跳到「错题组卷」，用本次错题再组一套。</li>
          </ul>
        </section>
      )}
    </div>
  );
};

export default PaperPracticeView;
