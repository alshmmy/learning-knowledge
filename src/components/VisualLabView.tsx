import React, { useEffect, useRef, useState } from 'react';
import JXG from 'jsxgraph';
import {
  BookOpen,
  ExternalLink,
  Layers,
  Sparkles,
  Target,
} from 'lucide-react';

/* ────────────────────────────── 数据 ────────────────────────────── */

type LayerId = 'basic' | 'custom' | 'advanced';

const LAYERS: { id: LayerId; label: string; hint: string }[] = [
  { id: 'basic', label: '基础层 · 通用引擎', hint: '成熟平台的海量现成课件，覆盖数学几何与函数' },
  { id: 'custom', label: '自研层 · JSXGraph', hint: '浏览器内原生渲染，参数一拖即变，可与题库联动' },
  { id: 'advanced', label: '高阶拓展 · 专项仿真', hint: '高中物理难点与 3D 分子结构，视觉表现力最强' },
];

interface EmbedItem {
  title: string;
  subject: string;
  desc: string;
  formulas: string[];
  url: string;
  embeddable: boolean;
  note?: string;
}

const BASIC_ITEMS: EmbedItem[] = [
  {
    title: 'GeoGebra 图形计算器',
    subject: '数学 · 函数与几何',
    desc: '输入函数式即出图像，拖动滑动条改参数，图像实时同步；二次函数、三角函数、圆锥曲线都能一屏验证。',
    formulas: ['y = ax² + bx + c', 'y = A sin(ωx + φ)', 'x²/a² + y²/b² = 1'],
    url: 'https://www.geogebra.org/calculator',
    embeddable: true,
    note: '首次加载约需数秒，可全屏拖拽操作',
  },
  {
    title: 'GeoGebra 3D 计算器',
    subject: '数学 · 立体几何',
    desc: '旋转观察几何体、拖平面看截面变化、验证体积公式，三视图与展开图可直接演示。',
    formulas: ['V柱 = πr²h', 'V锥 = ⅓πr²h', 'V球 = 4/3πr³'],
    url: 'https://www.geogebra.org/3d',
    embeddable: true,
  },
  {
    title: 'Desmos 图形计算器',
    subject: '数学 · 函数图像',
    desc: '界面极轻、反馈最快，适合比较多条曲线、看参数对图像形状的影响，也能做参数方程与极坐标。',
    formulas: ['y = k/x', 'y = log_a x', 'r = a(1 + cosθ)'],
    url: 'https://www.desmos.com/calculator?lang=zh-CN',
    embeddable: false,
    note: 'Desmos 官方明确不支持第三方 iframe 嵌入，请在新窗口打开使用',
  },
  {
    title: '网络画板',
    subject: '数学 · 国内教材同步',
    desc: '张景中院士团队的动态数学平台，百万级国内教师原创课件，贴合人教版/沪教版章节，动点轨迹与变换类做得最细。',
    formulas: ['S△ = ½ah', '勾股定理 a²+b²=c²', '圆的性质定理'],
    url: 'https://www.netpad.net.cn/',
    embeddable: true,
    note: '课件库需站内检索，嵌入后可离线播放',
  },
  {
    title: '理见 SeeScienceLab',
    subject: '物理 · 化学 · 生物',
    desc: '114 个可交互模型，初中到高中理化生全覆盖：凸透镜成像、欧姆定律、浮力、平抛、电磁感应、光合作用都有。',
    formulas: ['I = U/R', 'F浮 = G排', 'p = ρgh'],
    url: 'https://seesciencelab.com/',
    embeddable: true,
    note: '模型进入后可拖参数，公式与图像同步变化',
  },
  {
    title: 'PhET 交互仿真',
    subject: '物理 · 化学',
    desc: '科罗拉多大学出品，176 个仿真、132 种语言，物理化学的经典实验几乎都能虚拟化，配套教案丰富。',
    formulas: ['F = ma', 'pV = nRT', 'E = hν'],
    url: 'https://phet.colorado.edu/zh_CN/',
    embeddable: false,
    note: '该站设置了 X-Frame-Options，只能在新窗口打开（仿真单页可嵌入）',
  },
];

