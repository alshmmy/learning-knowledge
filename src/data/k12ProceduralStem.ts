import { Question, StageId, SubjectId } from '../types/curriculum';
import { NODE_MAP } from './k12Nodes';

function makeQuestion(
  id: string,
  nodeId: string,
  partial: Omit<Question, 'id' | 'stage' | 'gradeLabel' | 'subject' | 'knowledgeNodeId' | 'extensionQuestionIds'> & {
    extensionQuestionIds?: string[];
  }
): Question {
  const node = NODE_MAP[nodeId];
  return {
    id,
    stage: node.stage as StageId,
    gradeLabel: node.gradeLabel,
    subject: node.subject as SubjectId,
    knowledgeNodeId: nodeId,
    extensionQuestionIds: partial.extensionQuestionIds ?? [],
    ...partial,
  };
}

function buildChoice(
  id: string,
  nodeId: string,
  title: string,
  stem: string,
  options: string[],
  correctIndex: number,
  difficulty: '基础' | '进阶' | '压轴',
  analysis: string,
  problemType: string,
  errorPoint: string,
  rootCauseReason: string,
  rootCauseNodeId?: string
): Question {
  return makeQuestion(id, nodeId, {
    type: 'choice',
    title,
    stem,
    options,
    correctIndex,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType,
      errorPoint,
      rootCauseNodeId: rootCauseNodeId ?? nodeId,
      rootCauseReason,
    },
  });
}

function buildBlank(
  id: string,
  nodeId: string,
  title: string,
  stem: string,
  correctAnswers: string[],
  blankPlaceholder: string,
  difficulty: '基础' | '进阶' | '压轴',
  analysis: string,
  problemType: string,
  errorPoint: string,
  rootCauseReason: string,
  blankUnit?: string,
  rootCauseNodeId?: string
): Question {
  return makeQuestion(id, nodeId, {
    type: 'fill_blank',
    title,
    stem,
    correctAnswers,
    blankPlaceholder,
    blankUnit,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType,
      errorPoint,
      rootCauseNodeId: rootCauseNodeId ?? nodeId,
      rootCauseReason,
    },
  });
}

function buildJudge(
  id: string,
  nodeId: string,
  title: string,
  stem: string,
  correctJudge: boolean,
  difficulty: '基础' | '进阶' | '压轴',
  analysis: string,
  problemType: string,
  errorPoint: string,
  rootCauseReason: string
): Question {
  return makeQuestion(id, nodeId, {
    type: 'judge',
    title,
    stem,
    correctJudge,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType,
      errorPoint,
      rootCauseNodeId: nodeId,
      rootCauseReason,
    },
  });
}

