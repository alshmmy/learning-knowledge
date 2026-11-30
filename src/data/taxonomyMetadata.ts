import { KNOWLEDGE_NODES, NODE_MAP } from './k12Nodes';
import { KnowledgeNode, StageId, SubjectId, TextbookEdition } from '../types/curriculum';

export type DependencyStrength = 'hard' | 'soft';
export type CognitiveType = '概念理解' | '运算推导' | '综合建模' | '实验探究';

export interface NodeTaxonomyMeta {
  domain: string;
  chapter: string;
  shanghaiChapter: string;
  renjiaoChapter: string;
  cognitiveType: CognitiveType;
  standardCode: string;
  standardSummary: string;
  masteryCriteria: string[];
}

export interface DependencyEdge {
  fromId: string; // prerequisite
  toId: string;   // target
  strength: DependencyStrength;
  reason: string;
  isCrossSubject: boolean;
}

const SPECIFIC_META: Record<string, Partial<NodeTaxonomyMeta>> = {
  pri_math_arith: {
    domain: '数与代数',
    chapter: '人教版四-五年级 · 运算律与小数分数巧算',
    cognitiveType: '运算推导',
    standardCode: '义务教育课标(2022) · 第二/三学段 · 数与运算',
    standardSummary: '理解整数、小数、分数的四则运算律及逆用规律，形成稳健的算术变形直觉。',
    masteryCriteria: [
      '能准确逆用乘法分配律提取公因数（含拆 1 与凑整）',
      '添去括号时能严格处理前导减号与除号的变号规则',
      '能熟练互化常用分数（1/8、3/8、1/4、3/4）与小数百分数',
    ],
  },
  pri_math_ratio: {
    domain: '数与代数',
    chapter: '人教版六年级 · 分数除法、比与比例',
    cognitiveType: '综合建模',
    standardCode: '义务教育课标(2022) · 第三学段 · 数量关系',
    standardSummary: '在实际情境中识别单位“1”与正反比例关系，建立比与分数的等价转换模型。',
    masteryCriteria: [
      '能快速定位“是/占/比”后的单位“1”，区分乘法与除法',
      '能明确区分“比值（一个数）”与“最简整数比（a:b）”',
      '能通过乘积或商是否恒定判别正比例与反比例关系',
    ],
  },
  pri_math_geom: {
    domain: '图形与几何',
    chapter: '人教版五-六年级 · 多边形、圆与圆柱圆锥',
    cognitiveType: '概念理解',
    standardCode: '义务教育课标(2022) · 第三学段 · 图形的认识与测量',
    standardSummary: '通过割补、转化推导平面面积及圆柱圆锥体积公式，发展空间观念与等积守恒意识。',
    masteryCriteria: [
      '熟记并能推导三角形、梯形、圆及扇形的周长面积公式',
      '求半圆周长能主动加上直径 2r，求圆锥体积不漏系数 1/3',
      '能用等积变形与排水法求解组合图形与熔铸问题',
    ],
  },
  jun_math_eq: {
    domain: '数与代数',
    chapter: '人教版七-九年级 · 整式分式、方程与不等式',
    cognitiveType: '运算推导',
    standardCode: '义务教育课标(2022) · 第四学段 · 方程与不等式',
    standardSummary: '掌握字母代数推理、因式分解、分式增根检验及一元二次方程求根与判别式。',
    masteryCriteria: [
      '解含参二次方程能先检验二次项系数 a ≠ 0',
      '解分式方程去分母后能主动代入最简公分母验增根',
      '不等式乘除负数能主动变号，并熟练应用判别式与韦达定理',
    ],
  },
  jun_math_func: {
    domain: '函数与图像',
    chapter: '人教版八-九年级 · 一次、反比例与二次函数',
    cognitiveType: '综合建模',
    standardCode: '义务教育课标(2022) · 第四学段 · 函数',
    standardSummary: '建立平面直角坐标系下“解析式—图像—性质”数形结合桥梁，解决交点与最值问题。',
    masteryCriteria: [
      '能根据 k、b 与 a、b、c 符号快速画出函数草图与对称轴',
      '求自变量取值范围内的二次函数最值时能先判断对称轴是否在区间内',
      '能将一次函数与反比例函数交点问题转化为方程根问题求解',
    ],
  },
  jun_math_tri: {
    domain: '图形与几何',
    chapter: '人教版八-九年级 · 全等、相似三角形与勾股定理',
    cognitiveType: '运算推导',
    standardCode: '义务教育课标(2022) · 第四学段 · 图形的性质',
    standardSummary: '规范书写几何逻辑证明，掌握全等判定、相似模型及勾股定理逆定理分类讨论。',
    masteryCriteria: [
      '能警惕“SSA 不能判定全等”陷阱，准确选择 SSS/SAS/ASA/AAS/HL',
      '能识别“A字型”“8字型”“一线三等角”等典型相似基本图形',
      '未指明直角边或斜边时，能对勾股定理求第三边进行分类讨论',
    ],
  },
  jun_math_trig: {
    domain: '图形与几何',
    chapter: '人教版九年级下册 · 锐角三角函数与解直角三角形',
    cognitiveType: '综合建模',
    standardCode: '义务教育课标(2022) · 第四学段 · 图形的变化',
    standardSummary: '在直角三角形中建立边角比值关系，应用仰角、俯角与坡度解决实际测量问题。',
    masteryCriteria: [
      '能准确匹配 sin、cos、tan 对应的对边、邻边与斜边比值',
      '非直角三角形能通过作高转化为两个直角三角形求解',
      '熟记 30°、45°、60° 特殊角三角函数值及坡度 i = tanα 定义',
    ],
  },
  jun_math_circle: {
    domain: '图形与几何',
    chapter: '人教版九年级上册 · 圆的基本性质与切线',
    cognitiveType: '概念理解',
    standardCode: '义务教育课标(2022) · 第四学段 · 圆',
    standardSummary: '掌握垂径定理、圆周角定理及切线判定与性质，养成规范辅助线构造习惯。',
    masteryCriteria: [
      '会按“有切点连半径证垂直，无切点作垂直证等于半径”作辅助线',
      '注意弦所对圆周角存在优弧、劣弧两种互补情况',
      '能应用垂径定理构造直角三角形解决弦长、弦心距与半径计算',
    ],
  },
  sen_math_func: {
    domain: '函数与导数',
    chapter: '人教A版(2019)必修第一册 · 函数概念、指对幂函数',
    cognitiveType: '综合建模',
    standardCode: '高中数学课标(2017·2020修订) · 必修 · 函数',
    standardSummary: '掌握定义域优先原则与单调性、奇偶性、周期性综合推理，完成初中到高中的函数抽象跃迁。',
    masteryCriteria: [
      '研究函数性质与求解不等式时始终坚持“定义域优先”与对数真数 > 0',
      '复合函数单调性遵循“同增异减”，偶函数不等式会套用 f(|x|)',
      '指对数比较大小能主动引入中间量 0、1 或换底公式统一底数',
    ],
  },
  sen_math_deriv: {
    domain: '函数与导数',
    chapter: '人教A版(2019)选择性必修二 · 一元函数导数及其应用',
    cognitiveType: '运算推导',
    standardCode: '高中数学课标(2017·2020修订) · 选择性必修 · 导数',
    standardSummary: '利用导数几何意义与符号变化研究函数单调区间、极值、最值及含参零点存在性。',
    masteryCriteria: [
      '求切线方程前能区分“在点 P 处的切线”与“过点 P 的切线”',
      '由单调区间反推参数时能补齐 f\'(x) ≥ 0 的等号并检验常函数例外',
      '检验极值点时能同时验证导数为 0 且左右异号',
    ],
  },
  sen_math_trig: {
    domain: '三角与向量',
    chapter: '人教A版(2019)必修一/二 · 三角恒等变换与解三角形',
    cognitiveType: '运算推导',
    standardCode: '高中数学课标(2017·2020修订) · 必修 · 三角函数',
    standardSummary: '通过单位圆定义任意角三角函数，熟练应用诱导公式、辅助角公式与正余弦定理。',
    masteryCriteria: [
      '能依据角所在象限和“奇变偶不变、符号看象限”化简三角式',
      '应用正弦定理已知两边一角时能结合大边对大角检验增根与多解',
      '会通过辅助角公式 a sinx + b cosx 统一化简求最值与周期',
    ],
  },
  sen_math_conic: {
    domain: '解析几何',
    chapter: '人教A版(2019)选择性必修一 · 圆锥曲线的方程',
    cognitiveType: '综合建模',
    standardCode: '高中数学课标(2017·2020修订) · 选必 · 平面解析几何',
    standardSummary: '以“几何定义 + 联立韦达 + 设而不求”为核心工具处理椭圆、双曲线、抛物线轨迹与弦长面积问题。',
    masteryCriteria: [
      '设直线方程时能分类讨论斜率不存在情况，或优先设 x = my + t',
      '严格区分椭圆 a²=b²+c² 与双曲线 c²=a²+b² 及渐近线方程',
      '联立方程后能先检验二次项系数非零且 Δ > 0',
    ],
  },
  sen_math_prob: {
    domain: '概率与统计',
    chapter: '人教A版(2019)选择性必修三 · 计数原理与概率分布',
    cognitiveType: '综合建模',
    standardCode: '高中数学课标(2017·2020修订) · 选必 · 概率与统计',
    standardSummary: '准确辨析排列与组合、条件概率与独立事件，规范应用全概率公式与二项分布期望方差。',
    masteryCriteria: [
      '平均分组与分配问题能主动除以组数的阶乘避免重复计数',
      '能准确区分二项分布 B(n,p)（有放回）与超几何分布（无放回）',
      '求条件概率 P(B|A) 能明确缩小样本空间至事件 A 内部',
    ],
  },
};