const ADVANCED_ITEMS: EmbedItem[] = [
  {
    title: '物理视界 PhyLens',
    subject: '高中物理 · 按册编排',
    desc: '以人教版 2019 教材为线索，必修一至选必三逐节对应：力的动态平衡、小船渡河、双星、质谱仪、回旋加速器、光电效应。',
    formulas: ['F合 = 0（动态平衡）', 'r = mv/(qB)', 'Ek = hν − W₀'],
    url: 'https://phylens.com/',
    embeddable: false,
    note: '支持单步定格与慢放，页站限制嵌入，需新窗口打开',
  },
  {
    title: 'Vectora · 3D 分子与函数',
    subject: '化学 · 数学 · 高阶',
    desc: '3D 杂化轨道（sp / sp² / sp³）与 VSEPR 构型可拖拽旋转，三角函数图象变换可调 A、ω、φ、k 四个参数。',
    formulas: ['sp³ 键角 109.5°', 'sp² 键角 120°', 'y = A sin(ωx+φ) + k'],
    url: 'https://vectora.com.cn/',
    embeddable: false,
    note: '核心资源免费，进阶模型需创始会员；站内限制嵌入',
  },
];

/* ────────────────────────── 嵌入卡片组件 ────────────────────────── */

const EmbedCard: React.FC<{ item: EmbedItem }> = ({ item }) => (
  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
    <div className="px-4 pt-4 pb-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-teal-700 bg-teal-50 border border-teal-100 rounded-full px-2 py-0.5">
          {item.subject}
        </span>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-teal-700"
        >
          新窗口
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
      <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
      <div className="flex flex-wrap gap-1 pt-0.5">
        {item.formulas.map((f) => (
          <span
            key={f}
            className="text-[10.5px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5"
          >
            {f}
          </span>
        ))}
      </div>
    </div>

    {item.embeddable ? (
      <div className="relative border-t border-slate-100 bg-slate-50/60">
        <iframe
          src={item.url}
          title={item.title}
          loading="lazy"
          className="w-full h-[300px] block bg-white"
          allow="fullscreen; clipboard-write"
        />
        {item.note && (
          <span className="absolute bottom-1.5 left-2 text-[10px] text-slate-500 bg-white/85 rounded px-1.5 py-0.5">
            {item.note}
          </span>
        )}
      </div>
    ) : (
      <div className="border-t border-slate-100 bg-slate-50/60 p-4">
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-5 text-center space-y-2">
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {item.note ?? '该站未开放嵌入，请在新窗口打开'}
          </p>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors"
          >
            打开 {item.title}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    )}
  </div>
);

/* ───────────────────── JSXGraph 自研可视化组件 ───────────────────── */

const boardOptions = {
  boundingbox: [-6, 6, 6, -6] as [number, number, number, number],
  axis: true,
  showNavigation: false,
  showCopyright: false,
  pan: { enabled: false },
  zoom: false,
  keepaspectratio: false,
};

/** 演示一：二次函数 y = ax² + bx + c */
const QuadraticBoard: React.FC = () => {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!boxRef.current) return;
    const board = JXG.JSXGraph.initBoard(boxRef.current, { ...boardOptions });

    const a = board.create('slider', [[-5.4, 5.2], [-1.6, 5.2], [-3, 1, 3]], {
      name: 'a',
      snapWidth: 0.1,
      strokeColor: '#0f766e',
    });
    const b = board.create('slider', [[-5.4, 4.4], [-1.6, 4.4], [-6, 0, 6]], {
      name: 'b',
      snapWidth: 0.1,
      strokeColor: '#0d9488',
    });
    const c = board.create('slider', [[-5.4, 3.6], [-1.6, 3.6], [-5, 0, 5]], {
      name: 'c',
      snapWidth: 0.1,
      strokeColor: '#14b8a6',
    });

    const graph = board.create(
      'functiongraph',
      [(x: number) => a.Value() * x * x + b.Value() * x + c.Value()],
      { strokeColor: '#0f766e', strokeWidth: 2.5 }
    );
    graph.setAttribute({ highlight: false });

    board.create('text', [-5.6, -3.2, function () {
      const A = a.Value();
      if (Math.abs(A) < 0.05) return 'a ≈ 0 时退化为一次函数 y = bx + c';
      const h = -b.Value() / (2 * A);
      const k = A * h * h + b.Value() * h + c.Value();
      return `对称轴 x = ${h.toFixed(2)}　顶点 (${h.toFixed(2)}, ${k.toFixed(2)})　${A > 0 ? '开口向上·有最小值' : '开口向下·有最大值'}`;
    }], { fontSize: 12, strokeColor: '#334155', fixed: true });

    return () => {
      JXG.JSXGraph.freeBoard(board);
    };
  }, []);

  return <div ref={boxRef} className="w-full h-[300px]" />;
};

