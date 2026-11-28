import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Database,
  ExternalLink,
  Loader2,
  Play,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { STAGE_MAP, SUBJECT_MAP } from '../data/k12Subjects';
import { AiProviderId, KnowledgeNode, Question, QuestionType } from '../types/curriculum';
import {
  buildDoubaoFindQuestionsPrompt,
  parseDoubaoQuestionsText,
  QuestionTypePref,
} from '../utils/doubaoQuestionParser';
import { getCorrectAnswerDisplay, getQuestionTypeLabel } from '../utils/questionEvaluator';

interface DoubaoQuestionModalProps {
  isOpen: boolean;
  node: KnowledgeNode | null;
  existingLocalCount: number;
  onClose: () => void;
  onSaveQuestionsToLocalDb: (questions: Question[]) => Promise<void>;
  onStartPracticeNode: (node: KnowledgeNode, firstQuestionId?: string) => void;
}

export const DoubaoQuestionModal: React.FC<DoubaoQuestionModalProps> = ({
  isOpen,
  node,
  existingLocalCount,
  onClose,
  onSaveQuestionsToLocalDb,
  onStartPracticeNode,
}) => {
  const [mode, setMode] = useState<'web' | 'api'>('web');
  const [count, setCount] = useState<number>(3);
  const [typePref, setTypePref] = useState<QuestionTypePref>('mixed');
  const [difficulty, setDifficulty] = useState<'基础' | '进阶' | '压轴'>('进阶');

  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [rawReply, setRawReply] = useState('');
  const [savedBatch, setSavedBatch] = useState<Question[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [apiProvider, setApiProvider] = useState<AiProviderId>('doubao');
  const [apiLoading, setApiLoading] = useState(false);

  const promptText = useMemo(() => {
    if (!node) return '';
    return buildDoubaoFindQuestionsPrompt(node, count, typePref, difficulty);
  }, [node, count, typePref, difficulty]);

  if (!isOpen || !node) return null;

  const sub = SUBJECT_MAP[node.subject];
  const stg = STAGE_MAP[node.stage];

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 3000);
    } catch {
      setStatusError('剪贴板受限，请直接手动选中上方指令复制。');
    }
  };

  const handleParseAndSaveFromWeb = async () => {
    if (!rawReply.trim()) {
      setStatusError('请先将网页版豆包回复的题目整段粘贴到输入框中。');
      return;
    }
    setStatusError(null);
    setSaving(true);
    try {
      const parsed = parseDoubaoQuestionsText(rawReply, node, difficulty);
      if (parsed.length === 0) {
        setStatusError(
          '未识别出有效题目结构，请确保包含题干及“【答案】...”或“A./B./C./D.”选项格式。'
        );
        return;
      }
      await onSaveQuestionsToLocalDb(parsed);
      setSavedBatch(parsed);
      setRawReply('');
    } catch {
      setStatusError('写入设备本地数据库时出现异常，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const handleApiGenerate = async () => {
    setApiLoading(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/ai/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: apiProvider,
          nodeTitle: node.title,
          stageLabel: stg.label,
          subjectLabel: sub.label,
          gradeLabel: node.gradeLabel,
          formulas: node.formulas,
          keyDetails: node.keyDetails,
          count,
          typePref,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data.error || '站内 AI 出题请求失败');
        return;
      }
      const list = Array.isArray(data.questions) ? data.questions : [];
      const nowIso = new Date().toISOString();
      const mapped: Question[] = list.map((item: Record<string, unknown>, idx: number) => {
        const qType = (['choice', 'multi_choice', 'fill_blank', 'judge'].includes(
          String(item.type)
        )
          ? String(item.type)
          : 'choice') as QuestionType;
        return {
          id: `q_ai_${Date.now()}_${idx}`,
          type: qType,
          stage: node.stage,
          gradeLabel: node.gradeLabel,
          subject: node.subject,
          knowledgeNodeId: node.id,
          title: String(item.title || `${node.title} AI出题 #${idx + 1}`),
          stem: String(item.stem || ''),
          options: Array.isArray(item.options) ? item.options.map(String) : undefined,
          correctIndex: typeof item.correctIndex === 'number' ? item.correctIndex : 0,
          correctIndices: Array.isArray(item.correctIndices)
            ? item.correctIndices.map(Number)
            : undefined,
          correctJudge:
            typeof item.correctJudge === 'boolean' ? item.correctJudge : undefined,
          correctAnswers: Array.isArray(item.correctAnswers)
            ? item.correctAnswers.map(String)
            : undefined,
          difficulty,
          analysis: String(item.analysis || node.coreFormulaOrRule),
          defaultDiagnostic: {
            problemType: `${node.title}专项失误`,
            errorPoint: String(item.errorPoint || node.keyDetails[0] || '注意审题细节'),
            rootCauseNodeId: node.id,
            rootCauseReason: `关联核心知识点：${node.title}`,
          },
          extensionQuestionIds: [],
          source: 'doubao',
          createdAt: nowIso,
        };
      });

      if (mapped.length === 0) {
        setStatusError('未返回有效题目，请切换到「豆包网页版找题」模式。');
        return;
      }
      await onSaveQuestionsToLocalDb(mapped);
      setSavedBatch(mapped);
    } catch {
      setStatusError('请求异常，建议直接切换「豆包网页版找题（免配置）」使用。');
    } finally {
      setApiLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="知识点专项出题与豆包找题入库"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold" style={{ color: sub.textHex }}>
                {sub.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{stg.label}</span>
              <span aria-hidden="true">·</span>
              <span>{node.gradeLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-blue-700 font-medium tabular-nums">
                <Database className="w-3 h-3" />
                设备本地库已存 {existingLocalCount} 题
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              围绕「{node.title}」专项出题 · 豆包网找题入库
            </h2>
          </div>
          <button
            type="button"
            aria-label="关闭窗口"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Config Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                找题 / 出题数量
              </label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value={2}>2 题（快速检测）</option>
                <option value={3}>3 题（标准过关）</option>
                <option value={5}>5 题（专项刷透）</option>
                <option value={8}>8 题（高频强化）</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                题型偏好
              </label>
              <select
                value={typePref}
                onChange={(e) => setTypePref(e.target.value as QuestionTypePref)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="mixed">混合题型（单选/多选/填空/判断）</option>
                <option value="choice">单选题</option>
                <option value="multi_choice">多选题</option>
                <option value="fill_blank">填空题</option>
                <option value="judge">判断题</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                题目难度
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as '基础' | '进阶' | '压轴')
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="基础">基础巩固</option>
                <option value="进阶">进阶提升</option>
                <option value="压轴">压轴拔高</option>
              </select>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('web');
                setStatusError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'web'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              豆包网页版找题（免密钥直接用）
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('api');
                setStatusError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'api'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              站内 AI 自动出题（需配置 API 密钥）
            </button>
          </div>

          {mode === 'web' ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    第 1 步：一键复制带公式与细节要求的找题指令，打开豆包网页版发给它
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">已复制</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        <span>仅复制指令</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={5}
                  value={promptText}
                  className="w-full px-3 py-2 text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg leading-relaxed"
                />
                <a
                  href="https://www.doubao.com/chat/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleCopyPrompt}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  <span>复制找题指令并打开「豆包网页版」</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                {copiedPrompt && (
                  <div className="text-xs text-emerald-700 font-medium">
                    ✓ 已复制！在豆包网页版输入框按 Ctrl+V 发送即可得到结构化真题，然后复制它的回复粘到第 2 步。
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-800">
                  第 2 步：把豆包找到的题目整段粘贴到下面，自动解析并存入你设备的本地数据库
                </label>
                <textarea
                  rows={6}
                  value={rawReply}
                  onChange={(e) => setRawReply(e.target.value)}
                  placeholder="把网页版豆包生成的 === 第1题 === ... 整段复制粘贴到这里（支持一次粘贴多道题）..."
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
                />
                <button
                  type="button"
                  disabled={saving || !rawReply.trim()}
                  onClick={handleParseAndSaveFromWeb}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                  自动解析题目并存入设备本地数据库
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  选择服务端已配置的大模型：
                </span>
                <select
                  value={apiProvider}
                  onChange={(e) => setApiProvider(e.target.value as AiProviderId)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="doubao">豆包 Doubao</option>
                  <option value="deepseek">DeepSeek</option>
                  <option value="qwen">通义千问</option>
                  <option value="kimi">Kimi</option>
                </select>
              </div>
              <button
                type="button"
                disabled={apiLoading}
                onClick={handleApiGenerate}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
              >
                {apiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {apiLoading ? '正在生成并写入本地库...' : '一键出题并存入本地数据库'}
              </button>
            </div>
          )}

          {statusError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              {statusError}
            </div>
          )}

          {/* Saved Batch Confirmation */}
          {savedBatch.length > 0 && (
            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  已成功将 {savedBatch.length} 道新题存入设备本地数据库（IndexedDB）！做错时将自动记入错题库。
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPracticeNode(node, savedBatch[0]?.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  立即开始作答这批题目
                </button>
              </div>
              <ul className="space-y-2 text-xs">
                {savedBatch.map((q, idx) => (
                  <li
                    key={q.id}
                    className="p-2.5 bg-white border border-emerald-100 rounded-lg space-y-1"
                  >
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {idx + 1}. [{getQuestionTypeLabel(q.type)}] {q.title}
                      </span>
                      <span className="text-emerald-700 font-medium">
                        答案：{getCorrectAnswerDisplay(q)}
                      </span>
                    </div>
                    <div className="text-slate-700 line-clamp-2">{q.stem}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