const DEFAULT_DOMAIN_BY_SUBJECT: Record<SubjectId, string> = {
  math: '核心素养与建模',
  physics: '物质、运动与能量',
  chemistry: '化学反应与结构',
  biology: '生命系统与调节',
  chinese: '语言建构与鉴赏',
  english: '语法结构与语篇',
  history: '历史纵深与实证',
  geography: '人地协调与区域',
  politics: '法治思维与哲学',
  science: '科学探究与启蒙',
};

const STAGE_CHAPTER_PREFIX: Record<StageId, string> = {
  primary: '小学新课标 · 统编/人教版',
  junior: '初中新课标 · 统编/人教版',
  senior: '高中新课标 · 必修/选必',
};

const SHANGHAI_CHAPTER_OVERRIDE: Record<string, { grade: string; chapter: string }> = {
  pri_math_arith: { grade: '沪教三-五年级', chapter: '沪教版四上/五上 · 整数小数运算律与巧算' },
  pri_math_ratio: { grade: '沪教六年级(预备)', chapter: '沪教五四制六上第二至三章 · 分数与比和比例' },
  pri_math_geom: { grade: '沪教五下/六上', chapter: '沪教五四制 · 长方体与六上圆和扇形' },
  jun_math_eq: { grade: '沪教七下/八上/八下', chapter: '沪教版七上整式分式、八上一元二次方程与八下无理方程' },
  jun_math_func: { grade: '沪教八上/八下/九下', chapter: '沪教版八上正反比例、八下一次函数、九下二次函数' },
  jun_math_tri: { grade: '沪教七下/九上', chapter: '沪教版七下全等三角形、八上勾股、九上相似三角形' },
  jun_math_trig: { grade: '沪教九年级上册', chapter: '沪教版九上第二十五章 · 锐角的三角比（含 tan/cot）' },
  jun_math_circle: { grade: '沪教九年级下册', chapter: '沪教版九下第二十七章 · 圆与正多边形（含两圆位置关系）' },
  sen_math_func: { grade: '沪教高一必一第3-5章', chapter: '沪教版(2020)必修一 · 幂指对函数与函数性质' },
  sen_math_deriv: { grade: '沪教高二选必二第5章', chapter: '沪教版(2020)选必二第五章 · 导数及其应用' },
  sen_math_trig: { grade: '沪教高一必二第6-7章', chapter: '沪教版(2020)必修二 · 三角与三角函数、和差倍角' },
  sen_math_conic: { grade: '沪教高二选必一第2章', chapter: '沪教版(2020)选必一第二章 · 圆锥曲线' },
  sen_math_prob: { grade: '沪教高二选必二第6-7章', chapter: '沪教版(2020)选必二 · 排列组合二项式与概率分布' },
  jun_phy_mech: { grade: '沪教八年级上/下册', chapter: '沪教版(五四制)八年级 · 运动和力、二力平衡与摩擦力' },
  jun_phy_pressure: { grade: '沪教八下/九上', chapter: '沪教版(五四制)八下机械功功率、九上压强与阿基米德原理' },
  jun_phy_elec: { grade: '沪教九年级上下册', chapter: '沪教版(五四制)九年级 · 电路欧姆定律与电功率' },
  jun_phy_optics: { grade: '沪教八上/八下', chapter: '沪教版(五四制)八上光折射透镜、八下内能比热容' },
  jun_chem_eq: { grade: '沪教九年级上册', chapter: '沪教版九上 · 化学式、质量守恒与方程式计算' },
  jun_chem_solution: { grade: '沪教九年级下册', chapter: '沪教版九下 · 溶液组成与溶解度曲线' },
  jun_chem_acid: { grade: '沪教九年级下册', chapter: '沪教版九下 · 常见酸碱盐与金属活动性顺序' },
};

