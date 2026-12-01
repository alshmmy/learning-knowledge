import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import {
  Question,
  QuestionType,
  StudentAnswerValue,
} from '../types/curriculum';
import {
  evaluateQuestionAnswer,
  getCorrectAnswerDisplay,
  isAnswerProvided,
} from '../utils/questionEvaluator';

const TYPE_ORDER: QuestionType[] = ['choice', 'multi_choice', 'judge', 'fill_blank'];
const TYPE_CN: Record<QuestionType, string> = {
  choice: '单项选择题',
  multi_choice: '多项选择题',
  judge: '判断题',
  fill_blank: '填空题',
};
const TYPE_ORDER_CN = ['一', '二', '三', '四', '五'];

const DIFFICULTY_CHIP: Record<string, string> = {
  基础: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  进阶: 'bg-amber-50 text-amber-700 ring-amber-200',
  压轴: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export interface PaperRunnerProps {
  title: string;
  questions: Question[];
  /** 交卷后逐题回传，用于写错题本与答题历史 */
  onRecordAttempt: (payload: {
    question: Question;
    answer: StudentAnswerValue;
  }) => unknown;
  /** 错题重新组卷：跳转错题组卷页 */
  onStartMistakeExam?: () => void;
  /** 再来一套新卷 */
  onRebuild?: () => void;
  onExit?: () => void;
}

interface GradedItem {
  question: Question;
  answer: StudentAnswerValue | undefined;
  isCorrect: boolean;
  answered: boolean;
  correctDisplay: string;
  userDisplay: string;
}

export const PaperRunner: React.FC<PaperRunnerProps> = ({
  title,
  questions,
  onRecordAttempt,
  onStartMistakeExam,
  onRebuild,
  onExit,
}) => {
  const [answers, setAnswers] = useState<Record<string, StudentAnswerValue>>({});
  const [graded, setGraded] = useState<GradedItem[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sections = useMemo(() => {
    return TYPE_ORDER.map((type) => ({
      type,
      list: questions.filter((q) => q.type === type),
    })).filter((s) => s.list.length > 0);
  }, [questions]);

  // 连续编号：单选 1..3 → 多选接着编号，像真实试卷
  const numbering = useMemo(() => {
    const map: Record<string, number> = {};
    let n = 0;
    for (const s of sections) {
      for (const q of s.list) {
        n += 1;
        map[q.id] = n;
      }
    }
    return map;
  }, [sections]);

  const answeredCount = questions.filter((q) => isAnswerProvided(q, answers[q.id])).length;

  const setAnswer = (q: Question, value: StudentAnswerValue) => {
    if (graded) return;
    setAnswers((prev) => ({ ...prev, [q.id]: value }));
  };

  const handleMultiToggle = (q: Question, idx: number) => {
    if (graded) return;
    const current = Array.isArray(answers[q.id]) ? (answers[q.id] as number[]) : [];
    const next = current.includes(idx)
      ? current.filter((i) => i !== idx)
      : [...current, idx].sort((a, b) => a - b);
    setAnswer(q, next);
  };

  const handleSubmit = () => {
    if (graded || submitting) return;
    setSubmitting(true);
    const items: GradedItem[] = questions.map((q) => {
      const answer = answers[q.id];
      const answered = isAnswerProvided(q, answer);
      const res = evaluateQuestionAnswer(q, answer);
      return {
        question: q,
        answer: answer as StudentAnswerValue,
        isCorrect: answered && res.isCorrect,
        answered,
        correctDisplay: res.correctAnswerDisplay ?? getCorrectAnswerDisplay(q),
        userDisplay: answered ? res.userAnswerDisplay : '未作答',
      };
    });
    setGraded(items);
    // 逐题写入答题历史；作答过的题若答错会自动进错题本
    for (const item of items) {
      if (!item.answered) continue;
      onRecordAttempt({ question: item.question, answer: item.answer as StudentAnswerValue });
    }
    setSubmitting(false);
  };

  const score = graded ? graded.filter((g) => g.isCorrect).length : 0;
  const total = questions.length;
  const wrongItems = graded?.filter((g) => !g.isCorrect) ?? [];

  return (
    <div className="space-y-4">
      {/* 卷头 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <FileText className="w-3.5 h-3.5" />
              整卷模式 · 全部题目一次呈现，做完再交卷
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">
              共 {total} 题 · {sections.length} 类题型
              {!graded ? ` · 已作答 ${answeredCount}/${total}` : ` · 得分 ${score}/${total}`}
            </p>
          </div>

          {!graded ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              交卷批改
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {onStartMistakeExam && wrongItems.length > 0 && (
                <button
                  type="button"
                  onClick={onStartMistakeExam}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
                >
                  错题已入错题库（{wrongItems.length} 道）· 去组一套新卷
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {onRebuild && (
                <button
                  type="button"
                  onClick={onRebuild}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-4 h-4" />
                  再出一套
                </button>
              )}
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-xl px-3 py-2.5 text-sm text-slate-500 hover:text-slate-800"
                >
                  退出整卷
                </button>
              )}
            </div>
          )}
        </div>

        {graded && (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
              <div className="text-[11px] text-emerald-700">答对</div>
              <div className="text-lg font-bold text-emerald-800 tabular-nums">{score} 题</div>
            </div>
            <div className="rounded-xl bg-rose-50 px-4 py-3 ring-1 ring-rose-200">
              <div className="text-[11px] text-rose-700">答错 / 未作答</div>
              <div className="text-lg font-bold text-rose-800 tabular-nums">{total - score} 题</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200">
              <div className="text-[11px] text-slate-500">正确率</div>
              <div className="text-lg font-bold text-slate-800 tabular-nums">
                {total > 0 ? Math.round((score / total) * 100) : 0}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 卷面 */}
      {sections.map((section, sIdx) => (
        <section key={section.type} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              {TYPE_ORDER_CN[sIdx]}、{TYPE_CN[section.type]}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">{section.list.length} 题</span>
          </div>

          <ol className="divide-y divide-slate-100">
            {section.list.map((q) => {
              const no = numbering[q.id];
              const item = graded?.find((g) => g.question.id === q.id);
              const isCorrect = item?.isCorrect;
              const answered = isAnswerProvided(q, answers[q.id]);
              return (
                <li key={q.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-6 text-right text-sm font-semibold text-slate-400 tabular-nums">{no}.</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm text-slate-800 leading-relaxed">{q.stem}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ring-1 ${DIFFICULTY_CHIP[q.difficulty] ?? 'bg-slate-50 text-slate-500 ring-slate-200'}`}>
                          {q.difficulty}
                        </span>
                      </div>

                      {/* 选项 / 输入 */}
                      {(q.type === 'choice' || q.type === 'judge') && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {(q.type === 'judge' ? ['正确', '错误'] : q.options ?? []).map((opt, idx) => {
                            const chosen =
                              q.type === 'judge'
                                ? answers[q.id] === (idx === 0)
                                : answers[q.id] === idx;
                            const correctIdx =
                              q.type === 'judge'
                                ? q.correctJudge
                                : q.correctIndex;
                            const showCorrect = graded && (q.type === 'judge' ? idx === 0 === correctIdx : idx === correctIdx);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setAnswer(q, q.type === 'judge' ? idx === 0 : idx)
                                }
                                disabled={Boolean(graded)}
                                className={`px-3 py-1.5 rounded-lg text-sm ring-1 transition text-left ${
                                  showCorrect
                                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-300'
                                    : chosen && graded && !isCorrect
                                    ? 'bg-rose-50 text-rose-800 ring-rose-300'
                                    : chosen
                                    ? 'bg-slate-900 text-white ring-slate-900'
                                    : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {q.type === 'judge' ? opt : `${String.fromCharCode(65 + idx)}. ${opt}`}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'multi_choice' && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {(q.options ?? []).map((opt, idx) => {
                            const chosen = Array.isArray(answers[q.id]) && (answers[q.id] as number[]).includes(idx);
                            const isCorrectOpt = graded && (q.correctIndices ?? []).includes(idx);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleMultiToggle(q, idx)}
                                disabled={Boolean(graded)}
                                className={`px-3 py-1.5 rounded-lg text-sm ring-1 transition text-left ${
                                  isCorrectOpt
                                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-300'
                                    : chosen && graded && !isCorrect
                                    ? 'bg-rose-50 text-rose-800 ring-rose-300'
                                    : chosen
                                    ? 'bg-slate-900 text-white ring-slate-900'
                                    : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {`${String.fromCharCode(65 + idx)}. ${opt}`}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'fill_blank' && (
                        <div className="mt-2.5">
                          <input
                            type="text"
                            value={(answers[q.id] as string) ?? ''}
                            onChange={(e) => setAnswer(q, e.target.value)}
                            disabled={Boolean(graded)}
                            placeholder={q.blankPlaceholder ?? '填写答案'}
                            className="w-full sm:w-80 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:bg-slate-50"
                          />
                          {q.blankUnit && <span className="ml-2 text-xs text-slate-500">{q.blankUnit}</span>}
                        </div>
                      )}

                      {!graded && !answered && (
                        <div className="mt-1.5 text-[11px] text-slate-400">未作答（交卷后计为错）</div>
                      )}

                      {graded && item && (
                        <div
                          className={`mt-2.5 rounded-xl px-3 py-2.5 ring-1 ${
                            item.isCorrect ? 'bg-emerald-50 ring-emerald-200' : 'bg-rose-50 ring-rose-200'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {item.isCorrect ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">回答正确</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                <span className="text-rose-700">{item.answered ? '回答错误' : '未作答'}</span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-700">
                            你的答案：<span className="font-medium">{item.userDisplay}</span>
                            {!item.isCorrect && (
                              <>
                                <span className="mx-2 text-slate-400">|</span>
                                正确答案：<span className="font-medium text-emerald-700">{item.correctDisplay}</span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-600 leading-relaxed">{q.analysis}</div>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {!graded && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-sm text-slate-600 flex items-center gap-2">
            {answeredCount < total ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-500" />
                还有 {total - answeredCount} 题未作答，交卷后计为错
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                全部作答完成，可以交卷
              </>
            )}
          </div>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Send className="w-4 h-4" />
            交卷批改
          </button>
        </div>
      )}
    </div>
  );
};

export default PaperRunner;
