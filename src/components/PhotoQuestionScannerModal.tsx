import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderUp,
  Loader2,
  Play,
  Plus,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  KNOWLEDGE_NODES,
  NODE_MAP,
  STAGE_MAP,
  STAGES,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import { SHANGHAI_DISTRICTS } from '../data/k12ShanghaiBank';
import {
  KnowledgeNode,
  Question,
  QuestionType,
  StageId,
  SubjectId,
  TextbookEdition,
} from '../types/curriculum';
import {
  BatchDraftQuestion,
  draftToQuestion,
  extractTextFromDocxFile,
  findBestMatchingNodeId,
  parseBulkExamTextToQuestions,
} from '../utils/bulkQuestionParser';

interface PhotoQuestionScannerModalProps {
  isOpen: boolean;
  initialNode: KnowledgeNode | null;
  existingCustomCount: number;
  localQuestions?: Question[];
  textbookEdition?: TextbookEdition;
  onClose: () => void;
  onSaveQuestions: (questions: Question[]) => Promise<void> | void;
  onPracticeQuestionNow: (question: Question) => void;
}

const OFFLINE_FALLBACK_TOOLS = [
  { name: '豆包网页版', url: 'https://www.doubao.com/' },
  { name: 'Kimi 长文档', url: 'https://kimi.moonshot.cn/' },
  { name: '通义千问识图', url: 'https://tongyi.aliyun.com/qianwen/' },
];

interface QueuedPhoto {
  id: string;
  name: string;
  dataUrl: string;
}

