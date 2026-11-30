import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  KNOWLEDGE_NODES,
  STAGE_MAP,
  STAGES,
  SUBJECT_MAP,
  SUBJECTS,
} from '../data/k12Curriculum';
import {
  AiProviderId,
  MistakeRecord,
  StageId,
  SubjectId,
} from '../types/curriculum';

interface PhotoMistakeUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (mistake: MistakeRecord) => void;
}

const DOUBAO_OCR_PROMPT = `请帮我识别我发送的错题图片，并严格按下面这9行标签格式回复（保留【】标签），方便我一键填入错题本：
【标题】简短考点标题
【学段】小学 或 初中 或 高中
【学科】数学/语文/英语/物理/化学/生物/历史/地理/道法与政治/科学
【年级】例如：八年级
【题干】完整题目文字
【我的错解】图片中写错的答案（没有就写：未作答）
【正确答案】标准答案
【问题点】一句话总结错误类型（如：公式变形失误）
【错误点剖析】具体错在哪里以及正确解题思路`;

function parseTagValue(text: string, tags: string[]): string {
  for (const tag of tags) {
    const regex = new RegExp(
      `(?:【${tag}】|\\[${tag}\\]|${tag}\\s*[：:])\\s*([\\s\\S]*?)(?=\\n\\s*(?:【[^】]+】|\\[[^\\]]+\\]|[\\u4e00-\\u9fa5]{2,8}\\s*[：:])|$)`,
      'i'
    );
    const match = text.match(regex);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return '';
}

function matchStageFromText(raw: string): StageId | null {
  if (raw.includes('小学')) return 'primary';
  if (raw.includes('初中') || /[七八九]年级|初[一二三]/.test(raw)) return 'junior';
  if (raw.includes('高中') || /高[一二三]/.test(raw)) return 'senior';
  return null;
}

function matchSubjectFromText(raw: string): SubjectId | null {
  const entries: Array<[string, SubjectId]> = [
    ['数学', 'math'],
    ['语文', 'chinese'],
    ['英语', 'english'],
    ['物理', 'physics'],
    ['化学', 'chemistry'],
    ['生物', 'biology'],
    ['历史', 'history'],
    ['地理', 'geography'],
    ['政治', 'politics'],
    ['道法', 'politics'],
    ['道德与法治', 'politics'],
    ['科学', 'science'],
  ];
  for (const [kw, id] of entries) {
    if (raw.includes(kw)) return id;
  }
  return null;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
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
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

async function dataUrlToPngBlob(dataUrl: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('画布初始化失败'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('图片转换失败'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = dataUrl;
  });
}

export const PhotoMistakeUploadModal: React.FC<PhotoMistakeUploadModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [ocrMode, setOcrMode] = useState<'web' | 'api'>('web');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedPhotoStatus, setCopiedPhotoStatus] = useState<string | null>(null);
  const [webDoubaoReply, setWebDoubaoReply] = useState('');

  const [ocrProvider, setOcrProvider] = useState<AiProviderId>('doubao');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMessage, setOcrMessage] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [stem, setStem] = useState('');
  const [stage, setStage] = useState<StageId>('junior');
  const [gradeLabel, setGradeLabel] = useState('八年级');
  const [subject, setSubject] = useState<SubjectId>('math');
  const [userAnswerDisplay, setUserAnswerDisplay] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [errorType, setErrorType] = useState('');
  const [errorPoint, setErrorPoint] = useState('');
  const [linkedFoundationNodeId, setLinkedFoundationNodeId] =
    useState<string>('jun_math_func');
  const [rootCauseReason, setRootCauseReason] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [personalNote, setPersonalNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setOcrError(null);
    setOcrMessage(null);
    setCopiedPhotoStatus(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err: unknown) {
      setOcrError(err instanceof Error ? err.message : '图片处理失败');
    }
  };

  const handleCopyPromptOnly = async () => {
    try {
      await navigator.clipboard.writeText(DOUBAO_OCR_PROMPT);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 3000);
    } catch {
      setOcrError('剪贴板写入受限，请手动复制提示词。');
    }
  };

  const handleCopyPhotoToClipboard = async () => {
    if (!photoDataUrl) return;
    setCopiedPhotoStatus(null);
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setCopiedPhotoStatus('当前浏览器不支持一键复制图片，请直接从电脑文件夹拖入豆包网页版。');
        return;
      }
      const pngBlob = await dataUrlToPngBlob(photoDataUrl);
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob }),
      ]);
      setCopiedPhotoStatus('✓ 照片已复制到剪贴板！在豆包输入框按 Ctrl+V 即可发图。');
    } catch {
      setCopiedPhotoStatus('浏览器安全限制无法直接复制图片，请把原图拖入豆包网页版输入框。');
    }
  };

  const handleExtractFromDoubaoReply = () => {
    const text = webDoubaoReply.trim();
    if (!text) {
      setOcrError('请先把网页版豆包的回复文字粘贴到上方文本框中。');
      return;
    }
    setOcrError(null);

    const parsedTitle = parseTagValue(text, ['标题', '考点标题', '错题标题']);
    const parsedStage = parseTagValue(text, ['学段']);
    const parsedSubject = parseTagValue(text, ['学科', '科目']);
    const parsedGrade = parseTagValue(text, ['年级']);
    const parsedStem = parseTagValue(text, ['题干', '题目', '题目正文', '原题']);
    const parsedWrong = parseTagValue(text, ['我的错解', '错解', '错误答案']);
    const parsedCorrect = parseTagValue(text, ['正确答案', '标准答案', '参考答案']);
    const parsedProblem = parseTagValue(text, ['问题点', '问题点归因', '错误类型']);
    const parsedErrorDetail = parseTagValue(text, ['错误点剖析', '错因剖析', '解析', '解题思路']);

    let nextStage = stage;
    const detectedStage = matchStageFromText(`${parsedStage} ${parsedGrade} ${text.slice(0, 120)}`);
    if (detectedStage) {
      nextStage = detectedStage;
      setStage(detectedStage);
    }

    let nextSubject = subject;
    const detectedSubject = matchSubjectFromText(`${parsedSubject} ${parsedTitle} ${parsedStem}`);
    if (detectedSubject) {
      nextSubject = detectedSubject;
      setSubject(detectedSubject);
    }

    if (parsedTitle) setTitle(parsedTitle);
    if (parsedGrade) setGradeLabel(parsedGrade);
    if (parsedStem) {
      setStem(parsedStem);
    } else if (!stem) {
      // Fallback: put whole reply into analysis/stem cleanly if Doubao didn't keep tags
      setStem(text.slice(0, 300));
    }
    if (parsedWrong) setUserAnswerDisplay(parsedWrong);
    if (parsedCorrect) setCorrectAnswer(parsedCorrect);
    if (parsedProblem) setErrorType(parsedProblem);
    if (parsedErrorDetail) {
      setErrorPoint(parsedErrorDetail);
      setAnalysis(parsedErrorDetail);
    } else if (!parsedTitle && !parsedStem) {
      setErrorPoint(text);
      setAnalysis(text);
    }

    const matchedNode =
      KNOWLEDGE_NODES.find(
        (n) => n.subject === nextSubject && n.stage === nextStage
      ) ??
      KNOWLEDGE_NODES.find((n) => n.subject === nextSubject) ??
      KNOWLEDGE_NODES[0];
    if (matchedNode) {
      setLinkedFoundationNodeId(matchedNode.id);
      setRootCauseReason(`已根据学科自动关联基础知识点：${matchedNode.title}`);
    }

    setOcrMessage('已从豆包回复中自动提取并填入右侧表单，请核对后保存入库。');
  };

  const handleAiOcr = async () => {
    if (!photoDataUrl) {
      setOcrError('请先拍摄或选择一张错题照片。');
      return;
    }
    setOcrLoading(true);
    setOcrError(null);
    setOcrMessage(null);
    try {
      const res = await fetch('/api/ai/ocr-mistake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photoDataUrl,
          provider: ocrProvider,
          availableNodes: KNOWLEDGE_NODES.map((n) => ({
            id: n.id,
            title: n.title,
            subject: n.subject,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOcrError(data.error || 'AI 识图解析失败');
      } else {
        if (data.title) setTitle(data.title);
        if (data.stem) setStem(data.stem);
        if (data.stage && ['primary', 'junior', 'senior'].includes(data.stage)) {
          setStage(data.stage);
        }
        if (data.gradeLabel) setGradeLabel(data.gradeLabel);
        if (data.subject && SUBJECT_MAP[data.subject as SubjectId]) {
          setSubject(data.subject as SubjectId);
        }
        if (data.userAnswerDisplay) setUserAnswerDisplay(data.userAnswerDisplay);
        if (data.correctAnswer) setCorrectAnswer(data.correctAnswer);
        if (data.errorType) setErrorType(data.errorType);
        if (data.errorPoint) setErrorPoint(data.errorPoint);
        if (
          data.linkedFoundationNodeId &&
          KNOWLEDGE_NODES.some((n) => n.id === data.linkedFoundationNodeId)
        ) {
          setLinkedFoundationNodeId(data.linkedFoundationNodeId);
        }
        if (data.rootCauseReason) setRootCauseReason(data.rootCauseReason);
        if (data.analysis) setAnalysis(data.analysis);
        setOcrMessage('已自动完成识图与错因结构化提取，请核对后存入错题数据库。');
      }
    } catch {
      setOcrError('识图请求网络异常，您可切换到「网页版豆包识图（免配置）」或手动填写右侧表单。');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveToDatabase = async () => {
    if (!photoDataUrl && !stem.trim()) {
      setSaveError('请至少上传错题照片或输入题目内容。');
      return;
    }
    setSaving(true);
    setSaveError(null);

    const safeTitle = title || `${SUBJECT_MAP[subject].label}拍照错题`;
    const safeStem = stem || '（见上传错题照片）';
    const safeUserAns = userAnswerDisplay || '拍照错解';
    const safeCorrectAns = correctAnswer || '见解析';
    const safeErrorType = errorType || '拍照错题待复盘';
    const safeErrorPoint =
      errorPoint || '已上传错题照片，建议结合关联知识点逐项核查错因。';
    const safeRootReason =
      rootCauseReason ||
      `建议同步巩固前置/关联节点：${
        KNOWLEDGE_NODES.find((n) => n.id === linkedFoundationNodeId)?.title || ''
      }`;
    const safeAnalysis =
      analysis || errorPoint || '请结合错题照片及标准思路重新独立演练一遍。';

    const buildLocalMistake = (): MistakeRecord => {
      const now = new Date();
      const timestamp = now.toISOString().slice(0, 16).replace('T', ' ');
      const customQuestionId = `q_custom_${Date.now()}`;
      return {
        id: `m_custom_${Date.now()}`,
        questionId: customQuestionId,
        userAnswerDisplay: safeUserAns,
        timestamp,
        errorType: safeErrorType,
        problemPoint: safeRootReason,
        errorPoint: safeErrorPoint,
        linkedFoundationNodeId,
        rootCauseReason: safeRootReason,
        personalNote,
        retryCount: 0,
        consecutiveCorrect: 0,
        status: 'unmastered',
        photoDataUrl: photoDataUrl || undefined,
        isCustomUpload: true,
        customQuestion: {
          id: customQuestionId,
          type: 'fill_blank',
          stage,
          gradeLabel,
          subject,
          knowledgeNodeId: linkedFoundationNodeId,
          title: safeTitle,
          stem: safeStem,
          correctAnswers: [safeCorrectAns],
          analysis: safeAnalysis,
        },
      };
    };

    try {
      let savedRecord: MistakeRecord | null = null;
      if (window.location.protocol !== 'file:' && navigator.onLine) {
        try {
          const res = await fetch('/api/mistakes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              photoDataUrl: photoDataUrl || undefined,
              title: safeTitle,
              stem: safeStem,
              stage,
              gradeLabel,
              subject,
              userAnswerDisplay: safeUserAns,
              correctAnswer: safeCorrectAns,
              errorType: safeErrorType,
              errorPoint: safeErrorPoint,
              linkedFoundationNodeId,
              rootCauseReason: safeRootReason,
              analysis: safeAnalysis,
              personalNote,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.mistake) {
              savedRecord = data.mistake as MistakeRecord;
            }
          }
        } catch {
          // Offline or static hosting: fall back to browser local storage
        }
      }

      onSaved(savedRecord ?? buildLocalMistake());
      setPhotoDataUrl('');
      setWebDoubaoReply('');
      setCopiedPhotoStatus(null);
      setTitle('');
      setStem('');
      setUserAnswerDisplay('');
      setCorrectAnswer('');
      setErrorType('');
      setErrorPoint('');
      setRootCauseReason('');
      setAnalysis('');
      setPersonalNote('');
      setOcrMessage(null);
      setOcrError(null);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="拍照上传错题到数据库"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              拍照上传错题至错题数据库
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              支持手机拍照或本地上传试卷照片；不懂 API 密钥也可直接配合「网页版豆包」免费识图并一键填入。
            </p>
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
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left: Photo + Doubao Web Bridge */}
            <div className="md:col-span-5 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />

              {photoDataUrl ? (
                <div className="relative border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <img
                    src={photoDataUrl}
                    alt="待上传的错题照片预览"
                    className="w-full h-44 object-contain bg-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl('');
                      setCopiedPhotoStatus(null);
                    }}
                    className="absolute top-2 right-2 px-2 py-1 text-xs bg-slate-900/75 text-white rounded hover:bg-slate-900"
                  >
                    重选照片
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-5 text-center cursor-pointer transition-colors bg-slate-50/70"
                >
                  <ImagePlus className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <div className="text-xs font-medium text-slate-700">
                    点击上传错题照片或试卷截图
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    支持 JPG / PNG / WebP，自动压缩存入数据库
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  手机直接拍照
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  本地相册选取
                </button>
              </div>

              {/* OCR Mode Toggle */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setOcrMode('web');
                      setOcrError(null);
                    }}
                    className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      ocrMode === 'web'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    网页版豆包识图（免配置）
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOcrMode('api');
                      setOcrError(null);
                    }}
                    className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      ocrMode === 'api'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    站内 API 识图
                  </button>
                </div>

                {ocrMode === 'web' ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="text-[11px] text-slate-600 leading-relaxed">
                      不会配置 API 密钥没关系，按下面 2 步免费借用<strong>网页版豆包</strong>识图：
                    </div>

                    <div className="grid grid-cols-1 gap-1.5">
                      {photoDataUrl && (
                        <button
                          type="button"
                          onClick={handleCopyPhotoToClipboard}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5 text-blue-700" />
                          第 1 步：复制错题照片（去豆包 Ctrl+V）
                        </button>
                      )}

                      <a
                        href="https://www.doubao.com/chat/"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleCopyPromptOnly}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                      >
                        {copiedPrompt ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <ClipboardCopy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {photoDataUrl
                            ? '第 2 步：复制识图指令并打开「豆包网页版」'
                            : '复制识图指令并打开「豆包网页版」'}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {copiedPhotoStatus && (
                      <div className="text-[11px] text-blue-800 bg-blue-50 border border-blue-200 rounded px-2.5 py-1.5 leading-snug">
                        {copiedPhotoStatus}
                      </div>
                    )}

                    {copiedPrompt && (
                      <div className="text-[11px] text-emerald-700 font-medium">
                        ✓ 识图格式指令已复制！把照片和这段文字发给网页版豆包，再把回复粘到下方。
                      </div>
                    )}

                    <div className="pt-1 space-y-1.5">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        把网页版豆包识别出的文字粘贴到这里：
                      </label>
                      <textarea
                        rows={4}
                        value={webDoubaoReply}
                        onChange={(e) => setWebDoubaoReply(e.target.value)}
                        placeholder="粘贴豆包返回的【标题】【学科】【题干】【正确答案】【错误点剖析】等内容..."
                        className="w-full px-2.5 py-2 text-[11px] bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={handleExtractFromDoubaoReply}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-200 hover:bg-slate-300 rounded-lg transition-colors"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-blue-700" />
                        一键提取并填入右侧错题表单
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        国内视觉 API 识图
                      </span>
                      <select
                        aria-label="选择识图大模型"
                        value={ocrProvider}
                        onChange={(e) => setOcrProvider(e.target.value as AiProviderId)}
                        className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded text-slate-700"
                      >
                        <option value="doubao">豆包视觉 (火山方舟)</option>
                        <option value="qwen">通义千问 VL (阿里云)</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={!photoDataUrl || ocrLoading}
                      onClick={handleAiOcr}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-40"
                    >
                      {ocrLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {ocrLoading ? '正在识图解析...' : 'AI 自动识别题干与错因'}
                    </button>
                  </div>
                )}

                {ocrMessage && (
                  <div className="text-[11px] text-emerald-800 flex items-start gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{ocrMessage}</span>
                  </div>
                )}
                {ocrError && (
                  <div className="text-[11px] text-amber-900 leading-snug">
                    {ocrError}
                  </div>
                )}
              </div>
            </div>

            {/* Structured Metadata & Diagnostic Fields */}
            <div className="md:col-span-7 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    学段
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as StageId)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    学科
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as SubjectId)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    年级
                  </label>
                  <input
                    type="text"
                    value={gradeLabel}
                    onChange={(e) => setGradeLabel(e.target.value)}
                    placeholder="如 八年级 / 高一"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  错题标题（简要概括考点）
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="如：二次函数动点最值求解"
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  题目正文 / 题干描述
                </label>
                <textarea
                  rows={2}
                  value={stem}
                  onChange={(e) => setStem(e.target.value)}
                  placeholder="可直接粘贴题干或点击左侧由豆包 AI 自动识别照片文字..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    我的错误答案
                  </label>
                  <input
                    type="text"
                    value={userAnswerDisplay}
                    onChange={(e) => setUserAnswerDisplay(e.target.value)}
                    placeholder="如：选 A 或填 44 克"
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    标准正确答案（用于重练批改）
                  </label>
                  <input
                    type="text"
                    value={correctAnswer}
                    onChange={(e) => setCorrectAnswer(e.target.value)}
                    placeholder="如：36"
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  关联 K12 知识图谱基础节点
                </label>
                <select
                  value={linkedFoundationNodeId}
                  onChange={(e) => setLinkedFoundationNodeId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  {KNOWLEDGE_NODES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {STAGE_MAP[n.stage].label} · {SUBJECT_MAP[n.subject].label} · {n.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    问题点归因
                  </label>
                  <input
                    type="text"
                    value={errorType}
                    onChange={(e) => setErrorType(e.target.value)}
                    placeholder="如：公式变形失误 / 漏看条件"
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    个人避坑笔记
                  </label>
                  <input
                    type="text"
                    value={personalNote}
                    onChange={(e) => setPersonalNote(e.target.value)}
                    placeholder="记录下次做题时的提醒"
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  具体错误点剖析与标准思路
                </label>
                <textarea
                  rows={2}
                  value={errorPoint}
                  onChange={(e) => setErrorPoint(e.target.value)}
                  placeholder="简要写明错在哪里以及正确切入思路..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {saveError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {saveError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            取消
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveToDatabase}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            保存到服务端错题数据库
          </button>
        </div>
      </div>
    </div>
  );
};