export function getNodeEditionGradeLabel(
  node: KnowledgeNode,
  edition: TextbookEdition = 'shanghai'
): string {
  if (edition === 'shanghai') {
    return (
      node.shanghaiGradeLabel ??
      SHANGHAI_CHAPTER_OVERRIDE[node.id]?.grade ??
      `沪教·${node.gradeLabel}`
    );
  }
  return node.renjiaoGradeLabel ?? `人教·${node.gradeLabel}`;
}

export function getNodeTaxonomyMeta(
  node: KnowledgeNode,
  edition: TextbookEdition = 'shanghai'
): NodeTaxonomyMeta {
  const custom = SPECIFIC_META[node.id];
  const defaultRenjiao =
    node.renjiaoChapter ??
    custom?.chapter ??
    `${STAGE_CHAPTER_PREFIX[node.stage]} · ${node.gradeLabel}`;
  const defaultShanghai =
    node.shanghaiChapter ??
    SHANGHAI_CHAPTER_OVERRIDE[node.id]?.chapter ??
    `上教版 / 沪教五四制（${getNodeEditionGradeLabel(node, 'shanghai')}）· ${node.title}`;

  return {
    domain: custom?.domain ?? DEFAULT_DOMAIN_BY_SUBJECT[node.subject],
    chapter: edition === 'shanghai' ? defaultShanghai : defaultRenjiao,
    shanghaiChapter: defaultShanghai,
    renjiaoChapter: defaultRenjiao,
    cognitiveType:
      custom?.cognitiveType ??
      (node.formulas.length >= 2 ? '运算推导' : '概念理解'),
    standardCode:
      edition === 'shanghai'
        ? `沪教五四制 / 上海新课标 · ${getNodeEditionGradeLabel(node, 'shanghai')}`
        : custom?.standardCode ??
          `人教统编六三制课标 · ${getNodeEditionGradeLabel(node, 'renjiao')}`,
    standardSummary: custom?.standardSummary ?? node.description,
    masteryCriteria:
      custom?.masteryCriteria ??
      node.keyDetails.slice(0, 3).map((d) => d.replace(/。$/, '')),
  };
}