async function compressPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('无法创建图片处理画布'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.filter = 'contrast(1.24) grayscale(1) brightness(1.06)';
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

async function copyImageToClipboard(dataUrl: string): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
    const blob = await new Promise<Blob>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('no ctx'));
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no blob'))), 'image/png');
      };
      img.onerror = () => reject(new Error('img err'));
      img.src = dataUrl;
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export const PhotoQuestionScannerModal: React.FC<PhotoQuestionScannerModalProps> = ({
  isOpen,
  initialNode,
  existingCustomCount,
  localQuestions = [],
  textbookEdition = 'shanghai',
  onClose,
  onSaveQuestions,
  onPracticeQuestionNow,
}) => {
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const processFilesRef = useRef<((files: File[]) => Promise<void>) | null>(null);

  const defaultNode = initialNode ?? NODE_MAP.jun_math_sim ?? KNOWLEDGE_NODES[0];

  // Global classification defaults for batch import
  const [batchSubject, setBatchSubject] = useState<SubjectId | 'all'>(
    initialNode ? initialNode.subject : 'math'
  );
  const [batchStage, setBatchStage] = useState<StageId | 'all'>(
    initialNode ? initialNode.stage : 'all'
  );
  const [defaultNodeId, setDefaultNodeId] = useState<string>(defaultNode.id);
  const [edition, setEdition] = useState<TextbookEdition | 'general'>(textbookEdition);
  const [district, setDistrict] = useState<string>('徐汇区');
  const [examYear, setExamYear] = useState<string>('2025');
  const [examType, setExamType] = useState<string>('期末');

  // Queued photos & raw text
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [rawPaperText, setRawPaperText] = useState<string>('');

  // Status feedback
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Batch parsed queue
  const [drafts, setDrafts] = useState<BatchDraftQuestion[]>([]);
  const [expandedTempId, setExpandedTempId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sessionSavedTotal, setSessionSavedTotal] = useState(0);

  useEffect(() => {
    if (isOpen) {
      // 供自动化回归测试调用（不影响正常使用）
      (window as unknown as Record<string, unknown>).__xmtAutoIntake = (files: File[]) =>
        processFilesRef.current?.(files);
      setEdition(textbookEdition);
      if (initialNode) {
        setBatchSubject(initialNode.subject);
        setBatchStage(initialNode.stage);
        setDefaultNodeId(initialNode.id);
      }
    }
  }, [isOpen, initialNode, textbookEdition]);

  const selectableNodes = useMemo(() => {
    const filtered = KNOWLEDGE_NODES.filter((n) => {
      if (batchSubject !== 'all' && n.subject !== batchSubject) return false;
      if (batchStage !== 'all' && n.stage !== batchStage) return false;
      return true;
    });
    return filtered.length > 0 ? filtered : KNOWLEDGE_NODES;
  }, [batchSubject, batchStage]);

  useEffect(() => {
    if (!selectableNodes.some((n) => n.id === defaultNodeId) && selectableNodes[0]) {
      setDefaultNodeId(selectableNodes[0].id);
    }
  }, [selectableNodes, defaultNodeId]);

  if (!isOpen) return null;

  const selectedDrafts = drafts.filter((d) => d.selected && d.stem.trim().length > 0);

  const runBulkSplit = (
    textToSplit: string,
    attachPhotoUrl?: string,
    sourceType: 'custom' | 'doubao' = 'custom'
  ) => {
    const parsed = parseBulkExamTextToQuestions(textToSplit, {
      defaultNodeId,
      preferredSubject: batchSubject,
      preferredStage: batchStage,
      edition,
      district,
      examYear,
      examType,
      photoDataUrl: attachPhotoUrl,
      source: sourceType,
    });
    if (parsed.length === 0) {
      setErrorMsg('未能从当前文本中拆出有效题目，请确认包含题干或使用“1. ...”题号分段。');
      return;
    }
    setDrafts((prev) => [...prev, ...parsed]);
    setNotice(`成功批量识别拆解 ${parsed.length} 道电子题目！可在下方统一核对后「一键全部入库」。`);
    setErrorMsg(null);
  };

  /**
   * 「一键导题」核心：服务端已把照片/PDF 变成结构化题目（含学科/学段/版本/知识点/难度/答案推断），
   * 这里直接把结果灌进第三步清单并全部勾选，自动滚到第三步，不需要用户再做任何微调/重新拆题。
   */
  const applyStructuredQuestions = (
    questions: Array<Record<string, unknown>>,
    detected?: { subject?: string; stage?: string; edition?: string; gradeLabel?: string; chapter?: string },
    photoDataUrl?: string
  ) => {
    if (!Array.isArray(questions) || questions.length === 0) return 0;

    const subj = (detected?.subject as SubjectId | undefined) ?? null;
    const stg = (detected?.stage as StageId | undefined) ?? null;
    const ed =
      detected?.edition === 'shanghai' || detected?.edition === 'general'
        ? (detected.edition as TextbookEdition | 'general')
        : null;

    if (subj && SUBJECT_MAP[subj]) setBatchSubject(subj);
    if (stg && STAGE_MAP[stg]) setBatchStage(stg);
    if (ed) setEdition(ed);

    const firstNode =
      questions.find((q) => typeof q.knowledgeNodeId === 'string' && NODE_MAP[String(q.knowledgeNodeId)])
        ?.knowledgeNodeId as string | undefined;
    if (firstNode) setDefaultNodeId(firstNode);

    const parsed = parseBulkExamTextToQuestions(
      JSON.stringify({ questions }),
      {
        defaultNodeId: firstNode ?? defaultNodeId,
        preferredSubject: subj ?? 'all',
        preferredStage: stg ?? 'all',
        edition: ed ?? edition,
        district,
        examYear,
        examType,
        photoDataUrl,
        source: 'custom',
      }
    );
    if (parsed.length === 0) {
      setErrorMsg('题目已识别，但结构化拆分失败，请更换更清晰的照片或改用 PDF 原件。');
      return 0;
    }

    setDrafts((prev) => [...prev, ...parsed]);
    setErrorMsg(null);
    const label = `${subj && SUBJECT_MAP[subj] ? SUBJECT_MAP[subj].label : '自动识别'}·${stg && STAGE_MAP[stg] ? STAGE_MAP[stg].label : ''}${detected?.chapter ? `·${detected.chapter}` : ''}`;
    setNotice(
      `✅ 第二步已自动完成：识别并生成 ${parsed.length} 道电子题（${label}），知识点与难度已自动匹配，已全部勾选——请直接确认第三步入库。`
    );
    window.setTimeout(() => {
      step3Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return parsed.length;
  };

  const formatQuestionsToTextPreview = (list: Array<Record<string, unknown>>) => {
    return list
      .map((item, idx) => {
        const stem = String(item.stem ?? '').trim();
        const opts = Array.isArray(item.options)
          ? item.options
          .map((o, oIdx) => ({ label: ['A', 'B', 'C', 'D'][oIdx] ?? '•', text: String(o).trim() }))
          .filter((o) => o.text)
          .map((o) => `${o.label}. ${o.text}`)
          .join('  ')
          : '';
        return opts ? `${idx + 1}. ${stem}\n${opts}` : `${idx + 1}. ${stem}`;
      })
      .join('\n\n');
  };

  const processFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;

    setErrorMsg(null);
    setNotice(null);

    const newPhotos: QueuedPhoto[] = [];
    const extractedTexts: string[] = [];

    try {
      for (const file of fileList) {
        const lowerName = file.name.toLowerCase();
        if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|heic)$/i.test(lowerName)) {
          setBusyMessage(`第一步完成：正在预处理图片 ${file.name}...`);
          const dataUrl = await compressPhotoToDataUrl(file);
          newPhotos.push({
            id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            dataUrl,
          });
        } else if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
          setBusyMessage(`正在读取文本并生成电子题：${file.name}...`);
          const txt = await file.text();
          if (txt.trim()) extractedTexts.push(txt.trim());
        } else if (lowerName.endsWith('.docx')) {
          setBusyMessage(`正在解析 Word 文档并生成电子题：${file.name}...`);
          const docxText = await extractTextFromDocxFile(file);
          if (docxText.trim()) extractedTexts.push(docxText.trim());
        } else if (lowerName.endsWith('.pdf')) {
          if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
            setErrorMsg(
              '当前处于纯本地单文件模式，浏览器限制无法直接解析 PDF；请用联网访问或先转为 Word/图片后再上传。'
            );
            continue;
          }
          setBusyMessage(`正在自动识别 PDF 试卷并生成电子题：${file.name}...`);
          const base64 = await fileToBase64(file);
          const res = await fetch('/api/parse-document', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: file.name,
              fileBase64: base64,
              editionHint: edition,
              availableNodes: KNOWLEDGE_NODES.map((n) => ({
                id: n.id,
                title: n.title,
              })),
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            setErrorMsg(data.error || `PDF 文件 ${file.name} 解析失败`);
            continue;
          }
          if (Array.isArray(data.questions) && data.questions.length > 0) {
            const previewText = formatQuestionsToTextPreview(data.questions);
            setRawPaperText((prev) => (prev ? `${prev}\n\n${previewText}` : previewText));
            applyStructuredQuestions(data.questions, data.detected);
          } else if (typeof data.text === 'string' && data.text.trim()) {
            extractedTexts.push(data.text.trim());
          } else {
            setErrorMsg(`「${file.name}」未能识别出有效文字，请上传更清晰的文件或直接补充文本。`);
          }
        } else {
          setErrorMsg(`暂不支持 ${file.name} 的格式（支持 JPG/PNG/WebP 照片、Word .docx、PDF、TXT）。`);
        }
      }

      if (newPhotos.length > 0) {
        setPhotos((prev) => [...prev, ...newPhotos]);

        if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
          setNotice('已读取照片；当前为纯离线本地单文件打开方式，自动识图需要通过平台或本地服务打开。');
        } else {
          setBusyMessage(`正在自动识别 ${newPhotos.length} 张照片并生成第二步电子题...`);
          try {
            const ocrRes = await fetch('/api/ai/ocr-question', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                imagesBase64: newPhotos.slice(0, 6).map((p) => p.dataUrl),
                editionHint: edition,
                availableNodes: KNOWLEDGE_NODES.map((n) => ({
                  id: n.id,
                  title: n.title,
                  subject: n.subject,
                })),
              }),
            });
            const ocrData = await ocrRes.json();
            if (!ocrRes.ok) {
              setErrorMsg(ocrData.error || '自动识图处理失败，请重试或换一张更清晰的照片。');
            } else if (Array.isArray(ocrData.questions) && ocrData.questions.length > 0) {
              const previewText = formatQuestionsToTextPreview(ocrData.questions);
              setRawPaperText((prev) => (prev ? `${prev}\n\n${previewText}` : previewText));
              applyStructuredQuestions(ocrData.questions, ocrData.detected, newPhotos[0]?.dataUrl);
            } else if (typeof ocrData.text === 'string' && ocrData.text.trim()) {
              extractedTexts.push(ocrData.text.trim());
            } else {
              setErrorMsg('未能从照片中识别出清晰的文字，请确认光线充足且字迹清晰后重拍。');
            }
          } catch {
            setErrorMsg('自动识图服务暂时连接失败，请确认服务正在运行后重试。');
          }
        }
      }

      if (extractedTexts.length > 0) {
        const mergedText = extractedTexts.join('\n\n');
        setRawPaperText((prev) => (prev ? `${prev}\n\n${mergedText}` : mergedText));
        runBulkSplit(mergedText, newPhotos[0]?.dataUrl, 'custom');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '导入文件处理失败');
    } finally {
      setBusyMessage(null);
    }
  };

  processFilesRef.current = processFiles;

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    await processFiles(files);
  };

  const handleReRouteAllDraftsBySubject = () => {
    if (drafts.length === 0) return;
    setDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        knowledgeNodeId: findBestMatchingNodeId(
          `${d.title} ${d.stem}`,
          batchSubject,
          batchStage,
          defaultNodeId
        ),
        edition,
        district,
        examYear,
        examType,
      }))
    );
    setNotice('已按当前选定的学科/学段/版本重新自动匹配全部题目的知识点归属！');
  };

  const handleAddBlankManualDraft = () => {
    const empty: BatchDraftQuestion = {
      tempId: `manual_${Date.now()}`,
      selected: true,
      knowledgeNodeId: defaultNodeId,
      type: 'choice',
      difficulty: '进阶',
      title: `${NODE_MAP[defaultNodeId]?.title ?? '手动补充'}练习题`,
      stem: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      correctIndices: [0, 1],
      correctJudge: true,
      correctAnswers: [''],
      blankUnit: '',
      analysis: '',
      errorPoint: '',
      edition,
      district,
      examYear,
      examType,
      photoDataUrl: photos[0]?.dataUrl,
      source: 'custom',
    };
    setDrafts((prev) => [...prev, empty]);
    setExpandedTempId(empty.tempId);
  };

  const handleBatchSaveAll = async (practiceFirstAfter: boolean) => {
    if (selectedDrafts.length === 0) {
      setErrorMsg('请先解析或填写至少一道有效题目再入库。');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const converted = selectedDrafts.map((d) => draftToQuestion(d));
      await onSaveQuestions(converted);
      setSessionSavedTotal((n) => n + converted.length);

      if (practiceFirstAfter && converted[0]) {
        onClose();
        onPracticeQuestionNow(converted[0]);
      } else {
        setDrafts((prev) => prev.filter((d) => !d.selected));
        setPhotos([]);
        setRawPaperText('');
        setNotice(`已成功将 ${converted.length} 道题目一次性批量写入题库（本地+云端）！可继续导入下一份资料迭代题库。`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '批量入库失败');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCustomDb = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      count: localQuestions.length,
      questions: localQuestions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `k12-custom-questions-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const txt = await file.text();
      runBulkSplit(txt, undefined, 'custom');
    } catch {
      setErrorMsg('JSON 题库包读取失败，请确认格式有效。');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="批量拍照与 Word/PDF 导题入库工作台"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <FolderUp className="w-5 h-5 text-teal-700 shrink-0" />
              批量拍照 / Word · PDF 整卷电子化入库
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              支持多张试卷照片、Word(.docx)、PDF 整卷一次解析拆题，按学科一键批量加入题库持续迭代（当前已自建{' '}
              <span className="font-semibold text-teal-700 tabular-nums">
                {existingCustomCount + sessionSavedTotal}
              </span>{' '}
              题）。
            </p>
          </div>
          <div className="flex items-center gap-2">
            {localQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleExportCustomDb}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
                title="导出全部自建题库备份以供分享或后续迭代"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                导出题库 ({localQuestions.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => jsonImportRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
            >
              <Upload className="w-3.5 h-3.5 text-teal-700" />
              导入JSON更新
            </button>
            <input
              ref={jsonImportRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJsonPack}
              className="hidden"
            />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              aria-label="关闭窗口"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Scroll Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1A: Classification & Edition */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                第一步 · 直接上传照片 / Word / PDF（学科、教材版本、知识点全部自动识别，无需你选择）
              </span>
              {drafts.length > 0 && (
                <button
                  type="button"
                  onClick={handleReRouteAllDraftsBySubject}
                  className="text-xs font-medium text-teal-700 hover:underline"
                >
                  按当前条件重新匹配知识点
                </button>
              )}
            </div>
            <details className="rounded-lg bg-white/70 border border-slate-200/80 px-3 py-2">
              <summary className="cursor-pointer select-none text-[11px] font-medium text-slate-600">
                高级设置（系统已自动识别并填好，通常无需修改）
              </summary>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">学段</label>
                <select
                  value={batchStage}
                  onChange={(e) => setBatchStage(e.target.value as StageId | 'all')}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="all">全部学段</option>
                  {STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">学科</label>
                <select
                  value={batchSubject}
                  onChange={(e) => setBatchSubject(e.target.value as SubjectId | 'all')}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="all">全学科自动匹配</option>
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">默认兜底知识点</label>
                <select
                  value={defaultNodeId}
                  onChange={(e) => setDefaultNodeId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  {selectableNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {STAGE_MAP[n.stage].label}·{SUBJECT_MAP[n.subject].label}｜{n.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">教材版本</label>
                <select
                  value={edition}
                  onChange={(e) =>
                    setEdition(e.target.value as TextbookEdition | 'general')
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="shanghai">上教版/沪教版</option>
                  <option value="general">全国通用</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">出处 / 年份</label>
                <div className="flex gap-1">
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-1/2 px-1.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {SHANGHAI_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d.replace('区', '')}
                      </option>
                    ))}
                    <option value="统编同步">统编</option>
                    <option value="自测">自测</option>
                  </select>
                  <select
                    value={examYear}
                    onChange={(e) => setExamYear(e.target.value)}
                    className="w-1/2 px-1.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {['2026', '2025', '2024', '2023', '2022'].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              </div>
            </details>
          </div>

          {/* Step 1 (Upload) + Step 2 (Auto-generated electronic paper text) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Step 1: Upload Photos / Word / PDF */}
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-semibold text-slate-800">
                第一步：上传试卷照片 / Word / PDF（上传即自动识别）
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFilesSelected}
                className="hidden"
              />
              <input
                ref={multiFileInputRef}
                type="file"
                accept="image/*,.pdf,.docx,.txt,.md"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyMessage)}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  手机拍试卷（自动识题）
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyMessage)}
                  onClick={() => multiFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-3 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  上传照片 / Word / PDF
                </button>
              </div>

              {/* Queued Photos Preview */}
              {photos.length > 0 ? (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      已上传 {photos.length} 张素材照片（已自动送入识别）
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhotos([])}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      清空照片
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((ph) => (
                      <div
                        key={ph.id}
                        className="relative group rounded-lg overflow-hidden border border-slate-200 bg-white"
                      >
                        <img
                          src={ph.dataUrl}
                          alt={ph.name}
                          className="w-full h-20 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((item) => item.id !== ph.id))
                          }
                          className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-[10px] text-white hover:bg-rose-600"
                        >
                          删
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-xs text-slate-500 leading-relaxed">
                  直接点击上方按钮选择手机拍摄的试卷/错题照片（JPG/PNG/WebP），或选择 Word(.docx) / PDF 试卷文件；系统会自动完成文字识别与题目拆解，无需额外复制提示词或跳转外部网页。
                </div>
              )}
            </div>

            {/* Step 2: Auto-generated Electronic Document Text (Editable) */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  第二步 · 系统已自动生成的电子题（无需修改，可直接进入第三步勾选入库）
                </span>
                {rawPaperText && (
                  <button
                    type="button"
                    onClick={() => setRawPaperText('')}
                    className="text-[11px] text-slate-400 hover:text-rose-600"
                  >
                    清空文本
                  </button>
                )}
              </div>
              <textarea
                rows={9}
                value={rawPaperText}
                onChange={(e) => setRawPaperText(e.target.value)}
                placeholder="上传照片、Word 或 PDF 后，系统将自动在此生成完整电子版题目文本并直接拆分出下方可勾选题目；您也可以直接粘贴整套试卷文本。"
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      runBulkSplit(rawPaperText, photos[0]?.dataUrl, 'custom')
                    }
                    disabled={!rawPaperText.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-40 rounded-lg transition-colors"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    重新拆题（可选）
                  </button>
                  <button
                    type="button"
                    onClick={handleAddBlankManualDraft}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    手动追加一题
                  </button>
                </div>

                <details className="text-[11px] text-slate-500">
                  <summary className="cursor-pointer hover:text-slate-700 select-none">
                    纯离线应急备用工具
                  </summary>
                  <div className="mt-1.5 flex items-center gap-2">
                    {OFFLINE_FALLBACK_TOOLS.map((t) => (
                      <a
                        key={t.name}
                        href={t.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-teal-700 hover:underline"
                      >
                        {t.name}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                </details>
              </div>
            </div>
          </div>

          {busyMessage && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700 shrink-0" />
              {busyMessage}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Step 3: Batch Parsed Queue Preview & Bulk Edit */}
          {drafts.length > 0 && (
            <div ref={step3Ref} className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  第三步 · 确认待入库题目清单（已勾选 {selectedDrafts.length} / 共 {drafts.length} 题 — 点击右下角按钮立即全部入库）
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) =>
                        prev.map((d) => ({ ...d, selected: true }))
                      )
                    }
                    className="text-teal-700 hover:underline font-medium"
                  >
                    全选
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) =>
                        prev.map((d) => ({ ...d, selected: !d.selected }))
                      )
                    }
                    className="text-slate-600 hover:underline"
                  >
                    反选
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrafts([])}
                    className="text-rose-600 hover:underline"
                  >
                    清空清单
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {drafts.map((draft, idx) => {
                  const isExpanded = expandedTempId === draft.tempId;
                  return (
                    <div
                      key={draft.tempId}
                      className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                        draft.selected
                          ? 'bg-white border-slate-200'
                          : 'bg-slate-50 border-slate-200/60 opacity-65'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? { ...d, selected: e.target.checked }
                                    : d
                                )
                              )
                            }
                            className="rounded border-slate-300 text-teal-700"
                          />
                          <span className="font-mono text-xs text-slate-400">
                            #{idx + 1}
                          </span>
                          <select
                            value={draft.knowledgeNodeId}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? { ...d, knowledgeNodeId: e.target.value }
                                    : d
                                )
                              )
                            }
                            className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md max-w-[200px]"
                          >
                            {KNOWLEDGE_NODES.map((n) => (
                              <option key={n.id} value={n.id}>
                                {SUBJECT_MAP[n.subject].label}·{n.title}
                              </option>
                            ))}
                          </select>
                          <select
                            value={draft.type}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? { ...d, type: e.target.value as QuestionType }
                                    : d
                                )
                              )
                            }
                            className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                          >
                            <option value="choice">单选</option>
                            <option value="multi_choice">多选</option>
                            <option value="fill_blank">填空</option>
                            <option value="judge">判断</option>
                          </select>
                          <select
                            value={draft.difficulty}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? {
                                        ...d,
                                        difficulty: e.target.value as '基础' | '进阶' | '压轴',
                                      }
                                    : d
                                )
                              )
                            }
                            className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                          >
                            <option value="基础">基础</option>
                            <option value="进阶">进阶</option>
                            <option value="压轴">压轴</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTempId(isExpanded ? null : draft.tempId)
                            }
                            className="text-xs font-medium text-teal-700 hover:underline"
                          >
                            {isExpanded ? '收起微调' : '展开微调/答案'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDrafts((prev) =>
                                prev.filter((d) => d.tempId !== draft.tempId)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="删除此题"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {!isExpanded ? (
                        <div className="text-xs text-slate-700 line-clamp-2 pl-6">
                          {draft.stem || '（空白题干，请点击展开微调）'}
                        </div>
                      ) : (
                        <div className="pl-6 space-y-2.5 pt-1">
                          <textarea
                            rows={2}
                            value={draft.stem}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? { ...d, stem: e.target.value }
                                    : d
                                )
                              )
                            }
                            placeholder="完整题干..."
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                          />
                          {(draft.type === 'choice' || draft.type === 'multi_choice') && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {['A', 'B', 'C', 'D'].map((label, oIdx) => {
                                const isAns =
                                  draft.type === 'choice'
                                    ? draft.correctIndex === oIdx
                                    : draft.correctIndices.includes(oIdx);
                                return (
                                  <div key={label} className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDrafts((prev) =>
                                          prev.map((d) => {
                                            if (d.tempId !== draft.tempId) return d;
                                            if (d.type === 'choice') {
                                              return { ...d, correctIndex: oIdx };
                                            }
                                            const nextIdx = d.correctIndices.includes(oIdx)
                                              ? d.correctIndices.filter((x) => x !== oIdx)
                                              : [...d.correctIndices, oIdx].sort((a, b) => a - b);
                                            return { ...d, correctIndices: nextIdx };
                                          })
                                        )
                                      }
                                      className={`w-6 h-6 rounded text-[11px] font-mono font-bold shrink-0 ${
                                        isAns
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                    <input
                                      type="text"
                                      value={draft.options[oIdx] ?? ''}
                                      onChange={(e) =>
                                        setDrafts((prev) =>
                                          prev.map((d) => {
                                            if (d.tempId !== draft.tempId) return d;
                                            const nextOpts = [...d.options];
                                            nextOpts[oIdx] = e.target.value;
                                            return { ...d, options: nextOpts };
                                          })
                                        )
                                      }
                                      placeholder={`选项 ${label}`}
                                      className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded-md"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {draft.type === 'fill_blank' && (
                            <input
                              type="text"
                              value={draft.correctAnswers.join(', ')}
                              onChange={(e) =>
                                setDrafts((prev) =>
                                  prev.map((d) =>
                                    d.tempId === draft.tempId
                                      ? {
                                          ...d,
                                          correctAnswers: e.target.value
                                            .split(/[,，]/)
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                        }
                                      : d
                                  )
                                )
                              }
                              placeholder="填空标准答案（多个用逗号分隔）"
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg"
                            />
                          )}

                          {draft.type === 'judge' && (
                            <div className="flex items-center gap-2 text-xs">
                              <span>正确答案：</span>
                              {[true, false].map((val) => (
                                <button
                                  key={String(val)}
                                  type="button"
                                  onClick={() =>
                                    setDrafts((prev) =>
                                      prev.map((d) =>
                                        d.tempId === draft.tempId
                                          ? { ...d, correctJudge: val }
                                          : d
                                      )
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded border ${
                                    draft.correctJudge === val
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {val ? '正确 ✓' : '错误 ✗'}
                                </button>
                              ))}
                            </div>
                          )}

                          <input
                            type="text"
                            value={draft.analysis}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId
                                    ? { ...d, analysis: e.target.value }
                                    : d
                                )
                              )
                            }
                            placeholder="解题解析（选填）"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Batch Save CTA */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            关闭
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving || selectedDrafts.length === 0}
              onClick={() => handleBatchSaveAll(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              一键全部入库 ({selectedDrafts.length} 题) 并继续导题
            </button>
            <button
              type="button"
              disabled={saving || selectedDrafts.length === 0}
              onClick={() => handleBatchSaveAll(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" />
              {saving
                ? '正在批量写入...'
                : `全部入库 (${selectedDrafts.length} 题) 并立即做题`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