function uniq4Options(correct: string, d1: string, d2: string, d3: string, slot: number): {
  options: string[];
  correctIndex: number;
} {
  const seen = new Set<string>([correct]);
  const distractors: string[] = [];
  for (const cand of [d1, d2, d3, `${correct}(变式)`, '以上都不对', '无法确定']) {
    if (!seen.has(cand) && distractors.length < 3) {
      seen.add(cand);
      distractors.push(cand);
    }
  }
  const idx = ((slot % 4) + 4) % 4;
  const options: string[] = [];
  let di = 0;
  for (let i = 0; i < 4; i++) {
    if (i === idx) options.push(correct);
    else options.push(distractors[di++]);
  }
  return { options, correctIndex: idx };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function fmtFrac(num: number, den: number): string {
  if (den === 0) return '0';
  const g = gcd(num, den);
  const n = num / g;
  const d = den / g;
  return d === 1 ? `${n}` : `${n}/${d}`;
}

export function generateProceduralStemQuestions(): Question[] {
  const out: Question[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `gen_${prefix}_${seq++}`;

  // ============================================================================
  // 1. 数学 (13 个节点，每节点 ~165 题 -> 共 2,145 题)
  // ============================================================================

  // 1.1 pri_math_arith (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = 12 + i;
      const k = (i % 9) + 1;
      const ans = a * 100;
      out.push(
        buildBlank(
          nextId('pma'),
          'pri_math_arith',
          `乘法分配律巧算专项 #${i + 1}`,
          `利用乘法分配律计算：${a} × ${100 - k} + ${a} × ${k} = ______。`,
          [`${ans}`],
          '输入整数结果',
          '基础',
          `逆用乘法分配律提取公因数 ${a}：${a} × (${100 - k} + ${k}) = ${a} × 100 = ${ans}。`,
          '分配律逆用提取公因数失误',
          `应提取公因数 ${a}，凑整 100 得 ${ans}。`,
          '未掌握 a×b + a×c = a×(b+c) 凑整技巧。'
        )
      );
    } else if (mode === 1) {
      const b = 15 + (i % 35);
      const c = 85 - (i % 35); // b + c = 100
      const a = 240 + i * 7;
      const ans = a - 100;
      const { options, correctIndex } = uniq4Options(
        `${ans}`,
        `${a - b + c}`,
        `${ans + 10}`,
        `${ans - 10}`,
        i
      );
      out.push(
        buildChoice(
          nextId('pma'),
          'pri_math_arith',
          `连减添括号变号巧算 #${i + 1}`,
          `算式 ${a} - ${b} - ${c} 的最简便准确计算结果是？`,
          options,
          correctIndex,
          '基础',
          `根据减法性质添括号变号：${a} - (${b} + ${c}) = ${a} - 100 = ${ans}。`,
          '添去括号符号未变号',
          `连减两个数等于减去这两个数的和（${b}+${c}=100），得 ${ans}。`,
          '括号前是减号时添括号内部未由减变加。'
        )
      );
    } else {
      const k = (i % 15) + 2;
      const mult = 8 * k;
      const ans = 1000 * k;
      out.push(
        buildBlank(
          nextId('pma'),
          'pri_math_arith',
          `125 凑整拆数巧算 #${i + 1}`,
          `简便计算：125 × ${mult} = ______。`,
          [`${ans}`],
          '输入乘积数值',
          '基础',
          `把 ${mult} 拆成 8 × ${k}，利用 125 × 8 = 1000，得 1000 × ${k} = ${ans}。`,
          '拆数凑整错误',
          `125 × 8 = 1000，再乘 ${k} 得 ${ans}。`,
          '125×8=1000 凑整拆因数组合不熟。'
        )
      );
    }
  }

  // 1.2 pri_math_ratio (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const salt = 10 + (i % 20) * 2;
      const waterInit = salt * ((i % 4) + 3);
      const addW = 20 + (i % 5) * 10;
      const total = salt + waterInit + addW;
      const ans = fmtFrac(salt, total);
      const d1 = fmtFrac(salt, waterInit + addW);
      const d2 = fmtFrac(salt, salt + waterInit);
      const d3 = fmtFrac(salt + 5, total);
      const { options, correctIndex } = uniq4Options(ans, d1, d2, d3, i);
      out.push(
        buildChoice(
          nextId('pmr'),
          'pri_math_ratio',
          `溶液加水稀释浓度比计算 #${i + 1}`,
          `将 ${salt} 克糖完全溶于 ${waterInit} 克水中，再向杯中加入 ${addW} 克水，此时糖占糖水的几分之几？`,
          options,
          correctIndex,
          '进阶',
          `糖不变为 ${salt} 克，加水后糖水总质量 = ${salt} + ${waterInit} + ${addW} = ${total} 克，故糖占糖水的 ${salt}/${total} = ${ans}。`,
          '分母漏加溶质或新增水量',
          `糖水总量应为 ${total} 克，糖占 ${ans}。`,
          '混淆“部分与部分比”及变化后“部分与整体比”。'
        )
      );
    } else if (mode === 1) {
      const r1 = (i % 4) + 2;
      const r2 = (i % 3) + 1;
      const unit = (i % 12) + 4;
      const total = (r1 + r2) * unit;
      const part1 = r1 * unit;
      out.push(
        buildBlank(
          nextId('pmr'),
          'pri_math_ratio',
          `按比例分配总量求解 #${i + 1}`,
          `学校将 ${total} 本科普图书按 ${r1} : ${r2} 的比分配给甲、乙两个班，甲班分得多少本图书？`,
          [`${part1}`, `${part1}本`],
          '输入整数',
          '基础',
          `总份数 = ${r1} + ${r2} = ${r1 + r2} 份，每份 ${total} ÷ ${r1 + r2} = ${unit} 本，甲班分得 ${r1} × ${unit} = ${part1} 本。`,
          '按比分配份数计算错误',
          `每份 ${unit} 本，甲班占 ${r1} 份共 ${part1} 本。`,
          '按比例分配未先求总份数与每份量。',
          '本'
        )
      );
    } else {
      const isDirect = i % 2 === 0;
      const stem = isDirect
        ? `判断题：在单价一定的情况下，购买同一型号练习本的总价与购买数量成正比例关系。`
        : `判断题：一条公路总长度一定，已经修完的长度与剩下未修的长度成反比例关系。`;
      const ans = isDirect;
      out.push(
        buildJudge(
          nextId('pmr'),
          'pri_math_ratio',
          `正反比例关系概念辨析 #${i + 1}`,
          stem,
          ans,
          '基础',
          isDirect
            ? '正确。总价 ÷ 数量 = 单价（商一定），符合正比例定义 y/x = k。'
            : '错误。已修 + 未修 = 总长（和一定，不是积一定），既不成正比例也不成反比例！',
          '正反比例判定标准混淆',
          isDirect ? '商一定成正比例' : '和一定不成反比例（反比例要求积一定）',
          '未区分“商一定(正比)”“积一定(反比)”与“和差一定(不成比例)”。'
        )
      );
    }
  }

  // 1.3 pri_math_geom (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const base = 6 + (i % 25);
      const height = 4 + ((i * 2) % 20);
      const ans = (base * height) / 2;
      out.push(
        buildBlank(
          nextId('pmg'),
          'pri_math_geom',
          `平行四边形与最大三角形面积 #${i + 1}`,
          `一个平行四边形底边长 ${base} cm、高 ${height} cm，在它里面画一个面积最大的三角形，这个三角形的面积是多少 cm²？`,
          [`${ans}`, `${ans}cm²`],
          '输入面积数值',
          '基础',
          `最大三角形与平行四边形等底等高，面积 = ${base} × ${height} ÷ 2 = ${ans} cm²。`,
          '三角形面积漏除以 2',
          `底乘高后需除以 2，得 ${ans} cm²。`,
          '等底等高三角形与平行四边形 1/2 面积关系遗忘。',
          'cm²'
        )
      );
    } else if (mode === 1) {
      const r = 2 + (i % 18);
      const vCone = (i % 15) + 10;
      const vCyl = vCone * 3;
      const { options, correctIndex } = uniq4Options(
        `${vCyl} cm³`,
        `${vCone} cm³`,
        `${vCone * 2} cm³`,
        `${vCyl + r} cm³`,
        i
      );
      out.push(
        buildChoice(
          nextId('pmg'),
          'pri_math_geom',
          `等底等高圆柱圆锥体积关系 #${i + 1}`,
          `已知一个圆锥的体积是 ${vCone} cm³，与它等底等高的圆柱体积是多少？`,
          options,
          correctIndex,
          '基础',
          `等底等高的圆柱体积是圆锥体积的 3 倍，故 V柱 = 3 × ${vCone} = ${vCyl} cm³。`,
          '圆柱圆锥 3 倍关系混淆',
          `等底等高时圆柱体积是圆锥的 3 倍，为 ${vCyl} cm³。`,
          '公式 V锥 = ⅓Sh 中的 1/3 系数对应关系不牢。'
        )
      );
    } else {
      const a = 5 + (i % 14);
      const b = 9 + (i % 16);
      const h = 4 + (i % 10) * 2;
      const area = ((a + b) * h) / 2;
      out.push(
        buildBlank(
          nextId('pmg'),
          'pri_math_geom',
          `梯形面积公式定量计算 #${i + 1}`,
          `一个梯形的上底为 ${a} m，下底为 ${b} m，高为 ${h} m，该梯形的面积是多少 m²？`,
          [`${area}`, `${area}m²`],
          '输入面积数值',
          '基础',
          `S梯 = (上底 + 下底) × 高 ÷ 2 = (${a} + ${b}) × ${h} ÷ 2 = ${area} m²。`,
          '梯形面积公式漏除以 2',
          `(${a}+${b})×${h}÷2 = ${area} m²。`,
          '梯形面积计算中忘记除以 2。',
          'm²'
        )
      );
    }
  }

  // 1.4 jun_math_eq (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const r1 = (i % 9) + 1;
      const r2 = ((i * 3) % 8) + 2;
      const sum = r1 + r2;
      const prod = r1 * r2;
      const ans = sum * sum - 2 * prod; // x1^2 + x2^2
      out.push(
        buildBlank(
          nextId('jme'),
          'jun_math_eq',
          `韦达定理求两根平方和 #${i + 1}`,
          `已知 x₁、x₂ 是一元二次方程 x² - ${sum}x + ${prod} = 0 的两个实数根，则 x₁² + x₂² 的值等于多少？`,
          [`${ans}`],
          '输入整数',
          '进阶',
          `由韦达定理 x₁+x₂ = ${sum}，x₁x₂ = ${prod}。利用完全平方变形：x₁²+x₂² = (x₁+x₂)² - 2x₁x₂ = ${sum}² - 2×${prod} = ${ans}。`,
          '完全平方变形漏减 2x₁x₂',
          `x₁²+x₂² = (x₁+x₂)² - 2x₁x₂ = ${ans}。`,
          '恒等变形 (a+b)² - 2ab 运用不熟练。'
        )
      );
    } else if (mode === 1) {
      const a = 2 + (i % 12);
      const b = 3 + (i % 11);
      const ans = a * a - b * b;
      const { options, correctIndex } = uniq4Options(
        `${ans}`,
        `${a * a + b * b}`,
        `${(a - b) * (a - b)}`,
        `${ans + 2}`,
        i
      );
      out.push(
        buildChoice(
          nextId('jme'),
          'jun_math_eq',
          `平方差公式化简计算 #${i + 1}`,
          `利用乘法公式计算 (${a} + ${b})(${a} - ${b}) 的结果是？`,
          options,
          correctIndex,
          '基础',
          `由平方差公式 (a+b)(a-b) = a² - b² = ${a}² - ${b}² = ${a * a} - ${b * b} = ${ans}。`,
          '平方差与完全平方公式混淆',
          `${a}² - ${b}² = ${ans}。`,
          '误写成 a² + b² 或 (a-b)²。'
        )
      );
    } else {
      const k = (i % 20) + 2;
      out.push(
        buildChoice(
          nextId('jme'),
          'jun_math_eq',
          `分式方程增根识别 #${i + 1}`,
          `关于 x 的分式方程 (x - ${k - 1})/(x - ${k}) = 1/(x - ${k}) + 3 去分母化为整式方程后解得 x = ${k}，则该分式方程的最终解为？`,
          [`x = ${k}`, `x = -${k}`, `x = ${k - 1}`, '原方程无解'],
          3,
          '进阶',
          `将 x = ${k} 代入最简公分母 (x - ${k}) 得 0，分母为零无意义，故 x = ${k} 为增根，原方程无解。`,
          '解分式方程未验根',
          `x = ${k} 使分母为 0，属增根，原方程无解。`,
          '去分母后未回代最简公分母检验。'
        )
      );
    }
  }

  // 1.5 jun_math_func (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const h = (i % 5) + 1;
      const kVal = (i % 7) - 3;
      const L = h - 2;
      const R = h + 1; //对称轴h在[L, R]内，离L远(距离2)
      const yMin = kVal;
      const yMax = (L - h) * (L - h) + kVal; // 4 + kVal
      const { options, correctIndex } = uniq4Options(
        `最小值 ${yMin}，最大值 ${yMax}`,
        `最小值 ${(R - h) * (R - h) + kVal}，最大值 ${yMax}`,
        `最小值 ${yMin}，最大值 ${(R - h) * (R - h) + kVal}`,
        `最小值 ${yMax}，最大值 ${yMin}`,
        i
      );
      out.push(
        buildChoice(
          nextId('jmf'),
          'jun_math_func',
          `二次函数闭区间最值分析 #${i + 1}`,
          `二次函数 y = (x - ${h})² + (${kVal})，当 ${L} ≤ x ≤ ${R} 时，y 的最小值和最大值分别是？`,
          options,
          correctIndex,
          '进阶',
          `开口向上，对称轴 x = ${h} 在 [${L}, ${R}] 内，故在顶点 x=${h} 处取最小值 ${yMin}；左端点 x=${L} 距对称轴更远(|${L}-${h}|=2 > 1)，故取最大值 ${yMax}。`,
          '忽视对称轴是否在区间内',
          `顶点在区间内最小值为 ${yMin}，远端 x=${L} 最大值为 ${yMax}。`,
          '机械比较区间端点而漏判抛物线顶点。'
        )
      );
    } else if (mode === 1) {
      const k = ((i % 15) + 2) * (i % 2 === 0 ? 2 : -2);
      const ans = Math.abs(k) / 2;
      out.push(
        buildBlank(
          nextId('jmf'),
          'jun_math_func',
          `反比例函数 k 的三角形面积意义 #${i + 1}`,
          `点 P 在反比例函数 y = ${k}/x 的图像上，过点 P 作 PA ⊥ x 轴于点 A，连接原点 O，则 △OAP 的面积是多少？`,
          [`${ans}`],
          '输入面积数值',
          '基础',
          `双曲线上一点向坐标轴作垂线与原点构成的直角三角形面积恒等于 ½|k| = ½ × ${Math.abs(k)} = ${ans}。`,
          '½|k| 与 |k| 混淆或面积带负号',
          `直角三角形面积 S = ½|k| = ${ans}。`,
          '反比例函数三角形(½|k|)与矩形(|k|)几何意义混淆。'
        )
      );
    } else {
      const m = (i % 6) + 2;
      const b = (i % 9) - 4;
      const x0 = (i % 4) + 1;
      const y0 = m * x0 + b;
      out.push(
        buildBlank(
          nextId('jmf'),
          'jun_math_func',
          `一次函数截距待定求解 #${i + 1}`,
          `已知一次函数 y = ${m}x + b 的图像经过点 (${x0}, ${y0})，则常数 b 的值是多少？`,
          [`${b}`],
          '输入 b 的值',
          '基础',
          `将点 (${x0}, ${y0}) 代入 y = ${m}x + b：${y0} = ${m}×${x0} + b ⇒ b = ${y0} - ${m * x0} = ${b}。`,
          '坐标代值移项符号出错',
          `b = ${y0} - ${m * x0} = ${b}。`,
          '待定系数法代入横纵坐标时移项粗心。'
        )
      );
    }
  }

  // 1.6 jun_math_tri (165 题)
  const triples = [
    [3, 4, 5],
    [5, 12, 13],
    [8, 15, 17],
    [7, 24, 25],
  ];
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    const [a0, b0, c0] = triples[i % triples.length];
    const scale = (i % 5) + 1;
    const a = a0 * scale;
    const b = b0 * scale;
    const c = c0 * scale;
    if (mode === 0) {
      out.push(
        buildBlank(
          nextId('jmt'),
          'jun_math_tri',
          `勾股定理求斜边长 #${i + 1}`,
          `在 Rt△ABC 中，∠C = 90°，两条直角边分别为 ${a} 和 ${b}，则斜边 AB 的长度是多少？`,
          [`${c}`],
          '输入斜边长度',
          '基础',
          `由勾股定理 AB = √(${a}² + ${b}²) = √(${a * a + b * b}) = ${c}。`,
          '勾股定理平方和开方失误',
          `斜边 = √(${a}² + ${b}²) = ${c}。`,
          '直角边与斜边对应位置写反或算术开方错误。'
        )
      );
    } else if (mode === 1) {
      const p = (i % 4) + 2;
      const q = p + 1;
      const baseArea = p * p * ((i % 3) + 2);
      const ans = q * q * ((i % 3) + 2);
      const { options, correctIndex } = uniq4Options(
        `${ans}`,
        `${(baseArea * q) / p}`,
        `${ans + p}`,
        `${baseArea * 2}`,
        i
      );
      out.push(
        buildChoice(
          nextId('jmt'),
          'jun_math_tri',
          `相似三角形面积比平方性质 #${i + 1}`,
          `两个相似三角形的相似比为 ${p} : ${q}，若较小三角形的面积是 ${baseArea}，则较大三角形的面积是多少？`,
          options,
          correctIndex,
          '基础',
          `相似三角形面积比等于相似比的平方 (${p}:${q})² = ${p * p}:${q * q}，故较大三角形面积 = ${baseArea} × ${q * q}/${p * p} = ${ans}。`,
          '面积比误用为等于相似比',
          `面积比是相似比的平方，答案为 ${ans}。`,
          '未对相似比进行平方就直接比例放大。'
        )
      );
    } else {
      const ok = i % 2 === 0;
      out.push(
        buildJudge(
          nextId('jmt'),
          'jun_math_tri',
          `三角形全等判定条件辨析 #${i + 1}`,
          ok
            ? `判断题：在两个直角三角形中，如果斜边和一条直角边对应相等（HL），那么这两个直角三角形一定全等。`
            : `判断题：只要两个三角形有两条边对应相等，且其中一条边的对角也相等（SSA），就一定能判定这两个三角形全等。`,
          ok,
          '基础',
          ok
            ? '正确。直角三角形独有的斜边直角边定理（HL）可以唯一确定直角三角形全等。'
            : '错误。SSA（边边角）不能判定一般三角形全等，易出现钝角与锐角两种不同三角形反例。',
          'SSA 与 HL 判定界限不清',
          ok ? '直角三角形 HL 定理成立' : '一般三角形 SSA 不能判定全等',
          '全等五大判定(SSS/SAS/ASA/AAS/HL)反例认识不足。'
        )
      );
    }
  }

  // 1.7 jun_math_trig (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    const [a0, b0, c0] = triples[i % triples.length];
    const scale = (i % 6) + 1;
    const a = a0 * scale;
    const b = b0 * scale;
    const c = c0 * scale;
    if (mode === 0) {
      const { options, correctIndex } = uniq4Options(
        `${a0}/${c0}`,
        `${b0}/${c0}`,
        `${a0}/${b0}`,
        `${b0}/${a0}`,
        i
      );
      out.push(
        buildChoice(
          nextId('jmtg'),
          'jun_math_trig',
          `锐角三角函数定义求 sinA #${i + 1}`,
          `在 Rt△ABC 中，∠C = 90°，∠A 的对边 BC = ${a}，邻边 AC = ${b}，则 sinA 的值等于？`,
          options,
          correctIndex,
          '基础',
          `由勾股定理得斜边 AB = ${c}，因此 sinA = 对边 / 斜边 = ${a} / ${c} = ${a0}/${c0}。`,
          '正弦与余弦/正切边比混淆',
          `sinA = 对边/斜边 = ${a0}/${c0}。`,
          '直角三角形边角比值定义未对照草图核对。'
        )
      );
    } else if (mode === 1) {
      const h = 5 + (i % 20);
      const ans = h * 2;
      out.push(
        buildBlank(
          nextId('jmtg'),
          'jun_math_trig',
          `30° 仰角坡道斜长计算 #${i + 1}`,
          `某无障碍斜坡与地面的夹角为 30°，如果斜坡垂直上升高度为 ${h} 米，则沿着斜坡行走的斜坡长度是多少米？`,
          [`${ans}`, `${ans}米`, `${ans}m`],
          '输入数值',
          '基础',
          `sin30° = 垂直高度 / 斜坡长度 = 1/2，故斜坡长度 = ${h} ÷ (1/2) = ${ans} 米。`,
          '30°直角三角形边角比例弄反',
          `30° 角所对直角边是斜边的一半，故斜坡长 ${ans} 米。`,
          'sin30° = 1/2 对应边与斜边乘除倒置。',
          '米'
        )
      );
    } else {
      const angles = [
        { expr: 'sin30° + cos60°', ans: '1', d1: '√3', d2: '1/2', d3: '√3/2' },
        { expr: 'tan45° + 2sin30°', ans: '2', d1: '1', d2: '√2', d3: '3' },
        { expr: '2cos30° × tan30°', ans: '1', d1: '√3', d2: '2', d3: '1/2' },
      ];
      const item = angles[i % angles.length];
      const { options, correctIndex } = uniq4Options(item.ans, item.d1, item.d2, item.d3, i);
      out.push(
        buildChoice(
          nextId('jmtg'),
          'jun_math_trig',
          `特殊角三角函数混合求值 #${i + 1}`,
          `计算三角函数式：${item.expr} 的准确值是？`,
          options,
          correctIndex,
          '基础',
          `代入 30°/45°/60° 特殊角三角函数值计算得 ${item.ans}。`,
          '特殊角三角函数值记忆混淆',
          `准确计算值为 ${item.ans}。`,
          '30°、45°、60° 正弦余弦正切表背诵不牢。'
        )
      );
    }
  }

  // 1.8 jun_math_circle (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const [d0, halfL0, r0] = triples[i % triples.length];
      const scale = (i % 4) + 1;
      const d = d0 * scale;
      const halfL = halfL0 * scale;
      const r = r0 * scale;
      const chord = halfL * 2;
      out.push(
        buildBlank(
          nextId('jmc'),
          'jun_math_circle',
          `垂径定理求圆的弦长 #${i + 1}`,
          `已知 ⊙O 的半径为 ${r} cm，圆心 O 到弦 AB 的距离（弦心距）为 ${d} cm，则弦 AB 的长度是多少 cm？`,
          [`${chord}`, `${chord}cm`],
          '输入弦长数值',
          '基础',
          `由垂径定理 R² = d² + (AB/2)²，半弦长 = √(${r}² - ${d}²) = ${halfL} cm，因此整条弦长 AB = 2 × ${halfL} = ${chord} cm。`,
          '只算出半弦长忘记乘以 2',
          `半弦长为 ${halfL} cm，整条弦 AB 长 ${chord} cm。`,
          '垂径定理得出半弦后漏掉乘以 2 求全弦长。',
          'cm'
        )
      );
    } else if (mode === 1) {
      const inscribed = 20 + (i % 55);
      const central = inscribed * 2;
      out.push(
        buildBlank(
          nextId('jmc'),
          'jun_math_circle',
          `同弧所对圆心角与圆周角转换 #${i + 1}`,
          `在 ⊙O 中，点 A、B、C 都在圆上，若优弧/劣弧 AB 所对的圆周角 ∠ACB = ${inscribed}°，则同弧所对的圆心角 ∠AOB 是多少度？`,
          [`${central}`, `${central}°`],
          '输入角度数',
          '基础',
          `同弧所对的圆心角等于圆周角的 2 倍，故 ∠AOB = 2 × ${inscribed}° = ${central}°。`,
          '圆心角与圆周角 2 倍关系用反',
          `圆心角为圆周角的 2 倍，即 ${central}°。`,
          '圆周角定理 2 倍对应关系记反。',
          '°'
        )
      );
    } else {
      const angA = 40 + (i % 90);
      const angC = 180 - angA;
      const { options, correctIndex } = uniq4Options(
        `${angC}°`,
        `${angA}°`,
        `${90 - (angA % 45)}°`,
        `${360 - angA}°`,
        i
      );
      out.push(
        buildChoice(
          nextId('jmc'),
          'jun_math_circle',
          `圆内接四边形对角互补 #${i + 1}`,
          `四边形 ABCD 内接于 ⊙O，已知 ∠A = ${angA}°，则其对角 ∠C 的度数是？`,
          options,
          correctIndex,
          '基础',
          `圆内接四边形的对角互补（和为 180°），故 ∠C = 180° - ${angA}° = ${angC}°。`,
          '误认为对角相等',
          `圆内接四边形对角互补，∠C = ${angC}°。`,
          '将平行四边形对角相等错套用于圆内接四边形。'
        )
      );
    }
  }

  // 1.9 sen_math_func (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = (i % 6) + 1;
      const xVal = (i % 5) + 2;
      const fxPos = xVal * xVal + a * xVal;
      const ans = -fxPos;
      out.push(
        buildBlank(
          nextId('smf'),
          'sen_math_func',
          `奇函数对称求值 #${i + 1}`,
          `已知 f(x) 是定义在 R 上的奇函数，当 x > 0 时 f(x) = x² + ${a}x，则 f(-${xVal}) = ______。`,
          [`${ans}`],
          '输入整数',
          '基础',
          `先算 f(${xVal}) = ${xVal}² + ${a}×${xVal} = ${fxPos}，由奇函数 f(-x) = -f(x) 得 f(-${xVal}) = ${ans}。`,
          '未先变号直接代入正区间式',
          `f(-${xVal}) = -f(${xVal}) = ${ans}。`,
          '奇函数定义与分段定义域结合失误。'
        )
      );
    } else if (mode === 1) {
      const exp = (i % 5) + 1;
      const p1 = Math.pow(2, exp);
      const base = 2;
      const m = (i % 4) + 1;
      const val = p1 * Math.pow(2, m);
      const ans = exp + m;
      const { options, correctIndex } = uniq4Options(
        `${ans}`,
        `${exp * m}`,
        `${Math.abs(exp - m) + 1}`,
        `${ans + 2}`,
        i
      );
      out.push(
        buildChoice(
          nextId('smf'),
          'sen_math_func',
          `同底对数相加化简 #${i + 1}`,
          `计算 log₂(${p1}) + log₂(${Math.pow(base, m)}) 的值等于？`,
          options,
          correctIndex,
          '基础',
          `由 logₐM + logₐN = logₐ(MN)，原式 = log₂(${val}) = log₂(2^${ans}) = ${ans}。`,
          '对数乘法与加法法则混淆',
          `原式 = log₂(2^${ans}) = ${ans}。`,
          '误把同底对数相加算成相乘。'
        )
      );
    } else {
      const T = (i % 6) + 2;
      const k = (i % 8) + 1;
      const x0 = (i % 3) + 1;
      const y0 = ((i * 3) % 10) - 2;
      out.push(
        buildBlank(
          nextId('smf'),
          'sen_math_func',
          `周期函数递推求值 #${i + 1}`,
          `已知函数 f(x) 满足对任意实数均有 f(x + ${T}) = f(x)，且 f(${x0}) = ${y0}，则 f(${x0 + k * T}) 的值是？`,
          [`${y0}`],
          '输入函数值',
          '基础',
          `由 f(x + ${T}) = f(x) 知函数周期为 ${T}，故 f(${x0 + k * T}) = f(${x0} + ${k}×${T}) = f(${x0}) = ${y0}。`,
          '周期函数周期公式误判',
          `因周期为 ${T}，函数值保持不变为 ${y0}。`,
          '周期函数整数倍平移不变性掌握不熟。'
        )
      );
    }
  }

  // 1.10 sen_math_deriv (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = (i % 4) + 1; // 极值点 ±a
      const c = (i % 9) - 3;
      // f(x) = x^3 - 3a^2 x + c => f'(x) = 3(x^2 - a^2)
      const fMax = -2 * a * a * a + 0 + 4 * a * a * a; // 算准确: f(-a) = -a^3 + 3a^3 + c = 2a^3 + c
      const localMax = 2 * a * a * a + c;
      const localMin = -2 * a * a * a + c;
      const _unused = fMax;
      void _unused;
      const { options, correctIndex } = uniq4Options(
        `极大值 ${localMax}，极小值 ${localMin}`,
        `极大值 ${localMin}，极小值 ${localMax}`,
        `极大值 ${localMax + 2}，极小值 ${localMin}`,
        `极大值 ${a}，极小值 -${a}`,
        i
      );
      out.push(
        buildChoice(
          nextId('smd'),
          'sen_math_deriv',
          `三次函数极值求解 #${i + 1}`,
          `函数 f(x) = x³ - ${3 * a * a}x + (${c}) 在 R 上的极大值和极小值分别是？`,
          options,
          correctIndex,
          '进阶',
          `f'(x) = 3x² - ${3 * a * a} = 3(x+${a})(x-${a})，驻点为 -${a}（极大）和 ${a}（极小）。代入得 f(-${a}) = ${localMax}，f(${a}) = ${localMin}。`,
          '极大极小值点代入算错或颠倒',
          `极大值 f(-${a})=${localMax}，极小值 f(${a})=${localMin}。`,
          '导数零点变号判断与代入验算失误。'
        )
      );
    } else if (mode === 1) {
      const k = (i % 10) + 1;
      const x0 = 1;
      // y = x^3 + kx at x=1 -> y' = 3x^2 + k -> k_tan = 3 + k
      const slope = 3 * x0 * x0 + k;
      out.push(
        buildBlank(
          nextId('smd'),
          'sen_math_deriv',
          `导数几何意义求切线斜率 #${i + 1}`,
          `曲线 y = x³ + ${k}x 在点 (1, ${1 + k}) 处的切线斜率 k 是多少？`,
          [`${slope}`],
          '输入斜率数值',
          '基础',
          `求导得 y' = 3x² + ${k}，将 x = 1 代入得切线斜率 k = 3×1² + ${k} = ${slope}。`,
          '幂函数求导公式系数遗漏',
          `y' = 3x² + ${k}，在 x=1 处斜率为 ${slope}。`,
          '(xⁿ)\' = nxⁿ⁻¹ 求导公式运用不熟。'
        )
      );
    } else {
      const b = (i % 8) + 2;
      // y = b*ln(x) + x^2 at x=1 -> y'(1) = b + 2
      const slope = b + 2;
      out.push(
        buildBlank(
          nextId('smd'),
          'sen_math_deriv',
          `对数复合多项式求导 #${i + 1}`,
          `已知函数 f(x) = ${b}ln x + x²，则导数值 f'(1) 等于多少？`,
          [`${slope}`],
          '输入导数值',
          '基础',
          `f'(x) = ${b}/x + 2x，代入 x = 1 得 f'(1) = ${b}/1 + 2×1 = ${slope}。`,
          '(ln x)\'=1/x 记忆失误',
          `f'(1) = ${b} + 2 = ${slope}。`,
          '基本初等函数导数公式表不熟练。'
        )
      );
    }
  }

  // 1.11 sen_math_trig (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const [a0, b0, c0] = triples[i % triples.length];
      const scale = (i % 5) + 1;
      const a = a0 * scale;
      const b = b0 * scale;
      const c = c0 * scale;
      out.push(
        buildBlank(
          nextId('smt'),
          'sen_math_trig',
          `辅助角公式求正余弦线性和最大值 #${i + 1}`,
          `函数 f(x) = ${a} sin x + ${b} cos x 的最大值是多少？`,
          [`${c}`],
          '输入最大值',
          '基础',
          `由辅助角公式 f(x) = √(${a}² + ${b}²) sin(x + φ) = ${c} sin(x + φ)，故最大值为 ${c}。`,
          '直接把两系数相加',
          `最大值应为 √(${a}²+${b}²) = ${c}，不能算成 ${a + b}。`,
          '忽略 sinx 与 cosx 不能同时取 1。'
        )
      );
    } else if (mode === 1) {
      // 余弦定理：a, b 夹角 60° (c^2 = a^2 + b^2 - ab) 或 120°
      // 用精确构造：设 c 为未知边，已知 a=b=k，夹角60°=>c=k (太简单)，用 a=3k, b=8k, C=60° => c^2 = 9+64-24 = 49 => c=7k!
      const k = (i % 10) + 1;
      const a = 3 * k;
      const b = 8 * k;
      const c = 7 * k;
      out.push(
        buildBlank(
          nextId('smt'),
          'sen_math_trig',
          `余弦定理求解第三边长 #${i + 1}`,
          `在 △ABC 中，已知 a = ${a}，b = ${b}，∠C = 60°，则边 c 的长度是多少？`,
          [`${c}`],
          '输入边长整数',
          '进阶',
          `由余弦定理 c² = a² + b² - 2ab cosC = ${a * a} + ${b * b} - 2×${a}×${b}×½ = ${c * c}，故 c = ${c}。`,
          '余弦定理公式漏掉系数 2 或符号写错',
          `c² = ${a}² + ${b}² - ${a * b} = ${c * c}，故 c = ${c}。`,
          '余弦定理 c² = a² + b² - 2ab cosC 公式记混。'
        )
      );
    } else {
      const k = (i % 6) + 2;
      const { options, correctIndex } = uniq4Options(
        `${2 * k}`,
        `${k}`,
        `${k * 4}`,
        `${k + 2}`,
        i
      );
      out.push(
        buildChoice(
          nextId('smt'),
          'sen_math_trig',
          `正弦定理解外接圆直径 #${i + 1}`,
          `在 △ABC 中，∠A = 30°，其对边 a = ${k}，则 △ABC 外接圆的直径 2R 等于？`,
          options,
          correctIndex,
          '基础',
          `由正弦定理 a / sinA = 2R，故 2R = ${k} / sin30° = ${k} / (1/2) = ${2 * k}。`,
          '求成半径 R 或乘除颠倒',
          `外接圆直径 2R = a / sinA = ${2 * k}。`,
          '正弦定理与外接圆直径 2R 关系不熟。'
        )
      );
    }
  }

  // 1.12 sen_math_conic (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const [b0, c0, a0] = triples[i % triples.length];
      const scale = (i % 4) + 1;
      const a = a0 * scale;
      const b = b0 * scale;
      const c = c0 * scale;
      const ecc = fmtFrac(c, a);
      const { options, correctIndex } = uniq4Options(
        ecc,
        fmtFrac(b, a),
        fmtFrac(a, c),
        fmtFrac(c, b),
        i
      );
      out.push(
        buildChoice(
          nextId('smc'),
          'sen_math_conic',
          `椭圆标准方程离心率求解 #${i + 1}`,
          `椭圆方程 x²/${a * a} + y²/${b * b} = 1 的离心率 e 等于？`,
          options,
          correctIndex,
          '基础',
          `a² = ${a * a}，b² = ${b * b} ⇒ c = √(a² - b²) = ${c}，离心率 e = c/a = ${c}/${a} = ${ecc}。`,
          '椭圆 c 与 b 勾股位置混淆',
          `c = ${c}，e = c/a = ${ecc}。`,
          '椭圆满足 a² = b² + c² 且 0 < e < 1。'
        )
      );
    } else if (mode === 1) {
      const pHalf = (i % 12) + 1;
      const p = pHalf * 2;
      const x0 = (i % 15) + 2;
      const dist = x0 + pHalf;
      out.push(
        buildBlank(
          nextId('smc'),
          'sen_math_conic',
          `抛物线焦半径公式求距离 #${i + 1}`,
          `已知抛物线 y² = ${2 * p}x 上一点 P 的横坐标为 ${x0}，则点 P 到抛物线焦点 F 的距离是多少？`,
          [`${dist}`],
          '输入距离数值',
          '基础',
          `由 2p = ${2 * p} 得 p/2 = ${pHalf}，根据抛物线焦半径公式 |PF| = x₀ + p/2 = ${x0} + ${pHalf} = ${dist}。`,
          'p 与 p/2 混淆',
          `|PF| = x₀ + p/2 = ${x0} + ${pHalf} = ${dist}。`,
          '抛物线焦半径公式中的 p/2 漏除以 2。'
        )
      );
    } else {
      const [a0, b0, c0] = triples[i % triples.length];
      const scale = (i % 4) + 1;
      const a = a0 * scale;
      const b = b0 * scale;
      const c = c0 * scale;
      out.push(
        buildBlank(
          nextId('smc'),
          'sen_math_conic',
          `双曲线焦距 2c 计算 #${i + 1}`,
          `双曲线 x²/${a * a} - y²/${b * b} = 1 的焦距（两焦点之间的距离 2c）是多少？`,
          [`${2 * c}`],
          '输入焦距数值',
          '基础',
          `双曲线中 c² = a² + b² = ${a * a} + ${b * b} = ${c * c}，故半焦距 c = ${c}，焦距 2c = ${2 * c}。`,
          '焦距 2c 漏乘 2 或把 c²=a²+b² 算成减法',
          `c = ${c}，焦距 2c = ${2 * c}。`,
          '双曲线 a、b、c 关系（c 最大）及焦距 2c 定义不清。'
        )
      );
    }
  }

  // 1.13 sen_math_prob (165 题)
  for (let i = 0; i < 165; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const n = 4 + (i % 4); // 4..7 人
      // 相邻排列 (n-1)! * 2
      let fact = 1;
      for (let k = 2; k <= n - 1; k++) fact *= k;
      const ans = fact * 2;
      const { options, correctIndex } = uniq4Options(
        `${ans}`,
        `${fact}`,
        `${fact * n}`,
        `${ans + 12}`,
        i
      );
      out.push(
        buildChoice(
          nextId('smp'),
          'sen_math_prob',
          `捆绑法排列人数变式 #${i + 1}`,
          `${n} 名同学排成一排，其中甲、乙两人必须相邻站在一起，共有多少种不同的排法？`,
          options,
          correctIndex,
          '基础',
          `把甲乙捆绑成 1 个整体，与其余 ${n - 2} 人共 ${n - 1} 个元素全排列 A(${n - 1},${n - 1}) = ${fact}，甲乙内部互换 A(2,2)=2，共 ${ans} 种。`,
          '漏乘捆绑内部排列 A(2,2)',
          `${fact} × 2 = ${ans} 种。`,
          '捆绑法第二步内部松绑排列遗漏。'
        )
      );
    } else if (mode === 1) {
      const n = ((i % 8) + 2) * 5;
      const pNum = (i % 4) + 1; // p = pNum / 5
      const mean = (n * pNum) / 5;
      out.push(
        buildBlank(
          nextId('smp'),
          'sen_math_prob',
          `二项分布数学期望计算 #${i + 1}`,
          `随机变量 X 服从二项分布 X ~ B(${n}, ${pNum}/5)，则 X 的数学期望 E(X) 等于多少？`,
          [`${mean}`],
          '输入期望数值',
          '基础',
          `二项分布期望公式 E(X) = np = ${n} × (${pNum}/5) = ${mean}。`,
          '二项分布期望公式记错',
          `E(X) = n·p = ${mean}。`,
          '二项分布均值 np 与方差 np(1-p) 公式混淆。'
        )
      );
    } else {
      const pA = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8][i % 7];
      const pB = [0.5, 0.4, 0.5, 0.6, 0.5, 0.5, 0.5][i % 7];
      const ansNum = Math.round((1 - (1 - pA) * (1 - pB)) * 100) / 100;
      out.push(
        buildBlank(
          nextId('smp'),
          'sen_math_prob',
          `独立事件“至少发生一次”概率 #${i + 1}`,
          `某系统由 A、B 两个独立元件并联备份，A 正常工作的概率为 ${pA}，B 正常工作的概率为 ${pB}，则系统至少有一个元件正常工作的概率是？（填写小数）`,
          [`${ansNum}`, `${ansNum.toFixed(2)}`],
          '输入小数概率',
          '基础',
          `利用对立事件：两元件同时失效概率为 (1-${pA})×(1-${pB})，故至少一个正常工作概率 = 1 - (1-${pA})(1-${pB}) = ${ansNum}。`,
          '误将独立事件概率直接相加或只算积事件',
          `1 - (1-${pA})(1-${pB}) = ${ansNum}。`,
          '对立事件“正难则反”模型应用不熟。'
        )
      );
    }
  }

  // ============================================================================
  // 2. 科学 / 物理 (11 个节点，每节点 160 题 -> 共 1,760 题)
  // ============================================================================

  // 2.1 pri_sci_force (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const l1 = (i % 6) + 2;
      const l2 = (i % 4) + 1;
      const f2 = ((i % 10) + 2) * l1;
      const f1 = (f2 * l2) / l1;
      out.push(
        buildBlank(
          nextId('psf'),
          'pri_sci_force',
          `杠杆平衡定量实验计算 #${i + 1}`,
          `一轻质杠杆支点左侧挂着重 ${f2} N 的钩码，阻力臂为 ${l2} cm；支点右侧动力臂为 ${l1} cm，要使杠杆水平平衡，右侧至少需要施加多大的竖直向下拉力？（单位 N）`,
          [`${f1}`, `${f1}N`],
          '输入力的数值',
          '基础',
          `由杠杆平衡条件 F₁·L₁ = F₂·L₂ 得 F₁ = (${f2} × ${l2}) / ${l1} = ${f1} N。`,
          '杠杆力臂乘积关系对应反了',
          `F₁ = ${f2} × ${l2} ÷ ${l1} = ${f1} N。`,
          '动力×动力臂 = 阻力×阻力臂 未找准对应力臂。',
          'N'
        )
      );
    } else {
      const t = (i % 5) + 2;
      const v = (i % 12) + 3;
      const s = v * t;
      const { options, correctIndex } = uniq4Options(
        `${v} m/s`,
        `${s} m/s`,
        `${v + 2} m/s`,
        `${t} m/s`,
        i
      );
      out.push(
        buildChoice(
          nextId('psf'),
          'pri_sci_force',
          `机械运动平均速度计算 #${i + 1}`,
          `一辆玩具小车沿着直线轨道在 ${t} 秒内均匀行驶了 ${s} 米，这辆小车的运动速度是？`,
          options,
          correctIndex,
          '基础',
          `v = s / t = ${s} ÷ ${t} = ${v} m/s。`,
          '速度公式路程与时间乘除搞反',
          `v = ${s} / ${t} = ${v} m/s。`,
          '平均速度基本公式不熟。'
        )
      );
    }
  }

  // 2.2 pri_sci_circuit (160 题)
  const conductors = [
    ['铁钉', true], ['铜丝', true], ['铅笔芯（石墨）', true], ['铝片', true],
    ['塑料尺', false], ['干木棒', false], ['陶瓷勺', false], ['橡胶手套', false],
  ] as const;
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const [mat, isCond] = conductors[i % conductors.length];
      const round = Math.floor(i / conductors.length) + 1;
      out.push(
        buildJudge(
          nextId('psc'),
          'pri_sci_circuit',
          `导体与绝缘体材料判别 #${round}-${(i % conductors.length) + 1}`,
          `判断题（第 ${round} 组实测）：将「${mat}」接入简单闭合电路检测器中，如果电源和灯泡均完好，小灯泡能够被点亮（说明该物体属于良导体）。`,
          isCond,
          '基础',
          isCond
            ? `正确。「${mat}」容易导电，属于常见导体，接入电路能形成通路点亮灯泡。`
            : `错误。「${mat}」在干燥常温下几乎不导电，属于绝缘体，无法形成持续电流点亮小灯泡。`,
          '常见导体与绝缘体分类混淆',
          `「${mat}」属于${isCond ? '导体' : '绝缘体'}。`,
          '生活常见物质导电属性记忆不牢固。'
        )
      );
    } else {
      const turns = 30 + (i % 20) * 5;
      const cells = (i % 3) + 1;
      const { options, correctIndex } = uniq4Options(
        '增加电池节数并增加线圈缠绕匝数',
        '仅将电池正负极对调安装',
        '减少一半线圈缠绕匝数',
        '把铁芯抽出换用塑料棒',
        i
      );
      out.push(
        buildChoice(
          nextId('psc'),
          'pri_sci_circuit',
          `电磁铁磁力增强实验方案 #${i + 1}`,
          `实验室用 ${cells} 节干电池和缠绕 ${turns} 匝漆包线的铁钉制成一个电磁铁，想让它吸起更多大头针（增大磁力），有效的改进措施是？`,
          options,
          correctIndex,
          '基础',
          `电磁铁磁力与电流强弱（电池节数）和线圈匝数正相关，同时铁芯能大幅增强磁场。仅调换正负极只会改变南北极而不增强磁力。`,
          '混淆磁极方向因素与磁力强弱因素',
          '增加电池节数（强电流）与增加匝数可增强磁力。',
          '控制变量法探究电磁铁两个结论记混。'
        )
      );
    }
  }

  // 2.3 pri_sci_life (160 题)
  const ecosystems = [
    ['草原', '青草', '野兔', '猎鹰'],
    ['池塘', '浮游植物', '小鱼', '白鹭'],
    ['森林', '松树叶', '松毛虫', '啄木鸟'],
    ['稻田', '水稻', '蝗虫', '青蛙'],
    ['海洋', '硅藻', '磷虾', '企鹅'],
  ];
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    const [eco, prod, p1, p2] = ecosystems[i % ecosystems.length];
    if (mode === 0) {
      const { options, correctIndex } = uniq4Options(
        `${prod} → ${p1} → ${p2}`,
        `阳光 → ${prod} → ${p1} → ${p2}`,
        `${prod} ← ${p1} ← ${p2}`,
        `${prod} → ${p1} → ${p2} → 腐生真菌`,
        i
      );
      out.push(
        buildChoice(
          nextId('psl'),
          'pri_sci_life',
          `${eco}生态系统食物链写法 #${i + 1}`,
          `某研学小组观察「${eco}」生态系统后记录下生物关系，以下食物链书写完全符合科学规范的是？`,
          options,
          correctIndex,
          '基础',
          `食物链必须从生产者（${prod}）开始，依次指向各级消费者（${p1} → ${p2}），不包含阳光和分解者，且箭头指向捕食者。`,
          '食物链箭头反向或混入非生物/分解者',
          `规范写法为：${prod} → ${p1} → ${p2}。`,
          '食物链起点、终点与箭头方向三大铁律掌握不牢。'
        )
      );
    } else {
      const isAnimal = i % 2 === 0;
      out.push(
        buildJudge(
          nextId('psl'),
          'pri_sci_life',
          `动植物体结构层次对比 #${i + 1}`,
          isAnimal
            ? `判断题（变式 #${i + 1}）：与高等绿色开花植物相比，人体和哺乳动物的结构层次中多出了“系统”这一层级（细胞→组织→器官→系统→个体）。`
            : `判断题（变式 #${i + 1}）：一棵完整的向日葵植株由细胞直接组成各种系统，再构成植物体。`,
          isAnimal,
          '基础',
          isAnimal
            ? '正确。动物体层次为细胞→组织→器官→系统→个体；植物体无“系统”层次。'
            : '错误。绿色开花植物体没有“系统”这一结构层次，六大器官直接构成植物体。',
          '动植物结构层次混淆',
          '动物有“系统”层次，植物无“系统”层次。',
          '生物体结构层次顺序记忆混乱。'
        )
      );
    }
  }

  // 2.4 jun_phy_mech (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const m = 2 + (i % 30);
      const fPull = 8 + (i % 20);
      const { options, correctIndex } = uniq4Options(
        `${fPull} N，方向水平向左`,
        `${m * 10} N，方向水平向左`,
        `${fPull * 2} N，方向水平向右`,
        `0 N（处于平衡状态不受摩擦）`,
        i
      );
      out.push(
        buildChoice(
          nextId('jpm'),
          'jun_phy_mech',
          `水平匀速直线运动二力平衡求摩擦 #${i + 1}`,
          `质量为 ${m} kg 的木箱在水平地面上受到一个大小为 ${fPull} N、水平向右的拉力作用，恰好向右做匀速直线运动。此时木箱受到的滑动摩擦力大小和方向分别是？`,
          options,
          correctIndex,
          '基础',
          `匀速直线运动属于平衡状态，水平方向合力为 0，因此滑动摩擦力与拉力是一对平衡力：大小等于 ${fPull} N，方向水平向左。`,
          '误把重力当成摩擦力或判为不受力',
          `二力平衡 ⇒ 摩擦力等于拉力 ${fPull} N，方向向左。`,
          '二力平衡“等大反向”规律在运动物体受力分析中应用不熟。'
        )
      );
    } else {
      const m = ((i % 25) + 2) * 0.5;
      const gVal = m * 10;
      out.push(
        buildBlank(
          nextId('jpm'),
          'jun_phy_mech',
          `物体重力定量计算 #${i + 1}`,
          `（g 取 10 N/kg）一个质量为 ${m} kg 的实心金属块，它在地球表面受到的重力大小是多少 N？`,
          [`${gVal}`, `${gVal}N`],
          '输入重力数值',
          '基础',
          `由重力公式 G = mg = ${m} × 10 = ${gVal} N。`,
          '质量与重力单位混淆',
          `G = ${m} × 10 = ${gVal} N。`,
          'G = mg 计算未乘以 g = 10 N/kg。',
          'N'
        )
      );
    }
  }

  // 2.5 jun_phy_pressure (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const m = ((i % 25) + 2) * 0.2;
      const vCm3 = Math.round(m * 1000);
      out.push(
        buildBlank(
          nextId('jpp'),
          'jun_phy_pressure',
          `漂浮物块排开水的体积计算 #${i + 1}`,
          `（ρ水 = 1.0×10³ kg/m³，g = 10 N/kg）质量为 ${m.toFixed(1)} kg 的塑料浮标漂浮在水面上静止，它排开水的体积是多少 cm³？`,
          [`${vCm3}`, `${vCm3}cm³`],
          '输入体积 cm³',
          '进阶',
          `漂浮时 F浮 = G = ${(m * 10).toFixed(1)} N，排开水的质量等于物重对应质量 ${m.toFixed(1)} kg = ${vCm3} g，故 V排 = ${vCm3} cm³。`,
          'm³ 与 cm³ 单位换算出错',
          `排开水质量等于物体质量 ${vCm3} g，对应体积 ${vCm3} cm³。`,
          '漂浮平衡条件 F浮 = G 与单位换算不熟练。',
          'cm³'
        )
      );
    } else if (mode === 1) {
      const hCm = 10 + (i % 40) * 5;
      const pPa = hCm * 100; // ρgh = 1000 * 10 * (hCm/100) = 100 * hCm
      out.push(
        buildBlank(
          nextId('jpp'),
          'jun_phy_pressure',
          `液体压强深度换算计算 #${i + 1}`,
          `（ρ水 = 1.0×10³ kg/m³，g = 10 N/kg）蓄水池水面下方竖直深度 h = ${hCm} cm 处，水产生的压强是多少 Pa？`,
          [`${pPa}`, `${pPa}Pa`],
          '输入压强 Pa',
          '基础',
          `先把深度化为国际单位 h = ${(hCm / 100).toFixed(2)} m，则 p = ρgh = 1000 × 10 × ${(hCm / 100).toFixed(2)} = ${pPa} Pa。`,
          '厘米未换算成米直接代入',
          `h = ${(hCm / 100).toFixed(2)} m，p = ${pPa} Pa。`,
          '液体压强计算中长度单位未先换算为国际单位米(m)。',
          'Pa'
        )
      );
    } else {
      const gObj = 100 * ((i % 8) + 3);
      const n = (i % 3) + 2; // 2,3,4段绳
      const fPull = Math.round(gObj / (n * 0.8)); // 保证干净
      const gExact = Math.round(fPull * n * 0.8);
      const eta = Math.round((gExact / (n * fPull)) * 100);
      out.push(
        buildBlank(
          nextId('jpp'),
          'jun_phy_pressure',
          `滑轮组机械效率求解 #${i + 1}`,
          `用承重绳子段数 n = ${n} 的滑轮组匀速竖直提升重为 ${gExact} N 的货物，绳端拉力 F = ${fPull} N，该滑轮组的机械效率是多少 %？（取整数）`,
          [`${eta}`, `${eta}%`],
          '输入整数百分比',
          '进阶',
          `η = W有 / W总 = G / (nF) = ${gExact} / (${n} × ${fPull}) × 100% ≈ ${eta}%。`,
          '滑轮组绳子段数 n 漏乘',
          `η = G / (nF) = ${eta}%。`,
          '机械效率公式中总功距离 s = nh 对应 n 倍漏算。',
          '%'
        )
      );
    }
  }

  // 2.6 jun_phy_elec (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const r1 = 5 + (i % 10);
      const r2 = 5 + ((i * 2) % 15);
      const cur = ((i % 5) + 1) * 0.2; // 0.2 .. 1.0 A
      const uTotal = Math.round((r1 + r2) * cur * 10) / 10;
      const p1 = Math.round(cur * cur * r1 * 100) / 100;
      out.push(
        buildBlank(
          nextId('jpe'),
          'jun_phy_elec',
          `串联电路分压功率计算 #${i + 1}`,
          `电阻 R₁ = ${r1} Ω 与 R₂ = ${r2} Ω 串联在电压为 ${uTotal} V 的电源两端，求通电时电阻 R₁ 消耗的电功率是多少 W？（保留最多两位小数）`,
          [`${p1}`, `${p1}W`],
          '输入功率 W',
          '进阶',
          `串联总电阻 R = ${r1 + r2} Ω，电路电流 I = ${uTotal} / ${r1 + r2} = ${cur.toFixed(1)} A，故 P₁ = I²R₁ = (${cur.toFixed(1)})² × ${r1} = ${p1} W。`,
          '误将电源总电压直接代入 U²/R₁',
          `先求串联电流 I = ${cur.toFixed(1)} A，再用 I²R₁ 得 ${p1} W。`,
          '串联分压下各元件电压不等于电源电压。',
          'W'
        )
      );
    } else {
      const r1 = 10 + (i % 4) * 10;
      const r2 = r1; // 并联等阻清晰或2倍阻
      const rEq = r1 / 2;
      const u = ((i % 4) + 1) * rEq;
      const iTotal = u / rEq;
      const { options, correctIndex } = uniq4Options(
        `${iTotal} A`,
        `${iTotal / 2} A`,
        `${iTotal * 2} A`,
        `${u / (r1 + r2)} A`,
        i
      );
      out.push(
        buildChoice(
          nextId('jpe'),
          'jun_phy_elec',
          `并联电路干路总电流计算 #${i + 1}`,
          `两个阻值均为 ${r1} Ω 的定值电阻并联接在 ${u} V 电源两端，则干路上的总电流是多少？`,
          options,
          correctIndex,
          '基础',
          `每条支路电流 I支 = ${u} / ${r1} = ${iTotal / 2} A，两条支路并联干路总电流 I总 = 2 × ${iTotal / 2} = ${iTotal} A（等价于总电阻 ${rEq} Ω）。`,
          '把并联电阻当成串联电阻相加计算',
          `并联分流各自通过 ${iTotal / 2} A，干路总电流为 ${iTotal} A。`,
          '并联电路总电阻越小干路电流越大的规律不熟。'
        )
      );
    }
  }

  // 2.7 jun_phy_optics (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const f = 10 + (i % 6) * 2;
      const uType = i % 3; // 0: >2f, 1: f<u<2f, 2: <f
      const u = uType === 0 ? f * 2 + 6 : uType === 1 ? f + 4 : Math.max(2, f - 4);
      const correctDesc =
        uType === 0
          ? '倒立、缩小的实像（照相机原理）'
          : uType === 1
          ? '倒立、放大的实像（投影仪原理）'
          : '正立、放大的虚像（放大镜原理）';
      const { options, correctIndex } = uniq4Options(
        correctDesc,
        uType === 0 ? '倒立、放大的实像（投影仪原理）' : '倒立、缩小的实像（照相机原理）',
        uType === 2 ? '倒立、放大的实像（投影仪原理）' : '正立、放大的虚像（放大镜原理）',
        '正立、等大的实像',
        i
      );
      out.push(
        buildChoice(
          nextId('jpo'),
          'jun_phy_optics',
          `凸透镜成像性质判定 #${i + 1}`,
          `某凸透镜的焦距 f = ${f} cm，当点燃的蜡烛放在距离凸透镜主光轴上物距 u = ${u} cm 处时，在光屏或人眼一侧所成像的性质是？`,
          options,
          correctIndex,
          '基础',
          `焦距 f=${f}cm，2f=${2 * f}cm。物距 u=${u}cm 属于${
            uType === 0 ? 'u > 2f' : uType === 1 ? 'f < u < 2f' : 'u < f'
          }，故成${correctDesc}。`,
          '一倍焦距/二倍焦距区间判断混淆',
          `u=${u}cm 与 f=${f}cm 比对得：${correctDesc}。`,
          '“1倍焦距分虚实，2倍焦距分大小”口诀应用不熟。'
        )
      );
    } else {
      const m = (i % 5) + 1;
      const t0 = 15 + (i % 15);
      const dt = 10 * ((i % 6) + 2); // 20..70
      const tEnd = t0 + dt;
      const qVal = Math.round(4.2 * m * dt * 10) / 10; // × 10^3 J
      out.push(
        buildBlank(
          nextId('jpo'),
          'jun_phy_optics',
          `水的比热容吸热计算 #${i + 1}`,
          `（c水 = 4.2×10³ J/(kg·℃)）将 ${m} kg 初温为 ${t0}℃ 的水加热升高到 ${tEnd}℃，水吸收的热量是多少 × 10³ J？（保留一位小数或整数）`,
          [`${qVal}`],
          '输入系数数字',
          '基础',
          `Δt = ${tEnd} - ${t0} = ${dt}℃，Q = cmΔt = 4.2×10³ × ${m} × ${dt} = ${qVal} × 10³ J。`,
          '把末温直接当作温差 Δt',
          `温差 Δt = ${dt}℃，Q = ${qVal} × 10³ J。`,
          '比热容计算末温与升高温度区分失误。',
          '× 10³ J'
        )
      );
    }
  }

  // 2.8 sen_phy_force (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const m1 = (i % 6) + 2;
      const m2 = (i % 5) + 1;
      const fTotal = (m1 + m2) * ((i % 4) + 2);
      const tension = (m2 * fTotal) / (m1 + m2);
      out.push(
        buildBlank(
          nextId('spf'),
          'sen_phy_force',
          `光滑水平面连接体轻绳张力计算 #${i + 1}`,
          `光滑水平面上用轻绳连接两个物块 A（质量 ${m1} kg）和 B（质量 ${m2} kg），现用水平向右的恒力 F = ${fTotal} N 拉动物块 A，使 A、B 一起向右匀加速运动，则中间轻绳的拉力 T 大小是多少 N？`,
          [`${tension}`, `${tension}N`],
          '输入拉力数值',
          '进阶',
          `整体法加速度 a = F / (m₁+m₂) = ${fTotal / (m1 + m2)} m/s²；再隔离后面的 B，T = m₂·a = ${m2} × ${fTotal / (m1 + m2)} = ${tension} N。`,
          '整体与隔离内力公式比例写反',
          `轻绳拉着后面质量 ${m2} kg 的 B，故 T = m₂/(m₁+m₂)·F = ${tension} N。`,
          '连接体内力分担比例应乘被拖动物块质量而非受力物块质量。',
          'N'
        )
      );
    } else {
      const v0 = 4 + (i % 10) * 2;
      const a = (i % 4) + 2;
      const t = (i % 5) + 1;
      const dist = v0 * t + 0.5 * a * t * t;
      out.push(
        buildBlank(
          nextId('spf'),
          'sen_phy_force',
          `匀加速直线运动位移公式 #${i + 1}`,
          `汽车以初速度 v₀ = ${v0} m/s 做加速度为 a = ${a} m/s² 的匀加速直线运动，经过 t = ${t} s 后的位移是多少 m？`,
          [`${dist}`, `${dist}m`],
          '输入位移 m',
          '基础',
          `由位移公式 x = v₀t + ½at² = ${v0}×${t} + ½×${a}×${t}² = ${dist} m。`,
          '匀变速位移公式漏乘 1/2',
          `x = ${v0 * t} + ${0.5 * a * t * t} = ${dist} m。`,
          '运动学位移公式 ½at² 系数遗漏。',
          'm'
        )
      );
    }
  }

  // 2.9 sen_phy_energy (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const v0 = 5 + (i % 15);
      const t = (i % 5) + 1; // 1..5 s
      const h = 5 * t * t;
      const x = v0 * t;
      out.push(
        buildBlank(
          nextId('spe'),
          'sen_phy_energy',
          `平抛运动水平射程计算 #${i + 1}`,
          `（g = 10 m/s²）物体从高度 h = ${h} m 的平台以初速度 v₀ = ${v0} m/s 水平抛出，不计空气阻力，它落地时的水平射程 x 是多少 m？`,
          [`${x}`, `${x}m`],
          '输入水平位移 m',
          '基础',
          `先由竖直自由落体 h = ½gt² ⇒ ${h} = 5t² ⇒ t = ${t} s；水平匀速射程 x = v₀t = ${v0} × ${t} = ${x} m。`,
          '平抛落地时间算错',
          `落地时间 t = √(2h/g) = ${t} s，射程 x = ${x} m。`,
          '平抛两方向分运动时间等时性连接不熟。',
          'm'
        )
      );
    } else {
      const m = (i % 6) + 2;
      const v1 = 2 + (i % 4);
      const v2 = v1 + 4;
      const wTotal = 0.5 * m * (v2 * v2 - v1 * v1);
      out.push(
        buildBlank(
          nextId('spe'),
          'sen_phy_energy',
          `动能定理求合外力总功 #${i + 1}`,
          `质量为 ${m} kg 的小车速率从 v₁ = ${v1} m/s 加速到 v₂ = ${v2} m/s，在此过程中合外力对小车做的总功是多少 J？`,
          [`${wTotal}`, `${wTotal}J`],
          '输入功的数值 J',
          '基础',
          `由动能定理 W合 = ΔEk = ½mv₂² - ½mv₁² = ½×${m}×(${v2 * v2} - ${v1 * v1}) = ${wTotal} J。`,
          '误用 ½m(v₂ - v₁)² 代替动能差',
          `动能变化量为 ½m(v₂² - v₁²) = ${wTotal} J，绝不是 ½m(v₂-v₁)²！`,
          '动能差计算把平方差算成差的平方。',
          'J'
        )
      );
    }
  }

  // 2.10 sen_phy_momentum (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const m1 = (i % 4) + 1;
      const m2 = m1 * ((i % 3) + 1);
      const v1 = (m1 + m2) * ((i % 3) + 1);
      const vCo = (m1 * v1) / (m1 + m2);
      out.push(
        buildBlank(
          nextId('spm'),
          'sen_phy_momentum',
          `完全非弹性碰撞共同速度 #${i + 1}`,
          `光滑水平面上，质量为 ${m1} kg 的滑块以 ${v1} m/s 的速度撞向静止的质量为 ${m2} kg 的木块并粘在一起，碰后二者的共同速度是多少 m/s？`,
          [`${vCo}`, `${vCo}m/s`],
          '输入共同速度',
          '基础',
          `由动量守恒 m₁v₁ = (m₁ + m₂)v共 ⇒ ${m1}×${v1} = ${m1 + m2}·v共 ⇒ v共 = ${vCo} m/s。`,
          '总质量忘记相加',
          `v共 = ${m1 * v1} ÷ (${m1} + ${m2}) = ${vCo} m/s。`,
          '粘在一起共速模型总质量为 m₁+m₂。',
          'm/s'
        )
      );
    } else {
      const m1 = 60; // 人 60 kg
      const m2 = 120 + (i % 5) * 60; // 船
      const l = 3 + (i % 6);
      const ratio = m1 + m2;
      const xBoat = Math.round(((m1 * l) / ratio) * 100) / 100;
      const xBoatStr = Number.isInteger(xBoat) ? `${xBoat}` : `${fmtFrac(m1 * l, ratio)}`;
      const { options, correctIndex } = uniq4Options(
        `${xBoatStr} m`,
        `${l} m`,
        `${fmtFrac(m2 * l, ratio)} m`,
        `0 m`,
        i
      );
      out.push(
        buildChoice(
          nextId('spm'),
          'sen_phy_momentum',
          `人船反冲模型位移分配 #${i + 1}`,
          `质量为 60 kg 的人站在静止于平静水面（不计水阻力）质量为 ${m2} kg、长为 ${l} m 的小船左端。当人从船左端走到右端时，小船向右（反方向）后退的距离是多少？`,
          options,
          correctIndex,
          '进阶',
          `系统水平动量守恒（人船模型）：m人·x人 = m船·x船 且 x人 + x船 = L，故 x船 = m人·L / (m人 + m船) = ${m1 * l}/${ratio} = ${xBoatStr} m。`,
          '把人相对船的位移当成人对地位移',
          `船后退距离 x船 = m人L/(m人+m船) = ${xBoatStr} m。`,
          '人船反冲模型平均动量守恒 x₁+x₂=L 推导不熟。'
        )
      );
    }
  }

  // 2.11 sen_phy_field (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const r = (i % 5) + 1;
      const e = 2 * r * ((i % 4) + 2); // 保证 E^2/(4r) 干净
      const pMax = (e * e) / (4 * r);
      out.push(
        buildBlank(
          nextId('spfd'),
          'sen_phy_field',
          `闭合电路最大输出功率计算 #${i + 1}`,
          `已知电源电动势 E = ${e} V，内阻 r = ${r} Ω，调节外电路滑动变阻器阻值 R，该电源能达到的最大输出功率是多少 W？`,
          [`${pMax}`, `${pMax}W`],
          '输入最大输出功率 W',
          '进阶',
          `当外电阻 R = r = ${r} Ω 时电源输出功率最大，P出max = E² / (4r) = ${e}² / (4×${r}) = ${pMax} W。`,
          '把总功率 E²/(2r) 当成输出功率',
          `最大输出功率 Pmax = E²/(4r) = ${pMax} W。`,
          '内外电阻相等时电源效率 50%，输出功率最大为 E²/(4r)。',
          'W'
        )
      );
    } else {
      const q = (i % 5) + 1; // 1..5 C? 用微库或简单数值
      const u1 = 10 + (i % 20);
      const u2 = u1 + 4 + (i % 10);
      const w = q * (u2 - u1);
      out.push(
        buildBlank(
          nextId('spfd'),
          'sen_phy_field',
          `静电场电势差做功计算 #${i + 1}`,
          `将带电量为 q = +${q} C 的试探电荷，从电势 φ₁ = ${u1} V 的 A 点移动到电势 φ₂ = ${u2} V 的 B 点，电场力做的功 W_AB 是多少 J？（注意正负号）`,
          [`${-w}`, `${-w}J`],
          '输入功（带正负号）',
          '进阶',
          `U_AB = φ_A - φ_B = ${u1} - ${u2} = -${u2 - u1} V，电场力做功 W = qU_AB = ${q} × (-${u2 - u1}) = ${-w} J（克服电场力做功）。`,
          '电势差 A 到 B 写成 φ_B - φ_A 搞反符号',
          `正电荷从低电势移向高电势，电场力做负功 ${-w} J。`,
          '电势差定义 U_AB = φ_A - φ_B 顺序弄反。',
          'J'
        )
      );
    }
  }

  // 2.12 sen_phy_mag (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const b = ((i % 4) + 1) * 0.5;
      const l = ((i % 5) + 2) * 0.2;
      const v = 5 + (i % 10);
      const emf = Math.round(b * l * v * 100) / 100;
      out.push(
        buildBlank(
          nextId('spmg'),
          'sen_phy_mag',
          `动生电动势 E = BLv 计算 #${i + 1}`,
          `在磁感应强度 B = ${b} T 的匀强磁场中，有效长度为 L = ${l.toFixed(1)} m 的直导线垂直磁感线以 v = ${v} m/s 平动切割磁感线，产生的感应电动势 E 是多少 V？`,
          [`${emf}`],
          '输入电压 V',
          '基础',
          `由动生电动势公式 E = BLv = ${b} × ${l.toFixed(1)} × ${v} = ${emf} V。`,
          '小数乘法位数错误',
          `E = BLv = ${emf} V。`,
          'E = BLv 计算粗心。',
          'V'
        )
      );
    } else {
      const nTurns = 10 + (i % 10) * 5;
      const dPhi = ((i % 4) + 1) * 0.2; // Wb
      const rTotal = (i % 5) + 2;
      const qVal = Math.round(((nTurns * dPhi) / rTotal) * 100) / 100;
      const { options, correctIndex } = uniq4Options(
        `${qVal} C`,
        `${Math.round((dPhi / rTotal) * 100) / 100} C`,
        `${Math.round(nTurns * dPhi * 100) / 100} C`,
        `${qVal * 2} C`,
        i
      );
      out.push(
        buildChoice(
          nextId('spmg'),
          'sen_phy_mag',
          `法拉第电磁感应电荷量公式 #${i + 1}`,
          `一个匝数 n = ${nTurns}、总电阻 R = ${rTotal} Ω 的闭合线圈，在磁场中某段时间内磁通量均匀变化了 ΔΦ = ${dPhi.toFixed(1)} Wb，此过程中流过线圈截面的电荷量 q 是多少？`,
          options,
          correctIndex,
          '进阶',
          `由感应电荷量结论 q = I平均·Δt = n·ΔΦ / R总 = ${nTurns} × ${dPhi.toFixed(1)} / ${rTotal} = ${qVal} C（与变化快慢时间 Δt 无关）。`,
          '计算感应电荷量漏乘线圈匝数 n',
          `q = nΔΦ/R = ${qVal} C。`,
          '法拉第定律 E = nΔΦ/Δt 推导电量时漏掉匝数 n。'
        )
      );
    }
  }

  // ============================================================================
  // 3. 化学 (7 个节点，每节点 160 题 -> 共 1,120 题)
  // ============================================================================

  // 3.1 jun_chem_eq (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      // 2H2 + O2 -> 2H2O 质量比 1 : 8 : 9
      const h2 = 2 + (i % 10) * 2;
      const o2Need = h2 * 8;
      const o2Given = o2Need + 4 + (i % 12); // O2 过量
      const h2o = h2 + o2Need;
      out.push(
        buildBlank(
          nextId('jce'),
          'jun_chem_eq',
          `氢气氧气反应限量生成水质量 #${i + 1}`,
          `在密闭容器中点燃 ${h2} g 氢气与 ${o2Given} g 氧气的混合气体，充分反应后，最多能生成多少 g 水？（反应质量比 H₂ : O₂ : H₂O = 1 : 8 : 9）`,
          [`${h2o}`, `${h2o}g`, `${h2o}克`],
          '输入生成水的克数',
          '进阶',
          `${h2} g 氢气完全反应只需消耗 ${o2Need} g 氧气，给定的 ${o2Given} g 氧气过量，故生成水的质量按氢气计算：${h2} + ${o2Need} = ${h2o} g。`,
          '直接把两反应物总质量相加（未判断过量）',
          `不能写 ${h2 + o2Given} g！氧气有 ${o2Given - o2Need} g 剩余，生成水 ${h2o} g。`,
          '质量守恒只统计实际参加反应的质量，过量部分不计入生成物。',
          'g'
        )
      );
    } else {
      // CaCO3 -> CaO + CO2↑ (100 : 56 : 44)
      const k = (i % 15) + 1;
      const mCaCO3 = k * 50;
      const mCO2 = k * 22;
      out.push(
        buildBlank(
          nextId('jce'),
          'jun_chem_eq',
          `高温煅烧碳酸钙生成二氧化碳计算 #${i + 1}`,
          `（相对分子质量：CaCO₃=100，CO₂=44）高温煅烧 ${mCaCO3} g 纯净的碳酸钙使其完全分解（CaCO₃ =高温= CaO + CO₂↑），理论上生成二氧化碳气体的质量是多少 g？`,
          [`${mCO2}`, `${mCO2}g`],
          '输入气体克数',
          '基础',
          `设生成 CO₂ 质量为 x：100 / 44 = ${mCaCO3} / x ⇒ x = ${mCO2} g。`,
          '相对分子质量比例列错',
          `100 : 44 = ${mCaCO3} : ${mCO2}，生成 ${mCO2} g。`,
          '化学方程式比例计算格式与相对质量出错。',
          'g'
        )
      );
    }
  }

  // 3.2 jun_chem_solution (160 题)
  const cleanSol = [
    [25, 20],
    [60, 37.5],
    [100, 50],
    [150, 60],
    [300, 75],
    [20, 16.7],
  ];
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const [sVal, pct] = cleanSol[i % 5]; // 前5个全精确整数/一位小数
      const waterMass = 100 * ((i % 4) + 1);
      const soluteMax = (sVal * waterMass) / 100;
      const { options, correctIndex } = uniq4Options(
        `${pct}%`,
        `${sVal}%`,
        `${pct + 5}%`,
        `${Math.round(pct / 2)}%`,
        i
      );
      out.push(
        buildChoice(
          nextId('jcs'),
          'jun_chem_solution',
          `溶解度与饱和溶液质量分数 #${i + 1}`,
          `某温度下，某盐的溶解度为 ${sVal} g。现将 ${soluteMax} g 该盐加入 ${waterMass} g 水中充分搅拌恰好饱和，此时溶液的溶质质量分数为？`,
          options,
          correctIndex,
          '基础',
          `饱和溶液溶质质量分数 ω = S / (100 + S) × 100% = ${sVal} / (100 + ${sVal}) × 100% = ${pct}%。`,
          '分母漏加溶质直接除以 100',
          `饱和分母为 100 + S = ${100 + sVal}，答案 ${pct}%。`,
          '把溶解度(100g溶剂)与质量分数(100g溶液)混淆。'
        )
      );
    } else {
      const mDilute = ((i % 8) + 2) * 50;
      const wDilute = 10;
      const wConc = 40;
      const mConc = (mDilute * wDilute) / wConc;
      out.push(
        buildBlank(
          nextId('jcs'),
          'jun_chem_solution',
          `浓溶液加水稀释溶质守恒计算 #${i + 1}`,
          `实验室欲用质量分数为 ${wConc}% 的浓溶液稀释配制 ${mDilute} g 质量分数为 ${wDilute}% 的稀溶液，需要取用该浓溶液多少 g？`,
          [`${mConc}`, `${mConc}g`],
          '输入浓溶液质量 g',
          '基础',
          `稀释前后溶质质量守恒：m浓 × ${wConc}% = ${mDilute} × ${wDilute}% ⇒ m浓 = ${mConc} g。`,
          '稀释守恒未乘对应质量分数',
          `溶质守恒得 m浓 = ${mConc} g。`,
          '溶液稀释前后溶质质量不变关系列式不熟。',
          'g'
        )
      );
    }
  }

  // 3.3 jun_chem_acid (160 题)
  const metalPairs = [
    ['Mg', 'Zn', '镁条放入硫酸锌溶液中，能置换出锌'],
    ['Fe', 'Cu', '铁钉放入硫酸铜溶液中，表面有红色固体析出'],
    ['Cu', 'Ag', '铜丝放入硝酸银溶液中，溶液逐渐变为蓝色'],
    ['Zn', 'Fe', '锌粒放入硫酸亚铁溶液中，能置换出铁'],
  ];
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const [m1, m2, desc] = metalPairs[i % metalPairs.length];
      const isRight = i % 3 !== 2;
      const stem = isRight
        ? `判断题（#${i + 1}）：根据金属活动性顺序，${desc}。`
        : `判断题（#${i + 1}）：金属 ${m2} 的活动性强于 ${m1}，因此将 ${m2} 放入 ${m1} 的盐溶液中可以迅速置换出 ${m1}。`;
      out.push(
        buildJudge(
          nextId('jca'),
          'jun_chem_acid',
          `金属活动性顺序置换判别 #${i + 1}`,
          stem,
          isRight,
          '基础',
          isRight
            ? `正确。活动性 ${m1} 排在 ${m2} 前面，可将 ${m2} 从其可溶性盐溶液中置换出来。`
            : `错误。活动性顺序是 ${m1} > ${m2}，“排在后面的金属不能置换排在前面的金属”。`,
          '金属活动性前后顺序记反',
          `活动性顺序为 ${m1} > ${m2}（前置后）。`,
          'K Ca Na Mg Al Zn Fe Sn Pb (H) Cu Hg Ag Pt Au 顺序不牢。'
        )
      );
    } else {
      const pairs = [
        ['CO₂ 中混有少量 HCl 气体', '通过盛有足量饱和 NaHCO₃ 溶液的洗气瓶', '直接通过 NaOH 溶液'],
        ['Cu 粉中混有少量 Fe 粉', '加入足量稀盐酸充分反应后过滤洗涤干燥', '直接放入空气中灼烧'],
        ['CaO 中混有少量 CaCO₃', '高温充分煅烧至质量不再减少', '加水溶解后过滤'],
        ['NaCl 溶液中混有少量 Na₂CO₃', '滴加适量稀盐酸至刚好不再产生气泡', '滴加过量 Ca(OH)₂ 溶液'],
      ];
      const [mix, rightWay, wrongWay] = pairs[i % pairs.length];
      const { options, correctIndex } = uniq4Options(
        rightWay,
        wrongWay,
        '直接加热蒸发结晶',
        '加入无色酚酞试液检验',
        i
      );
      out.push(
        buildChoice(
          nextId('jca'),
          'jun_chem_acid',
          `物质除杂提纯方案选择 #${i + 1}`,
          `（除杂方案 #${i + 1}）为了除去「${mix}」，下列实验方法能做到不增杂质、不消耗原物质且易分离的是？`,
          options,
          correctIndex,
          '进阶',
          `对「${mix}」，最佳方案是「${rightWay}」；而「${wrongWay}」会消耗原物质或引入新杂质。`,
          '除杂试剂消耗了保留主物质',
          `正确方案为：${rightWay}。`,
          '除杂“不增、不减、易分离”三原则掌握不牢。'
        )
      );
    }
  }

  // 3.4 sen_chem_mol (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const k = (i % 8) + 1; // 1..8 mol
      const vGas = Math.round(k * 22.4 * 10) / 10;
      const vSolMl = 250 * ((i % 4) + 1); // 250, 500, 750, 1000 mL
      const vSolL = vSolMl / 1000;
      const conc = Math.round((k / vSolL) * 100) / 100;
      out.push(
        buildBlank(
          nextId('scm'),
          'sen_chem_mol',
          `标况气体溶于水制溶液摩尔浓度 #${i + 1}`,
          `（标况 Vm = 22.4 L/mol）标准状况下将 ${vGas} L 氨气(NH₃)完全溶于水配制成 ${vSolMl} mL 溶液，该氨水的物质的量浓度是多少 mol/L？（保留最多两位小数）`,
          [`${conc}`],
          '输入浓度 mol/L',
          '基础',
          `n = ${vGas} / 22.4 = ${k} mol；体积 V = ${vSolMl} mL = ${vSolL} L；浓度 c = n / V = ${k} / ${vSolL} = ${conc} mol/L。`,
          '毫升未换算成升或忘记除以 V',
          `V = ${vSolL} L，c = ${conc} mol/L。`,
          'c = n/V 计算中体积单位必须先转化为 L。',
          'mol/L'
        )
      );
    } else {
      const traps = [
        ['标况下，22.4 L 四氯化碳（CCl₄）中含有的分子数为 Nₐ', false, '标况下 CCl₄ 为液态，不适用 22.4 L/mol'],
        ['常温常压下，32 g 氧气（O₂）中含有的氧原子数为 2 Nₐ', true, '32 g O₂ 恒为 1 mol（与温度压强无关），含 2 mol O 原子'],
        ['标况下，11.2 L 氦气（He，单原子分子）中含有的原子数为 0.5 Nₐ', true, '氦气为单原子稀有气体分子，标况 11.2 L 为 0.5 mol'],
        ['1 mol/L Na₂SO₄ 溶液中含有的 Na⁺ 数目为 2 Nₐ', false, '题干未给出溶液体积，无法算出粒子总个数'],
      ] as const;
      const [stmt, ans, exp] = traps[i % traps.length];
      out.push(
        buildJudge(
          nextId('scm'),
          'sen_chem_mol',
          `阿伏伽德罗常数正误辨析 #${i + 1}`,
          `判断题（第 ${Math.floor(i / traps.length) + 1} 组）：设 Nₐ 为阿伏伽德罗常数，说法「${stmt}」是否正确？`,
          ans,
          '进阶',
          `${ans ? '正确' : '错误'}。${exp}。`,
          'Nₐ 非标况/非气态/缺体积陷阱判断失误',
          exp,
          '气体摩尔体积适用条件与质量/物质的量转换关系把握不严。'
        )
      );
    }
  }

  // 3.5 sen_chem_redox (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      // Fe + 2Fe3+ = 3Fe2+ (每1mol Fe 转移2mol电子) 或 Cl2 + 2NaOH = NaCl + NaClO + H2O (1mol Cl2 转移 1mol e-)
      const moles = (i % 10) + 1;
      const isFe = i % 2 === 0;
      const eTransferred = isFe ? moles * 2 : moles * 1;
      const stem = isFe
        ? `在离子反应 Fe + 2Fe³⁺ = 3Fe²⁺ 中，当有 ${moles} mol 金属铁（Fe）完全反应时，转移的电子总数为多少 mol？`
        : `在歧化反应 Cl₂ + 2NaOH = NaCl + NaClO + H₂O 中，当有 ${moles} mol Cl₂ 完全反应时，转移的电子总数为多少 mol？`;
      out.push(
        buildBlank(
          nextId('scr'),
          'sen_chem_redox',
          `氧化还原电子转移数计算 #${i + 1}`,
          stem,
          [`${eTransferred}`, `${eTransferred}mol`],
          '输入转移电子数 mol',
          '进阶',
          isFe
            ? `Fe 从 0 价升到 +2 价，1 mol Fe 失去 2 mol 电子，故 ${moles} mol Fe 转移 ${eTransferred} mol 电子。`
            : `Cl₂ 自身歧化，一半升到 +1 价、一半降到 -1 价，故 1 mol Cl₂ 仅转移 1 mol 电子，${moles} mol Cl₂ 转移 ${eTransferred} mol 电子。`,
          '歧化/归中反应电子数算成 2 倍',
          `准确转移电子数为 ${eTransferred} mol。`,
          '氧化还原只统计单方向（总失电子=总得电子）而非双向叠加。',
          'mol'
        )
      );
    } else {
      const pairs = [
        ['Fe³⁺ 与 SCN⁻', false, '会生成红色络合物 Fe(SCN)₃，不能大量共存'],
        ['H⁺ 与 HCO₃⁻', false, '反应生成 CO₂↑ 和 H₂O，不能共存'],
        ['K⁺、Na⁺、NO₃⁻、SO₄²⁻', true, '相互之间不生成沉淀、气体、弱电解质也不发生氧化还原，可大量共存'],
        ['Fe²⁺、H⁺、NO₃⁻', false, '酸性条件下 NO₃⁻ 会将 Fe²⁺ 氧化为 Fe³⁺，不能共存'],
      ] as const;
      const [ions, canCoexist, reason] = pairs[i % pairs.length];
      out.push(
        buildJudge(
          nextId('scr'),
          'sen_chem_redox',
          `水溶液中离子大量共存判断 #${i + 1}`,
          `判断题（第 ${Math.floor(i / pairs.length) + 1} 组）：在无色或指定澄清透明水溶液中，离子组「${ions}」相互之间不反应，可以大量共存。`,
          canCoexist,
          '进阶',
          `${canCoexist ? '正确' : '错误'}。${reason}。`,
          '隐含酸性氧化还原/络合反应漏判',
          reason,
          '离子共存四类冲突（复分解、氧化还原、双水解、络合）排查不全。'
        )
      );
    }
  }

  // 3.6 sen_chem_rate (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      // A(g) + B(g) <-> 2C(g) 在 1L 容器内：始 A=2*k, B=2*k, C=0; 平衡 C = 2*x => A=2k-x, B=2k-x
      const k = (i % 5) + 1; // A0 = 2k
      const x = k; // 转化率 50%
      const convPct = Math.round((x / (2 * k)) * 100);
      const a0 = 2 * k;
      const cEq = 2 * x;
      const kVal = (cEq * cEq) / ((a0 - x) * (a0 - x)); // 4x^2 / x^2 = 4!
      const { options, correctIndex } = uniq4Options(
        `K = ${kVal}，A 转化率为 ${convPct}%`,
        `K = ${kVal / 2}，A 转化率为 ${convPct}%`,
        `K = ${kVal}，A 转化率为 ${convPct / 2}%`,
        `K = 2，A 转化率为 25%`,
        i
      );
      out.push(
        buildChoice(
          nextId('scrt'),
          'sen_chem_rate',
          `化学平衡三段式求 K 与转化率 #${i + 1}`,
          `在 1 L 恒容密闭容器中发生反应 A(g) + B(g) ⇌ 2C(g)，起始投入 ${a0} mol A 和 ${a0} mol B。达平衡时测得生成 C 的物质的量为 ${cEq} mol。该温度下平衡常数 K 与 A 的转化率分别是？`,
          options,
          correctIndex,
          '进阶',
          `三段式：Δc(C)=${cEq} ⇒ Δc(A)=Δc(B)=${x}。平衡时 [A]=${a0 - x}、[B]=${a0 - x}、[C]=${cEq}。K = ${cEq}² / (${a0 - x}·${a0 - x}) = ${kVal}；A 转化率 = ${x}/${a0} = ${convPct}%。`,
          '平衡常数表达式漏掉化学计量数指数',
          `K = [C]²/([A][B]) = ${kVal}，转化率 ${convPct}%。`,
          '三段式变化量之比及 K 表达式幂次书写不熟。'
        )
      );
    } else {
      const scenarios = [
        ['升高温度，吸热反应 (ΔH > 0) 的平衡常数 K 增大，平衡正向移动', true],
        ['使用正催化剂能使可逆反应达到平衡时反应物的转化率大幅提高', false],
        ['对于前后气体分子数相等的反应 H₂(g)+I₂(g)⇌2HI(g)，缩小容器体积增大压强平衡不移动', true],
        ['在平衡常数表达式 K 中必须把纯固体和纯液体的浓度也写入分母', false],
      ] as const;
      const [stmt, ok] = scenarios[i % scenarios.length];
      out.push(
        buildJudge(
          nextId('scrt'),
          'sen_chem_rate',
          `化学平衡移动与 K 影响因素判断 #${i + 1}`,
          `判断题（#${i + 1}）：${stmt}。`,
          ok,
          '基础',
          ok
            ? '正确。温度改变 K（吸热升温 K 增）；等体积气体反应加压速率同步增但平衡不移动。'
            : '错误。催化剂不改平衡转化率；纯固体与纯液体浓度视为 1，不写入 K 表达式。',
          '勒夏特列原理与 K 表达式概念失误',
          'K 仅取决于温度，不含纯固/纯液；催化剂只改速率不改平衡。',
          '化学动力学速率与热力学平衡限度界限混淆。'
        )
      );
    }
  }

  // 3.7 sen_chem_electro (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const exp = (i % 5) + 1; // [H+] = 10^-exp
      const pH = exp;
      const dilExp = (i % 2) + 1; // 稀释 10^dilExp 倍 (强酸)
      const newPh = pH + dilExp;
      out.push(
        buildBlank(
          nextId('scel'),
          'sen_chem_electro',
          `常温强酸稀释 pH 定量计算 #${i + 1}`,
          `25℃ 常温下，取 pH = ${pH} 的强酸盐酸溶液，将其加水稀释至原体积的 ${Math.pow(10, dilExp)} 倍（仍在酸性范围），稀释后溶液的 pH 等于多少？`,
          [`${newPh}`],
          '输入 pH 数值',
          '基础',
          `强酸完全电离，稀释 ${Math.pow(10, dilExp)} 倍后 [H⁺] 变为原来的 10⁻${dilExp}，故 pH 增大 ${dilExp} 个单位，变为 ${pH} + ${dilExp} = ${newPh}。`,
          '稀释 pH 变化方向弄反（变小）或算成乘除',
          `强酸稀释 10ⁿ 倍，pH 增大 n（<7），结果为 ${newPh}。`,
          'pH = -lg[H⁺] 对数数量级换算不熟。'
        )
      );
    } else {
      const cells = [
        ['电解池中与直流电源正极相连的电极称为阳极，发生氧化反应（失电子）', true],
        ['原电池工作时，溶液中阴离子向正极移动，阳离子向负极移动', false],
        ['盐类水解程度一般很微弱，升高温度会促进盐类的水解', true],
        ['用惰性电极电解 NaCl 水溶液时，阴极上析出的产物是氯气（Cl₂）', false],
      ] as const;
      const [stmt, ok] = cells[i % cells.length];
      out.push(
        buildJudge(
          nextId('scel'),
          'sen_chem_electro',
          `电化学电极反应与盐类水解判断 #${i + 1}`,
          `判断题（#${i + 1}）：${stmt}。`,
          ok,
          '进阶',
          ok
            ? '正确。电解池阳极连电源正极发生氧化反应；盐类水解为吸热过程，升温促进水解。'
            : '错误。原电池溶液中“阳离子向正极、阴离子向负极”；电解 NaCl 溶液时阴极(H⁺放电)产生 H₂，阳极(Cl⁻放电)产生 Cl₂。',
          '原电池与电解池阴阳/正负极离子流向混淆',
          '电解：阳氧阴还；原电池：负氧正还，内电路阳离子移向正极。',
          '两类电化学装置电极名称与离子定向移动对比记忆不清。'
        )
      );
    }
  }

  // ============================================================================
  // 4. 生物 (5 个节点，每节点 160 题 -> 共 800 题)
  // ============================================================================

  // 4.1 jun_bio_photo (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const eye = [5, 10, 16][i % 3];
      const obj = [4, 10, 40, 100][i % 4];
      const totalMag = eye * obj;
      out.push(
        buildBlank(
          nextId('jbp'),
          'jun_bio_photo',
          `显微镜总放大倍数计算 #${i + 1}`,
          `在观察植物叶表皮细胞时，显微镜目镜标有「${eye}×」，物镜选用了「${obj}×」，此时观察到的细胞长度/宽度一共被放大了多少倍？`,
          [`${totalMag}`, `${totalMag}倍`],
          '输入放大倍数',
          '基础',
          `显微镜放大倍数 = 目镜放大倍数 × 物镜放大倍数 = ${eye} × ${obj} = ${totalMag} 倍（指的是长度或宽度放大倍数，而非面积）。`,
          '误将目镜与物镜倍数相加',
          `总放大倍数 = ${eye} × ${obj} = ${totalMag} 倍。`,
          '显微镜倍数为乘积而非相加。',
          '倍'
        )
      );
    } else {
      const stmts = [
        ['所有活的植物细胞无论白天还是黑夜，每时每刻都在进行呼吸作用', true],
        ['植物根尖成熟区表皮细胞含有大量叶绿体，能够自己进行光合作用', false],
        ['探究“绿叶在光下制造有机物”前暗处理一昼夜是为了耗尽叶片原有淀粉', true],
        ['阴天或剪去部分枝叶移栽树苗，主要目的是减弱植物的光合作用', false],
      ] as const;
      const [stmt, ok] = stmts[i % stmts.length];
      out.push(
        buildJudge(
          nextId('jbp'),
          'jun_bio_photo',
          `植物细胞生理与大棚调控判断 #${i + 1}`,
          `判断题（#${i + 1}）：${stmt}。`,
          ok,
          '基础',
          ok
            ? '正确。呼吸作用是活细胞能量供应基础全天进行；暗处理可排除原有淀粉对实验结果的干扰。'
            : '错误。根尖细胞埋在地下不见光不含叶绿体；移栽剪枝是为了减弱“蒸腾作用”防止失水萎蔫。',
          '植物三大生理作用（光合/呼吸/蒸腾）功能混淆',
          '根尖无叶绿体；剪枝是降低蒸腾失水；活细胞全天呼吸。',
          '细胞结构分布及生理作用实验目的辨析不准。'
        )
      );
    }
  }

  // 4.2 jun_bio_human (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const lesions = [
        ['感受器受损', '既无感觉，也无反射动作', '信号无法产生并传入中枢'],
        ['传入神经受损', '既无感觉，也无反射动作', '冲动无法传入脊髓与大脑'],
        ['传出神经受损', '有感觉，但无法完成动作', '冲动可上传大脑产生感觉，但无法传到效应器'],
        ['效应器受损', '有感觉，但无法完成动作', '传出神经指令无法转化为肌肉/腺体反应'],
      ] as const;
      const [part, symptom, why] = lesions[i % lesions.length];
      const { options, correctIndex } = uniq4Options(
        symptom,
        symptom === '有感觉，但无法完成动作' ? '既无感觉，也无反射动作' : '有感觉，但无法完成动作',
        '无感觉，但能精准完成躲避动作',
        '感觉增强且反射加快',
        i
      );
      out.push(
        buildChoice(
          nextId('jbh'),
          'jun_bio_human',
          `反射弧局部受损症状诊断 #${i + 1}`,
          `在缩手反射实验中，若人体反射弧的「${part}」结构因外伤被阻断（其余各部分结构均保持完整），用针轻刺手指皮肤时，测试者的表现是？`,
          options,
          correctIndex,
          '进阶',
          `因${part}，${why}，故表现为「${symptom}」。`,
          '传入路径与传出路径受损表现混淆',
          `${part} ⇒ ${symptom}。`,
          '神经信号“传入→中枢(→大脑)→传出→效应器”流向图不熟。'
        )
      );
    } else {
      const urineItems = [
        ['肾小球滤过作用障碍（通透性增大）', '尿液中出现大分子蛋白质或血细胞（血尿/蛋白尿）', '肾小管重吸收障碍'],
        ['肾小管重吸收功能受损', '原尿中的全部葡萄糖不能被完全吸回血液，出现糖尿', '肾小球滤过增强'],
      ] as const;
      const [cause, effect, wrong] = urineItems[i % urineItems.length];
      const { options, correctIndex } = uniq4Options(
        effect,
        wrong,
        '血液中红细胞数量突然翻倍',
        '尿液中完全不含尿素和无机盐',
        i
      );
      out.push(
        buildChoice(
          nextId('jbh'),
          'jun_bio_human',
          `肾单位泌尿异常病症溯源 #${i + 1}`,
          `临床尿常规检测中，若某患者发生了「${cause}」，最可能出现的化验结果异常是？`,
          options,
          correctIndex,
          '进阶',
          `肾小球滤过把关血细胞与大分子蛋白；肾小管把原尿中全部葡萄糖重吸收回血液。因此${cause}会导致${effect}。`,
          '肾小球滤过与肾小管重吸收职责混淆',
          `${cause} ⇒ ${effect}。`,
          '原尿(含葡、无大分子蛋白)与终尿(无葡)成分对比不熟。'
        )
      );
    }
  }

  // 4.3 sen_bio_cell (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const net = 15 + (i % 30);
      const resp = 5 + (i % 12);
      const gross = net + resp;
      out.push(
        buildBlank(
          nextId('sbc'),
          'sen_bio_cell',
          `总光合与净光合CO₂固定总量计算 #${i + 1}`,
          `某植物叶片在适宜光照下从密闭小室空气中每小时净吸收 CO₂ 为 ${net} mg，黑暗条件下测得每小时呼吸释放 CO₂ 为 ${resp} mg。光照下该叶片叶绿体每小时实际固定的 CO₂ 总量（总光合）是多少 mg？`,
          [`${gross}`, `${gross}mg`],
          '输入总量 mg',
          '基础',
          `总光合速率 = 净光合速率 + 呼吸速率 = ${net} + ${resp} = ${gross} mg。`,
          '误用减法导致总光合小于净光合',
          `叶绿体固定总量 = ${net} + ${resp} = ${gross} mg。`,
          '表观吸收(净)与实际固定(总)换算关系搞反。',
          'mg'
        )
      );
    } else {
      const shifts = [
        ['光照不变，突然停止供应 CO₂', 'C₃ 减少，C₅ 增加', 'CO₂ 固定瞬间受阻导致 C₅ 消耗减少、C₃ 生成减少'],
        ['CO₂ 供应不变，突然增强光照强度', 'C₃ 减少，C₅ 增加', '光反应产生更多 ATP/NADPH 加速 C₃ 还原成 C₅'],
        ['CO₂ 不变，突然停止光照', 'C₃ 增加，C₅ 减少', 'ATP/NADPH 不足导致 C₃ 还原受阻而积累'],
        ['光照不变，突然增大 CO₂ 浓度', 'C₃ 增加，C₅ 减少', 'CO₂ 固定加快，消耗大量 C₅ 生成 C₃'],
      ] as const;
      const [cond, res, why] = shifts[i % shifts.length];
      const { options, correctIndex } = uniq4Options(
        res,
        res === 'C₃ 减少，C₅ 增加' ? 'C₃ 增加，C₅ 减少' : 'C₃ 减少，C₅ 增加',
        'C₃ 和 C₅ 同时迅速上升',
        'C₃ 和 C₅ 均保持绝对不变',
        i
      );
      out.push(
        buildChoice(
          nextId('sbc'),
          'sen_bio_cell',
          `卡尔文循环 C₃/C₅ 瞬间动态分析 #${i + 1}`,
          `在正常光合作用的绿色植物中，若外部条件发生「${cond}」的瞬间变化，叶绿体基质内 C₃ 和 C₅ 含量的短时变化趋势是？`,
          options,
          correctIndex,
          '进阶',
          `${cond} ⇒ ${why}，故「${res}」。`,
          '暗反应固定与还原两步来源去路判反',
          `${cond} ⇒ ${res}。`,
          '未画 C₅ + CO₂ → 2C₃ → C₅ 循环箭头的来源与去路。'
        )
      );
    }
  }

  // 4.4 sen_bio_genetics (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      // DNA 双链 A% = x -> G% = 50 - x
      const aPct = 10 + (i % 30); // 10..39 %
      const gPct = 50 - aPct;
      out.push(
        buildBlank(
          nextId('sbg'),
          'sen_bio_genetics',
          `DNA 双链碱基互补配对比例计算 #${i + 1}`,
          `（卡伽夫法则）某双链 DNA 分子中，腺嘌呤（A）占全部碱基总数的 ${aPct}%，则胞嘧啶（C）或鸟嘌呤（G）占全部碱基的百分比是多少 %？（只填数字）`,
          [`${gPct}`, `${gPct}%`],
          '输入百分比数字',
          '基础',
          `双链 DNA 中 A=T、G=C，且非互补碱基之和占 50%，即 A% + G% = 50%。故 G% = 50% - ${aPct}% = ${gPct}%。`,
          '把 A+G 之和误当成 100%',
          `A% + G% = 50% ⇒ G% = 50 - ${aPct} = ${gPct}%。`,
          '碱基互补配对 A=T、G=C 导致 A+G = 50% 规律不熟。',
          '%'
        )
      );
    } else {
      const crosses = [
        ['AaBb × Aabb', '1/8', '白化病(aa=1/4) × 多指(Bb=1/2) = 1/8'],
        ['AaBb × AaBb', '1/16', 'aa(1/4) × bb(1/4) = 1/16'],
        ['AaBb × aabb', '1/4', 'aa(1/2) × Bb(1/2) = 1/4'],
        ['Aabb × aaBb', '1/4', 'aa(1/2) × Bb(1/2) = 1/4'],
      ] as const;
      const [cross, prob, detail] = crosses[i % crosses.length];
      const { options, correctIndex } = uniq4Options(
        prob,
        prob === '1/8' ? '1/16' : '1/8',
        '3/8',
        '9/16',
        i
      );
      out.push(
        buildChoice(
          nextId('sbg'),
          'sen_bio_genetics',
          `自由组合独立拆分乘法计算 #${i + 1}`,
          `两对基因独立遗传（a 为隐性病，B 为显性基因控制特征）。亲本基因型组合为 ${cross}，后代中同时表现为「隐性性状(aa) 且含显性特征(B_)」的概率是？`,
          options,
          correctIndex,
          '进阶',
          `拆成两对单基因交配分步相乘：${detail}。`,
          '未逐对拆分直接盲背 1/16',
          `${cross} 分步拆分乘积为 ${prob}。`,
          '孟德尔自由组合转化为数学分步乘法原则掌握不牢。'
        )
      );
    }
  }

  // 4.5 sen_bio_homeo (160 题)
  for (let i = 0; i < 160; i++) {
    const mode = i % 2;
    if (mode === 0) {
      const links = i % 2 === 0 ? 2 : 3; // 2次传递(3营养级) or 3次传递(4营养级)
      const isMax = i % 3 === 0; // true -> 10% (最多消耗), false -> 20% (至少消耗)
      const eagleGain = (i % 5) + 1;
      const mult = isMax ? Math.pow(10, links) : Math.pow(5, links);
      const ans = eagleGain * mult;
      out.push(
        buildBlank(
          nextId('sbh'),
          'sen_bio_homeo',
          `生态营养级能量传递极值计算 #${i + 1}`,
          `某${links === 2 ? '3个营养级（草→羊→狼）' : '4个营养级（草→虫→鸟→鹰）'}食物链中，最高营养级动物每同化增重 ${eagleGain} kg，按能量传递效率 10%–20% 计算，${
            isMax ? '最多' : '至少'
          }需要消耗生产者（草）多少 kg？`,
          [`${ans}`, `${ans}kg`],
          '输入千克数',
          '进阶',
          `“${isMax ? '最多' : '至少'}消耗”应取${isMax ? '最低' : '最高'}传递效率 ${
            isMax ? '10%（1/10）' : '20%（1/5）'
          }，经过 ${links} 次能量传递，需要草 = ${eagleGain} × ${mult} = ${ans} kg。`,
          '最多/至少对应的 10% 与 20% 选反，或营养级数当成传递次数',
          `经过 ${links} 次传递，${isMax ? '最多' : '至少'}消耗 ${ans} kg。`,
          '传递次数等于营养级数减 1，且最少消耗用最高效率 20%。',
          'kg'
        )
      );
    } else {
      const items = [
        ['静息电位主要由 K⁺ 通过离子通道外流形成（外正内负）', true],
        ['动物摄入的有机物中，粪便里包含的能量属于上一营养级的同化量', true],
        ['神经递质通过突触后膜进入下一个神经元细胞质内发挥作用', false],
        ['在生态系统中，能量像碳元素一样可以沿着食物链循环往复利用', false],
      ] as const;
      const [stmt, ok] = items[i % items.length];
      out.push(
        buildJudge(
          nextId('sbh'),
          'sen_bio_homeo',
          `稳态神经调节与生态能量规律判断 #${i + 1}`,
          `判断题（#${i + 1}）：${stmt}。`,
          ok,
          '基础',
          ok
            ? '正确。K⁺ 外流形成静息电位；未消化吸收的粪便属于上一营养级同化量。'
            : '错误。神经递质只与突触后膜受体结合后即被降解/回收，不进入细胞；生态能量单向流动逐级递减，不可循环！',
          '生态能量与物质循环特征混淆',
          '能量单向流动不循环；神经递质不进入突触后神经元。',
          '稳态突触机理与生态能量流基本特征掌握不牢。'
        )
      );
    }
  }

  return out;
}