export function getDependencyEdgeMeta(
  fromPreId: string,
  toNodeId: string
): DependencyEdge {
  const pre = NODE_MAP[fromPreId];
  const target = NODE_MAP[toNodeId];
  if (!pre || !target) {
    return {
      fromId: fromPreId,
      toId: toNodeId,
      strength: 'hard',
      reason: '需先掌握前置基础概念才能顺畅学习本节点。',
      isCrossSubject: false,
    };
  }

  const isCrossSubject = pre.subject !== target.subject;
  // Cross-subject prerequisites (like math -> physics/chemistry/geography) or wide stage jumps are marked soft unless foundational
  const strength: DependencyStrength = isCrossSubject ? 'soft' : 'hard';
  const reason = isCrossSubject
    ? `跨学科工具支撑：学习「${target.title}」需用到「${pre.title}」中的定量与推理方法。`
    : `同科纵向进阶：掌握「${pre.title}」是突破「${target.title}」的必要前置基础。`;

  return {
    fromId: fromPreId,
    toId: toNodeId,
    strength,
    reason,
    isCrossSubject,
  };
}

export interface LocalSubgraphNode {
  node: KnowledgeNode;
  layer: number; // negative = ancestors (-3, -2, -1), 0 = focus, +1 = direct dependents
  x: number;
  y: number;
}