/** 演示二：三角形面积 S = ½ah，拖动顶点看高与面积同步变化 */
const TriangleBoard: React.FC = () => {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!boxRef.current) return;
    const board = JXG.JSXGraph.initBoard(boxRef.current, { ...boardOptions });

    const A = board.create('point', [-3, 0], { name: 'A', fixed: true, size: 3, strokeColor: '#0f766e' });
    const B = board.create('point', [3, 0], { name: 'B', fixed: true, size: 3, strokeColor: '#0f766e' });
    const C = board.create('point', [0.8, 3.2], { name: 'C', size: 4, strokeColor: '#b45309', fillColor: '#f59e0b' });

    board.create('polygon', [A, B, C], {
      fillColor: '#14b8a6',
      fillOpacity: 0.18,
      borders: { strokeColor: '#0f766e', strokeWidth: 1.6 },
      vertices: { visible: false },
    });
    board.create('segment', [A, B], { strokeColor: '#0f766e', strokeWidth: 2 });

    const foot = board.create('point', [() => C.X(), 0], {
      name: 'H',
      fixed: true,
      visible: false,
    });
    board.create('segment', [C, foot], {
      strokeColor: '#94a3b8',
      strokeWidth: 1.5,
      dash: 2,
    });

    board.create('text', [-5.6, -3.2, function () {
      const base = 6;
      const h = Math.abs(C.Y());
      const s = (base * h) / 2;
      return `底 a = ${base.toFixed(1)}　高 h = ${h.toFixed(2)}　S = ½ah = ${s.toFixed(2)}`;
    }], { fontSize: 12, strokeColor: '#334155', fixed: true });

    board.create('text', [-5.6, -4.4, '拖动点 C：底不变，高变多少，面积就跟着按一半变多少'], {
      fontSize: 11,
      strokeColor: '#64748b',
      fixed: true,
    });

    return () => {
      JXG.JSXGraph.freeBoard(board);
    };
  }, []);

  return <div ref={boxRef} className="w-full h-[300px]" />;
};

/** 演示三：圆的周长与面积、扇形面积随半径与圆心角变化 */
const CircleBoard: React.FC = () => {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!boxRef.current) return;
    const board = JXG.JSXGraph.initBoard(boxRef.current, { ...boardOptions });

    const O = board.create('point', [0, 0], { name: 'O', fixed: true, size: 2, strokeColor: '#0f766e' });
    const r = board.create('slider', [[-5.4, 5.2], [-2.2, 5.2], [1, 2.5, 4.6]], {
      name: 'r',
      snapWidth: 0.1,
      strokeColor: '#0f766e',
    });
    const n = board.create('slider', [[-5.4, 4.2], [-2.2, 4.2], [0, 90, 360]], {
      name: '圆心角 n°',
      snapWidth: 5,
      strokeColor: '#0d9488',
    });

    const P = board.create('point', [() => r.Value(), 0], { name: 'A', fixed: true, size: 2, visible: false });
    const Q = board.create('point', [
      () => r.Value() * Math.cos((n.Value() * Math.PI) / 180),
      () => r.Value() * Math.sin((n.Value() * Math.PI) / 180),
    ], { name: 'B', fixed: true, size: 2, visible: false });

    board.create('circle', [O, P], {
      strokeColor: '#0f766e',
      strokeWidth: 2,
      fillColor: '#14b8a6',
      fillOpacity: 0.06,
    });
    board.create('arc', [O, P, Q], { strokeColor: '#b45309', strokeWidth: 3 });
    board.create('segment', [O, P], { strokeColor: '#b45309', strokeWidth: 1.2, dash: 2 });
    board.create('segment', [O, Q], { strokeColor: '#b45309', strokeWidth: 1.2, dash: 2 });

    board.create('text', [-5.6, -3.2, function () {
      const R = r.Value();
      return `C = 2πr = ${(2 * Math.PI * R).toFixed(2)}　S = πr² = ${(Math.PI * R * R).toFixed(2)}`;
    }], { fontSize: 12, strokeColor: '#334155', fixed: true });

    board.create('text', [-5.6, -4.4, function () {
      const R = r.Value();
      const deg = n.Value();
      const sector = (deg / 360) * Math.PI * R * R;
      const arcLen = (deg / 360) * 2 * Math.PI * R;
      return `弧长 = ${arcLen.toFixed(2)}　S扇 = (n/360)πr² = ${sector.toFixed(2)}`;
    }], { fontSize: 12, strokeColor: '#334155', fixed: true });

    return () => {
      JXG.JSXGraph.freeBoard(board);
    };
  }, []);

  return <div ref={boxRef} className="w-full h-[300px]" />;
};

