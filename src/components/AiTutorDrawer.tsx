import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  ClipboardCopy,
  ExternalLink,
  Loader2,
  Save,
  Send,
  X,
} from 'lucide-react';
import { AiProviderId } from '../types/curriculum';

export interface AiTutorContext {
  mistakeId?: string;
  title: string;
  stageLabel: string;
  subjectLabel: string;
  stem: string;
  userAnswer?: string;
  correctAnswer?: string;
  errorType?: string;
  foundationTitle?: string;
  photoDataUrl?: string;
}

interface ProviderStatus {
  id: AiProviderId;
  label: string;
  configured: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  providerLabel?: string;
}

interface AiTutorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  context: AiTutorContext | null;
  onSaveDoubaoReply?: (mistakeId: string, replyText: string) => void;
}

const WEB_AI_LINKS = [
  { name: '豆包网页版', url: 'https://www.doubao.com/chat/', primary: true },
  { name: 'DeepSeek 网页版', url: 'https://chat.deepseek.com/', primary: false },
  { name: 'Kimi 网页版', url: 'https://kimi.moonshot.cn/', primary: false },
  { name: '通义千问网页版', url: 'https://www.tongyi.com/', primary: false },
];

const QUICK_PROMPTS = [
  '这道题的思维卡点和突破口在哪里？',
  '它关联的前置基础知识点我该怎么补漏？',
  '请帮我出 1 道同类型的变式巩固题（附答案）。',
];