export interface LocalSubgraphData {
  nodes: LocalSubgraphNode[];
  edges: DependencyEdge[];
  crossLinks: { fromId: string; toId: string; relation: string }[];
  totalAncestorCount: number;
  width: number;
  height: number;
}

export function getDirectDependents(nodeId: string): KnowledgeNode[] {
  return KNOWLEDGE_NODES.filter((n) => n.prerequisites.includes(nodeId));
}

/**
 * Computes a clean layered DAG centered around focusNodeId:
 * - Upward ancestors up to `maxAncestorDepth` (1, 2, 3, or 'all')
 * - Downward 1 layer of direct dependents
 * - Non-overlapping horizontal/vertical coordinates
 */
export function buildLocalSubgraph(
  focusNodeId: string,
  maxAncestorDepth: 1 | 2 | 3 | 'all',
  includeCrossSubject: boolean
): LocalSubgraphData {
  const focus = NODE_MAP[focusNodeId] ?? KNOWLEDGE_NODES[0];
  const depthMap = new Map<string, number>();
  depthMap.set(focus.id, 0);

  // BFS upward for ancestors
  const allAncestors = new Set<string>();
  const queue: { id: string; depth: number }[] = [{ id: focus.id, depth: 0 }];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currNode = NODE_MAP[current.id];
    if (!currNode) continue;

    for (const preId of currNode.prerequisites) {
      if (!NODE_MAP[preId]) continue;
      allAncestors.add(preId);
      const nextDepth = current.depth + 1;
      if (maxAncestorDepth !== 'all' && nextDepth > maxAncestorDepth) {
        continue;
      }
      const prevLayer = depthMap.get(preId);
      // Keep the deepest (furthest left/top) layer to avoid backward arrows
      if (prevLayer === undefined || -nextDepth < prevLayer) {
        depthMap.set(preId, -nextDepth);
        queue.push({ id: preId, depth: nextDepth });
      }
    }
  }

  // Direct dependents (layer +1)
  const directDependents = getDirectDependents(focus.id);
  for (const dep of directDependents) {
    if (!depthMap.has(dep.id)) {
      depthMap.set(dep.id, 1);
    }
  }

  // Group nodes by layer
  const byLayer = new Map<number, KnowledgeNode[]>();
  for (const [id, layer] of depthMap.entries()) {
    const n = NODE_MAP[id];
    if (!n) continue;
    const list = byLayer.get(layer) ?? [];
    list.push(n);
    byLayer.set(layer, list);
  }

  const sortedLayers = Array.from(byLayer.keys()).sort((a, b) => a - b);
  const colGap = 240;
  const rowGap = 104;
  const padX = 128;
  const padY = 80;

  let maxRowsInCol = 1;
  for (const list of byLayer.values()) {
    if (list.length > maxRowsInCol) maxRowsInCol = list.length;
  }

  const height = Math.max(380, padY * 2 + (maxRowsInCol - 1) * rowGap);
  const width = Math.max(760, padX * 2 + Math.max(1, sortedLayers.length - 1) * colGap);

  const positionedNodes: LocalSubgraphNode[] = [];
  sortedLayers.forEach((layer, colIdx) => {
    const list = byLayer.get(layer) ?? [];
    const totalColHeight = (list.length - 1) * rowGap;
    const startY = (height - totalColHeight) / 2;
    list.forEach((node, rowIdx) => {
      positionedNodes.push({
        node,
        layer,
        x: sortedLayers.length === 1 ? width / 2 : padX + colIdx * colGap,
        y: startY + rowIdx * rowGap,
      });
    });
  });

  // Collect edges between included nodes
  const includedIds = new Set(depthMap.keys());
  const edges: DependencyEdge[] = [];
  for (const id of includedIds) {
    const n = NODE_MAP[id];
    if (!n) continue;
    for (const preId of n.prerequisites) {
      if (includedIds.has(preId)) {
        edges.push(getDependencyEdgeMeta(preId, n.id));
      }
    }
  }

  const crossLinks: { fromId: string; toId: string; relation: string }[] = [];
  if (includeCrossSubject) {
    for (const link of focus.crossSubjectLinks) {
      if (NODE_MAP[link.targetId]) {
        if (!includedIds.has(link.targetId)) {
          // Place cross-subject neighbor gently on the right column or below focus
          const targetNode = NODE_MAP[link.targetId];
          positionedNodes.push({
            node: targetNode,
            layer: 1,
            x: width - padX + 40,
            y: Math.min(height - 56, 70 + crossLinks.length * 88),
          });
          includedIds.add(targetNode.id);
        }
        crossLinks.push({
          fromId: focus.id,
          toId: link.targetId,
          relation: link.relation,
        });
      }
    }
  }

  return {
    nodes: positionedNodes,
    edges,
    crossLinks,
    totalAncestorCount: allAncestors.size,
    width: Math.max(width, includeCrossSubject && crossLinks.length > 0 ? width + 90 : width),
    height,
  };
}