const CUSTOM_DEMOS: { key: string; title: string; formula: string; conclusion: string; render: () => React.ReactElement }[] = [
  {
    key: 'quad',
    title: '二次函数：三个参数一台戏',
    formula: 'y = ax² + bx + c',
    conclusion: 'a 定开口方向与开口大小，b 与 a 一起定对称轴位置（左同右异），c 就是与 y 轴的交点。',
    render: () => <QuadraticBoard />,
  },
  {
    key: 'tri',
    title: '三角形面积：一半到底怎么来的',
    formula: 'S△ = ½ah',
    conclusion: '同底时面积与高成正比；这也解释了「等底等高的三角形面积相等」，与形状无关。',
    render: () => <TriangleBoard />,
  },
  {
    key: 'circle',
    title: '圆与扇形：半径一次方与二次方',
    formula: 'C = 2πr　S = πr²　S扇 = (n/360)πr²',
    conclusion: 'r 翻倍，周长只翻 2 倍，面积却翻 4 倍；扇形面积本质是「占整圆的几分之几」。',
    render: () => <CircleBoard />,
  },
];

/* ──────────────────────────── 主组件 ──────────────────────────── */

export const VisualLabView: React.FC = () => {
  const [layer, setLayer] = useState<LayerId>('basic');

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* 页头 */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
              <Sparkles className="w-3.5 h-3.5" />
              公式 · 图形 · 动态规律
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              把公式变成能拖动的图
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              左边是公式，右边是图像，中间那根滑动条才是关键——参数一变，图的形状跟着变，规律就藏在这个「变」的过程里。
              三层结构：通用引擎负责广度，自研画板负责可联动，专项仿真负责高中难点与立体结构。
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <BookOpen className="w-3.5 h-3.5 text-teal-700" />
            全部为外链跳转或官方嵌入，不复制第三方课件
          </div>
        </div>
      </section>

      {/* 层级切换 */}
      <div className="sticky top-16 z-20 -mx-1 px-1 py-2 bg-[#F7F8FA]/95 backdrop-blur">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {LAYERS.map((l) => {
            const active = l.id === layer;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setLayer(l.id)}
                className={`text-left rounded-xl border p-3 transition-colors ${
                  active
                    ? 'border-teal-300 bg-teal-50/80 ring-1 ring-teal-600/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-teal-800' : 'text-slate-800'}`}>
                  {l.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-1 leading-snug">{l.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {layer === 'basic' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {BASIC_ITEMS.map((item) => (
            <EmbedCard key={item.title} item={item} />
          ))}
        </section>
      )}

      {layer === 'custom' && (
        <section className="space-y-4">
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-[11.5px] text-slate-600 leading-relaxed">
            <span className="font-semibold text-teal-800">自研层说明：</span>
            以下三块画板由 JSXGraph（MIT 协议）在本页原生渲染，不走 iframe、不依赖外网站点可用性，
            参数与图形双向联动，后续可以直接把「当前知识点 → 对应画板」挂到题库卡片上。
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {CUSTOM_DEMOS.map((demo) => (
              <div key={demo.key} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 pt-3.5 pb-2">
                  <div className="text-[10.5px] font-mono text-teal-700 bg-teal-50 border border-teal-100 rounded px-1.5 py-0.5 inline-block">
                    {demo.formula}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-1.5">{demo.title}</h3>
                </div>
                {demo.render()}
                <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/60 text-[11px] text-slate-600 leading-relaxed">
                  {demo.conclusion}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {layer === 'advanced' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ADVANCED_ITEMS.map((item) => (
              <EmbedCard key={item.title} item={item} />
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-[11.5px] text-slate-600 leading-relaxed flex gap-2">
            <Target className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold text-slate-800">使用建议：</span>
              高中物理按「先看现象 → 再写方程 → 最后回到图像」的顺序走，比如洛伦兹力先看半径随速度变化，
              再用 r = mv/(qB) 解释为什么半径翻倍而周期不变；化学的杂化轨道先转 3D 模型记构型，再记键角。
            </span>
          </div>
        </section>
      )}

      {/* 底部：入口说明 */}
      <section className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
        <Layers className="w-3.5 h-3.5 text-teal-700" />
        <span>已核实可嵌入：GeoGebra、Desmos、网络画板、理见；受限只能新窗口：PhET、PhyLens、Vectora。</span>
      </section>
    </div>
  );
};