export const AiTutorDrawer: React.FC<AiTutorDrawerProps> = ({
  isOpen,
  onClose,
  context,
  onSaveDoubaoReply,
}) => {
  const [mode, setMode] = useState<'web' | 'api'>('web');
  const [provider, setProvider] = useState<AiProviderId>('doubao');
  const [providers, setProviders] = useState<ProviderStatus[]>([
    { id: 'doubao', label: '豆包 Doubao（火山方舟）', configured: false },
    { id: 'qwen', label: '通义千问 Qwen（阿里云）', configured: false },
    { id: 'deepseek', label: 'DeepSeek（深度求索）', configured: false },
    { id: 'kimi', label: 'Kimi（月之暗面）', configured: false },
  ]);

  // Web Doubao bridge state
  const [customPrompt, setCustomPrompt] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [pastedReply, setPastedReply] = useState('');
  const [replySaved, setReplySaved] = useState(false);

  // Server API chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultPromptText = useMemo(() => {
    if (!context) return '';
    return [
      `我正在学习中国K12【${context.stageLabel} · ${context.subjectLabel}】，遇到一道错题，请帮我像老师一样清晰讲解：`,
      `题目名称：${context.title}`,
      `题目内容：${context.stem}`,
      context.userAnswer ? `我的错误作答：${context.userAnswer}` : '',
      context.correctAnswer ? `参考标准答案：${context.correctAnswer}` : '',
      context.errorType ? `初步问题点：${context.errorType}` : '',
      context.foundationTitle ? `关联基础知识点：${context.foundationTitle}` : '',
      `请分三步回答我：\n1. 我错在哪里（具体卡点）\n2. 这道题涉及哪些中小学前置基础知识点\n3. 再出1道同类型变式题让我巩固（附简明答案）`,
    ]
      .filter(Boolean)
      .join('\n');
  }, [context]);

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      setMode('web');
      return;
    }
    fetch('/api/ai/providers')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.providers)) {
          const list = data.providers as ProviderStatus[];
          setProviders(list);
          const firstReady = list.find((p) => p.configured && p.id !== 'gemini');
          if (firstReady) {
            setProvider(firstReady.id);
            setMode('api');
          } else {
            setMode('web');
          }
        }
      })
      .catch(() => {
        setMode('web');
      });
  }, [isOpen]);

  useEffect(() => {
    setCustomPrompt(defaultPromptText);
    setCopiedPrompt(false);
    setPastedReply('');
    setReplySaved(false);
    setMessages([]);
    setError(null);
  }, [defaultPromptText]);

  if (!isOpen || !context) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(customPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 3000);
    } catch {
      // Clipboard fallback: user can still copy manually from textarea
    }
  };

  const handleSaveReplyToNote = () => {
    if (!pastedReply.trim()) return;
    if (context.mistakeId && onSaveDoubaoReply) {
      onSaveDoubaoReply(context.mistakeId, pastedReply.trim());
      setReplySaved(true);
      window.setTimeout(() => setReplySaved(false), 3000);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const nextHistory: ChatMessage[] = [
      ...messages,
      { role: 'user', content: trimmed },
    ];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          context,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI 问答请求失败');
      } else {
        setMessages([
          ...nextHistory,
          {
            role: 'assistant',
            content: data.reply,
            providerLabel: data.providerLabel,
          },
        ]);
      }
    } catch {
      setError('网络请求异常，请确认后端服务正常运行。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="豆包 AI 错题答疑助教"
    >
      <div className="bg-white w-full max-w-lg h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-700" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                豆包 AI 错题答疑联动
              </h2>
              <p className="text-[11px] text-slate-500">
                默认免密钥直连「网页版豆包」，复制问题即可粘贴提问
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭 AI 问答"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full">
            <button
              type="button"
              onClick={() => setMode('web')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'web'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              网页版豆包（免配置直接用）
            </button>
            <button
              type="button"
              onClick={() => setMode('api')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'api'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              站内直连模式（需API密钥）
            </button>
          </div>
        </div>

        {/* Question Context Summary */}
        <div className="px-5 py-3 bg-blue-50/50 border-b border-blue-100 text-xs space-y-1.5">
          <div className="font-semibold text-blue-900">
            当前题目：{context.stageLabel} · {context.subjectLabel} · {context.title}
          </div>
          <div className="text-slate-700 line-clamp-2">{context.stem}</div>
          {context.photoDataUrl && context.photoDataUrl.startsWith('data:image/') && (
            <img
              src={context.photoDataUrl}
              alt="错题原图"
              className="mt-1.5 h-16 rounded border border-blue-200 object-contain bg-white"
            />
          )}
        </div>

        {/* Mode 1: Web Doubao (Zero API Key!) */}
        {mode === 'web' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800">
                  第 1 步：已为你整理好发给豆包的提问内容（可修改）
                </label>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">已复制到剪贴板</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>仅复制文字</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                rows={7}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Step 2: Direct links to Chinese AI web apps */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-800">
                第 2 步：一键复制并打开国内 AI 网页版，进去后直接粘贴（Ctrl+V）提问
              </div>

              <div className="grid grid-cols-1 gap-2">
                {WEB_AI_LINKS.map((item) =>
                  item.primary ? (
                    <a
                      key={item.name}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleCopyPrompt}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                    >
                      <span>复制问题并打开「{item.name}」</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : null
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {WEB_AI_LINKS.filter((i) => !i.primary).map((item) => (
                  <a
                    key={item.name}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>{item.name}</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>
                ))}
              </div>
              {copiedPrompt && (
                <div className="text-xs text-emerald-700 font-medium">
                  ✓ 提问内容已复制！切换到豆包网页版输入框直接粘贴即可得到解答。
                </div>
              )}
            </div>

            {/* Step 3: Save Doubao reply back into mistake notes */}
            {context.mistakeId && onSaveDoubaoReply && (
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-800">
                  第 3 步（可选）：把豆包的解题要点粘回这里，永久存入错题笔记
                </label>
                <textarea
                  rows={3}
                  value={pastedReply}
                  onChange={(e) => setPastedReply(e.target.value)}
                  placeholder="把网页版豆包给你的精彩解析或避坑口诀粘贴到这里..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    保存后会同步出现在错题本与导出的 PDF 报告中
                  </span>
                  <button
                    type="button"
                    disabled={!pastedReply.trim()}
                    onClick={handleSaveReplyToNote}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {replySaved ? '已存入错题笔记' : '存入错题笔记'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Server API Multi-Turn Chat */}
        {mode === 'api' && (
          <>
            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium shrink-0">对话模型：</span>
              <select
                aria-label="选择国内 AI 模型"
                value={provider}
                onChange={(e) => setProvider(e.target.value as AiProviderId)}
                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} {p.configured ? '（已就绪）' : '（未配置密钥）'}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 leading-relaxed">
                    若您没有配置开发者 API 密钥，建议切换到上方「<strong>网页版豆包（免配置直接用）</strong>」，免费直接提问。
                  </div>
                  <div className="flex flex-col gap-2">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="text-left px-3.5 py-2.5 text-xs text-slate-800 bg-slate-50 hover:bg-blue-50 hover:text-blue-800 border border-slate-200 rounded-lg transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {msg.role === 'assistant' && msg.providerLabel && (
                    <span className="text-[11px] text-slate-400 mb-1">
                      {msg.providerLabel}
                    </span>
                  )}
                  <div
                    className={`max-w-[88%] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-800 border border-slate-200/70'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  <span>正在思考解答...</span>
                </div>
              )}

              {error && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed space-y-2">
                  <div>{error}</div>
                  <button
                    type="button"
                    onClick={() => setMode('web')}
                    className="font-semibold text-blue-700 underline"
                  >
                    立即切换至「网页版豆包（免密钥直接用）」→
                  </button>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="输入你的追问..."
                className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="inline-flex items-center gap-1 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-40 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                发送
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