/**
 * Computes a bottom-up topological study path from diagnosed root cause nodes
 * up to the target node.
 */
export function computeRemediationPath(
  rootCauseIds: string[],
  targetNodeId: string
): KnowledgeNode[] {
  const orderedIds: string[] = [];
  const visited = new Set<string>();

  function dfs(id: string, allowedAncestors: Set<string>) {
    if (visited.has(id) || !allowedAncestors.has(id)) return;
    visited.add(id);
    const node = NODE_MAP[id];
    if (!node) return;
    for (const preId of node.prerequisites) {
      dfs(preId, allowedAncestors);
    }
    orderedIds.push(id);
  }

  // Collect all ancestors of targetNodeId plus rootCauseIds
  const relevant = new Set<string>(rootCauseIds);
  const stack = [targetNodeId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (relevant.has(id) && id !== targetNodeId) continue;
    relevant.add(id);
    const n = NODE_MAP[id];
    if (!n) continue;
    for (const p of n.prerequisites) {
      if (!relevant.has(p)) stack.push(p);
    }
  }

  // Only keep nodes that lie on or lead into root causes -> target
  const rootDescendants = new Set<string>(rootCauseIds);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of KNOWLEDGE_NODES) {
      if (
        relevant.has(n.id) &&
        !rootDescendants.has(n.id) &&
        n.prerequisites.some((p) => rootDescendants.has(p))
      ) {
        rootDescendants.add(n.id);
        changed = true;
      }
    }
  }

  dfs(targetNodeId, rootDescendants);
  for (const rId of rootCauseIds) {
    dfs(rId, rootDescendants);
  }

  return orderedIds
    .map((id) => NODE_MAP[id])
    .filter((n): n is KnowledgeNode => Boolean(n));
}
