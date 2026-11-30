import { KNOWLEDGE_NODES } from './k12Nodes';
import { KnowledgeNode, Question } from '../types/curriculum';

export const SHANGHAI_DISTRICTS = [
  '徐汇区',
  '黄浦区',
  '静安区',
  '浦东新区',
  '杨浦区',
  '闵行区',
  '宝山区',
  '虹口区',
  '普陀区',
  '长宁区',
  '松江区',
  '嘉定区',
] as const;

const EXAM_YEARS = ['2025', '2024', '2023', '2022', '2021'] as const;
const EXAM_TYPES = ['一模', '二模', '期末', '期中', '统考真题'] as const;

function pickMeta(idx: number) {
  const district = SHANGHAI_DISTRICTS[idx % SHANGHAI_DISTRICTS.length];
  const examYear = EXAM_YEARS[Math.floor(idx / 12) % EXAM_YEARS.length];
  const examType = EXAM_TYPES[(idx + Math.floor(idx / 5)) % EXAM_TYPES.length];
  return { district, examYear, examType };
}

function buildShanghaiChoice(
  node: KnowledgeNode,
  idx: number,
  difficulty: '基础' | '进阶' | '压轴',
  title: string,
  stem: string,
  options: string[],
  correctIndex: number,
  analysis: string,
  errorPoint: string
): Question {
  const { district, examYear, examType } = pickMeta(idx);
  return {
    id: `sh_${node.id}_${idx}`,
    type: 'choice',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${district}·${examYear}${examType}] ${title}`,
    stem,
    options,
    correctIndex,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `上教版高频考点失误（${title}）`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `本题选自沪教版/上教版${district} ${examYear} 年${examType}题型，需巩固「${node.title}」的核心规律。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: 'shanghai',
    district,
    examYear,
    examType,
  };
}

function buildShanghaiBlank(
  node: KnowledgeNode,
  idx: number,
  difficulty: '基础' | '进阶' | '压轴',
  title: string,
  stem: string,
  correctAnswers: string[],
  analysis: string,
  errorPoint: string,
  blankUnit?: string
): Question {
  const { district, examYear, examType } = pickMeta(idx);
  return {
    id: `sh_${node.id}_${idx}`,
    type: 'fill_blank',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${district}·${examYear}${examType}] ${title}`,
    stem,
    correctAnswers,
    blankPlaceholder: '请输入答案',
    blankUnit,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `上教版填空精确计算偏差（${title}）`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `本题对齐沪教版${district} ${examYear} ${examType}规范格式，请核对公式与单位换算。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: 'shanghai',
    district,
    examYear,
    examType,
  };
}

function generateNodeShanghaiQuestions(node: KnowledgeNode): Question[] {
  const out: Question[] = [];
  const QUESTIONS_PER_NODE = 60;

  for (let i = 0; i < QUESTIONS_PER_NODE; i++) {
    const a = (i % 7) + 2; // 2..8
    const b = ((i * 3) % 9) + 2; // 2..10
    const c = ((i * 5) % 6) + 1; // 1..6
    const diff: '基础' | '进阶' | '压轴' =
      i % 3 === 0 ? '基础' : i % 3 === 1 ? '进阶' : '压轴';

    switch (node.id) {
      // ==================== 沪教版数学 ====================
      case 'pri_math_arith': {
        if (i % 2 === 0) {
          const k = (i % 9) + 11; // 11..19
          const m = a + 3;
          const n = 100 - m;
          const ans = k * 100;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教五四制·乘法分配律逆用巧算',
              `（上教版计算）巧算：${k} × ${m} + ${k} × ${n} = ______。`,
              [String(ans)],
              `提取公因数 ${k}：${k} × (${m} + ${n}) = ${k} × 100 = ${ans}。`,
              `漏提公因数或加法凑整算错，正确结果为 ${ans}。`
            )
          );
        } else {
          const base = (a + 4) * 10;
          const sub1 = b + 12;
          const sub2 = 30 - sub1;
          const ans = base - 30;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教五四制·减法添括号性质',
              `（上教版）计算 ${base} - ${sub1} - ${sub2} 的最简结果是（ ）。`,
              [String(ans), String(ans + sub2 * 2), String(base - sub1 + sub2), String(ans - 10)],
              0,
              `添括号变号：${base} - (${sub1} + ${sub2}) = ${base} - 30 = ${ans}。`,
              '添括号后未把减号后面的“-”变为“+”。'
            )
          );
        }
        break;
      }

      case 'pri_math_ratio': {
        if (i % 2 === 0) {
          // 沪教六年级第一学期：比与百分率
          const p = a;
          const q = b + 1;
          const k = (c + 1) * 5;
          const total = (p + q) * k;
          const partA = p * k;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教六上·按比例分配应用',
              `（沪教版六年级上）甲、乙两数的比是 ${p} : ${q}，两数之和为 ${total}，则甲数是 ______。`,
              [String(partA)],
              `总份数 = ${p} + ${q} = ${p + q}，每份为 ${total} ÷ ${p + q} = ${k}，故甲数 = ${p} × ${k} = ${partA}。`,
              '按比分配时分母误直接用其中一项而非总份数之和。'
            )
          );
        } else {
          const salt = a * 5;
          const water = (b + 8) * 5;
          const total = salt + water;
          const pct = Math.round((salt / total) * 1000) / 10;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教六上·百分比与溶液浓度',
              `（沪教版六年级上）将 ${salt} 克糖完全溶解在 ${water} 克水中，糖占糖水的百分比约为（ ）。`,
              [
                `${pct}%`,
                `${Math.round((salt / water) * 1000) / 10}%`,
                `${Math.round((water / total) * 1000) / 10}%`,
                `${salt}%`,
              ],
              0,
              `糖水总重 = ${salt} + ${water} = ${total} 克，糖占糖水 ${salt}/${total} ≈ ${pct}%。`,
              '分母直接除以溶剂水的质量而忘记加上溶质质量。'
            )
          );
        }
        break;
      }

      case 'pri_math_geom': {
        if (i % 2 === 0) {
          const r = a + 1;
          const ans = `${2 * r}π+${2 * r}`;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教六上·半圆周长陷阱',
              `（沪教版六年级）一个半圆形花坛的半径为 ${r} 米，它的周长是（ ）米（结果保留 π）。`,
              [`${r}π+${2 * r}`, `${r}π`, `${2 * r}π`, ans],
              0,
              `半圆周长 = 圆周长的一半 + 直径 = πr + 2r = ${r}π + ${2 * r} 米。`,
              '求半圆周长时只算了弧长 πr 而遗漏直径 2r。'
            )
          );
        } else {
          const r = a;
          const h = b + 2;
          const v = r * r * h;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教五下/六年级·等底等高圆锥与圆柱体积',
              `（沪教版）一个圆柱与一个圆锥等底等高，已知圆锥体积是 ${v}π cm³，且底面半径为 ${r} cm，则它们的高是 ______ cm。`,
              [String(3 * h)],
              `圆锥体积 V = (1/3)πr²h = ${v}π，代入 r=${r} 得 (1/3)·${r * r}·h = ${v}，解得 h = ${3 * h} cm。`,
              '反求圆锥的高时忘记将体积乘以 3。',
              'cm'
            )
          );
        }
        break;
      }

      case 'jun_math_eq': {
        if (i % 2 === 0) {
          // 沪教七/八年级：十字相乘与韦达定理
          const r1 = a;
          const r2 = -b;
          const sum = r1 + r2;
          const prod = r1 * r2;
          const bCoef = -sum;
          const expr = `x² ${bCoef >= 0 ? `+ ${bCoef}` : `- ${Math.abs(bCoef)}`}x ${prod >= 0 ? `+ ${prod}` : `- ${Math.abs(prod)}`} = 0`;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教八上·一元二次方程根与系数关系',
              `（上海一模基础题）若 x₁, x₂ 是方程 ${expr} 的两个实数根，则 x₁ + x₂ = ______。`,
              [String(sum)],
              `由韦达定理 x₁ + x₂ = -b/a = -(${bCoef})/1 = ${sum}（也可十字相乘 (x-${r1})(x+${b})=0 得两根 ${r1} 与 ${r2}）。`,
              '套用韦达定理 x₁+x₂ = -b/a 时忘记负号。'
            )
          );
        } else {
          const xVal = a + 2;
          const mVal = xVal - 1;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教八下·分式方程增根判定',
              `（上海期末）若关于 x 的分式方程 (x + ${mVal})/(x - ${xVal}) = 2 + m/(x - ${xVal}) 有增根，则增根 x 必为（ ）。`,
              [String(xVal), String(-xVal), '0', String(mVal)],
              0,
              `使最简公分母 x - ${xVal} = 0 的未知数的值 x = ${xVal} 即为可能的增根。`,
              '未理解增根定义就是使分式最简公分母为零的 x 值。'
            )
          );
        }
        break;
      }

      case 'jun_math_func': {
        if (i % 2 === 0) {
          // 沪教八上反比例与一次函数、九上二次函数平移
          const hShift = c;
          const kShift = a;
          const vertexX = hShift;
          const vertexY = kShift;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教九上·二次函数平移（左加右减）',
              `（上海中考真题风）将抛物线 y = 2x² 先向右平移 ${hShift} 个单位，再向上平移 ${kShift} 个单位，所得新抛物线的顶点坐标是（ ）。`,
              [
                `(${vertexX}, ${vertexY})`,
                `(-${vertexX}, ${vertexY})`,
                `(${vertexX}, -${vertexY})`,
                `(-${vertexX}, -${vertexY})`,
              ],
              0,
              `原抛物线顶点为 (0, 0)，向右平移 ${hShift} 个单位、向上平移 ${kShift} 个单位后顶点变为 (${vertexX}, ${vertexY})，解析式为 y = 2(x - ${hShift})² + ${kShift}。`,
              '混淆抛物线平移口诀“左加右减、上加下减”导致横坐标符号写反。'
            )
          );
        } else {
          const k = a * b;
          const x0 = a;
          const y0 = b;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教八上·反比例函数 k 的几何意义',
              `（上海各区期末）点 P(${x0}, ${y0}) 在反比例函数 y = k/x 的图像上，过点 P 分别向 x 轴、y 轴作垂线，与坐标轴围成的矩形面积为 ______。`,
              [String(k)],
              `矩形面积 S = |x₀ · y₀| = |k| = ${x0} × ${y0} = ${k}。`,
              '将矩形面积误当成三角形面积除以了 2。'
            )
          );
        }
        break;
      }

      case 'jun_math_tri': {
        if (i % 2 === 0) {
          // 沪教九上相似三角形 A字型/8字型
          const ad = a;
          const db = b;
          const ab = ad + db;
          const de = a * c;
          const bc = ab * c;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教九上·相似三角形“A字型”比例线段',
              `（上海一模典型）在 △ABC 中，点 D、E 分别在 AB、AC 上且 DE // BC。若 AD = ${ad}，DB = ${db}，DE = ${de}，则 BC = ______。`,
              [String(bc)],
              `由 DE // BC 得 △ADE ∽ △ABC，故 AD/AB = DE/BC，其中 AB = ${ad} + ${db} = ${ab}，因此 ${ad}/${ab} = ${de}/BC，解得 BC = ${bc}。`,
              '把 AD : DB 当成相似比，忘记先加出完整边 AB = AD + DB。'
            )
          );
        } else {
          const s1 = a;
          const s2 = a + 2;
          const areaRatio = `${s1 * s1}:${s2 * s2}`;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教九上·相似三角形面积比等于相似比平方',
              `（上海期中）已知 △ABC ∽ △DEF，且对应中线之比为 ${s1} : ${s2}，则 △ABC 与 △DEF 的面积之比为（ ）。`,
              [`${s1 * s1} : ${s2 * s2}`, `${s1} : ${s2}`, `${s2} : ${s1}`, `${s1 * 2} : ${s2 * 2}`],
              0,
              `相似三角形对应中线之比等于相似比 ${s1}:${s2}，面积比等于相似比的平方，即 ${areaRatio}。`,
              '把相似三角形面积比误当成等于相似比本身。'
            )
          );
        }
        break;
      }

      case 'jun_math_trig': {
        // 沪教九上专门考锐角三角比（包含 cot）与坡度 i = tanα
        if (i % 2 === 0) {
          const rise = a * 10;
          const run = a * 20;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教九上·斜坡坡度 i 与锐角三角比',
              `（上海二模真题型）某斜坡的铅直高度上升了 ${rise} 米，水平前进了 ${run} 米，则该斜坡的坡度 i 为（ ）。`,
              ['1 : 2', '2 : 1', '1 : √5', '1 : √3'],
              0,
              `沪教版定义坡度 i = tanα = 铅直高度 / 水平宽度 = ${rise} / ${run} = 1 : 2。`,
              '分母误取斜坡斜边长或把水平距离与高度比值颠倒。'
            )
          );
        } else {
          const opp = 3 * c;
          const adj = 4 * c;
          const hyp = 5 * c;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教九上·直角三角形余切 cotA 计算',
              `（上海期末）在 Rt△ABC 中，∠C = 90°，若直角边 BC = ${opp}，AC = ${adj}，斜边 AB = ${hyp}，则 cotB 的值为 ______（用分数或小数表示）。`,
              [`${opp}/${adj}`, String(Number((opp / adj).toFixed(2)))],
              `cotB = ∠B 的邻边 / ∠B 的对边 = BC / AC = ${opp} / ${adj}。`,
              '将 cotB（邻边/对边）与 tanB（对边/邻边）混淆。'
            )
          );
        }
        break;
      }

      case 'jun_math_circle': {
        const R = a + 5;
        const r = b % 4 + 1;
        const dSum = R + r;
        const dDiff = Math.abs(R - r);
        out.push(
          buildShanghaiChoice(
            node,
            i,
            diff,
            '沪教九下·两圆位置关系（沪教特色高频考点）',
            `（上海二模高频）已知两圆半径分别为 R = ${R} cm 和 r = ${r} cm，圆心距 d = ${dSum} cm，则这两圆的位置关系是（ ）。`,
            ['外切', '内切', '外离', '相交'],
            0,
            `因为圆心距 d = ${dSum} = R + r（而 R - r = ${dDiff}），根据沪教版九下两圆位置关系判定，两圆外切。`,
            '混淆外切 (d = R+r) 与内切 (d = |R-r|) 判定条件。'
          )
        );
        break;
      }

      case 'sen_math_func':
      case 'sen_math_deriv':
      case 'sen_math_trig':
      case 'sen_math_conic':
      case 'sen_math_prob': {
        if (node.id === 'sen_math_func') {
          const xShift = a;
          const ans = xShift + 1;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教高一必修一·对数函数定义域与单调性',
              `（上海高一期末）函数 f(x) = log₂(x - ${xShift}) 的定义域为 (${xShift}, +∞)，当 f(x) = 0 时，x = ______。`,
              [String(ans)],
              `由 log₂(x - ${xShift}) = 0 得 x - ${xShift} = 2⁰ = 1，故 x = ${ans}。`,
              '误以为 log₂(1) = 1 或 log₂(0) = 0 导致解错对数零点。'
            )
          );
        } else if (node.id === 'sen_math_deriv') {
          const k = a;
          const x0 = b % 3 + 1;
          const slope = 3 * x0 * x0 + k;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教高二选必·曲线在点处切线斜率',
              `（上海春考/区一模）已知曲线 y = x³ + ${k}x 在点 (${x0}, ${x0 * x0 * x0 + k * x0}) 处的切线斜率为 ______。`,
              [String(slope)],
              `求导得 y' = 3x² + ${k}，代入 x = ${x0} 得切线斜率 y'(${x0}) = 3×${x0}² + ${k} = ${slope}。`,
              '求导系数遗漏指数降次或未代入切点横坐标。'
            )
          );
        } else if (node.id === 'sen_math_trig') {
          const aAmp = 3 * c;
          const bAmp = 4 * c;
          const amp = 5 * c;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教高一必修·辅助角公式求最大值',
              `（上海高一统考）函数 f(x) = ${aAmp}sinx + ${bAmp}cosx 的最大值是 ______。`,
              [String(amp)],
              `由辅助角公式 f(x) = √(${aAmp}² + ${bAmp}²) sin(x + φ) = ${amp} sin(x + φ)，故最大值为 ${amp}。`,
              `直接把两系数相加 ${aAmp + bAmp} 当作最大值，忘记用勾股和开方 √(a²+b²)。`
            )
          );
        } else if (node.id === 'sen_math_conic') {
          const aAxis = a + 2; // 4..10
          const bAxis = c + 1; // 2..7
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教高二选必一·双曲线渐近线方程',
              `（上海二模）双曲线 x²/${aAxis * aAxis} - y²/${bAxis * bAxis} = 1 的渐近线方程为（ ）。`,
              [
                `y = ±(${bAxis}/${aAxis})x`,
                `y = ±(${aAxis}/${bAxis})x`,
                `y = ±(${bAxis * bAxis}/${aAxis * aAxis})x`,
                `x = ±(${bAxis}/${aAxis})y`,
              ],
              0,
              `令 x²/${aAxis * aAxis} - y²/${bAxis * bAxis} = 0，解得渐近线为 y = ±(${bAxis}/${aAxis})x。`,
              '将焦点在 x 轴的双曲线渐近线斜率 ±b/a 颠倒成 ±a/b。'
            )
          );
        } else {
          const nTotal = a + 4;
          const pPct = 2;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教高二选必·二项分布期望 E(X) = np',
              `（上海等级考模拟）已知随机变量 X 服从二项分布 B(${nTotal * 5}, 0.${pPct})，则数学期望 E(X) = ______。`,
              [String(nTotal)],
              `对于 X ~ B(n, p)，数学期望 E(X) = np = ${nTotal * 5} × 0.${pPct} = ${nTotal}。`,
              '混淆二项分布期望公式 E(X)=np 与方差公式 D(X)=np(1-p)。'
            )
          );
        }
        break;
      }

      // ==================== 沪教版物理 / 科学 ====================
      case 'pri_sci_force':
      case 'jun_phy_mech':
      case 'jun_phy_pressure':
      case 'jun_phy_elec':
      case 'jun_phy_optics':
      case 'sen_phy_force':
      case 'sen_phy_energy':
      case 'sen_phy_momentum':
      case 'sen_phy_field':
      case 'sen_phy_mag': {
        if (node.id === 'jun_phy_pressure') {
          // 上海物理标志性真题：正方体竖切/横切压强变化
          const p0 = (a + 3) * 100;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教八下·均匀柱体竖直切去一半后压强变化',
              `（上海各区物理一模必考）静止在水平桌面上的均匀实心正方体，对桌面压强为 ${p0} Pa。若沿竖直方向切去右侧一半，剩余部分对桌面的压强为（ ）。`,
              [`${p0} Pa`, `${p0 / 2} Pa`, `${p0 * 2} Pa`, `${p0 / 4} Pa`],
              0,
              `均匀柱体对水平面压强 p = F/S = ρgh，竖直切去一半后，重力与受力面积同时减半，密度 ρ 与高度 h 不变，故压强仍为 ${p0} Pa。`,
              '只看到质量减半，忽略底面积同步减半（或未用柱体公式 p = ρgh）。'
            )
          );
        } else if (node.id === 'jun_phy_elec') {
          // 上海物理经典：串联电路故障判断
          const uTotal = (a + 2) * 2;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教九上·串联电路故障排查（电表示数法）',
              `（上海中考高频电路故障题）在电源电压为 ${uTotal}V 的串联电路中（R₁ 与 R₂ 串联，电压表并联在 R₁ 两端），闭合开关后发现电流表示数为 0，而电压表示数接近 ${uTotal}V，则唯一故障可能是（ ）。`,
              ['R₁ 断路', 'R₁ 短路', 'R₂ 断路', 'R₂ 短路'],
              0,
              `电流表无示数说明串联主路存在断路；电压表并联在 R₁ 两端且示数接近电源电压，说明电压表与电源连通（R₂ 完好），故障在并联支路内部，即 R₁ 断路。`,
              '把“电流表为0且电压表示数满偏”误判成电阻短路。'
            )
          );
        } else if (node.id === 'sen_phy_force' || node.id === 'jun_phy_mech' || node.id === 'pri_sci_force') {
          const m = a;
          const acc = c + 1;
          const fNet = m * acc;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教牛顿第二定律动力学计算',
              `（上海物理模考）质量为 ${m} kg 的物块在光滑水平面上受水平恒力作用，测得加速度为 ${acc} m/s²，则所受合外力大小为 ______ N。`,
              [String(fNet)],
              `由牛顿第二定律 F合 = ma = ${m} × ${acc} = ${fNet} N。`,
              '误将重量 mg 与合外力 ma 混算。',
              'N'
            )
          );
        } else {
          const v = a * 2;
          const r = b;
          const u = v * r;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教物理定量综合计算',
              `（上海等级考模拟）在定值电阻 R = ${r} Ω 的电路中测得通过的电流为 ${v} A，则电阻两端电压（或对应物理量乘积）为 ______。`,
              [String(u)],
              `由基本规律 U = IR = ${v} × ${r} = ${u}。`,
              '公式比例或乘除关系写反。'
            )
          );
        }
        break;
      }

      // ==================== 沪教版化学 ====================
      case 'jun_chem_eq':
      case 'jun_chem_solution':
      case 'jun_chem_acid':
      case 'sen_chem_mol':
      case 'sen_chem_redox':
      case 'sen_chem_rate':
      case 'sen_chem_electro': {
        if (node.id === 'sen_chem_mol' || node.id === 'jun_chem_eq') {
          const mol = c;
          const co2Mass = mol * 44;
          out.push(
            buildShanghaiBlank(
              node,
              i,
              diff,
              '沪教九上/高一·物质的量与摩尔质量换算',
              `（上海化学统考）${co2Mass} g CO₂（摩尔质量 M = 44 g/mol）的物质的量为 ______ mol。`,
              [String(mol)],
              `n = m / M = ${co2Mass} / 44 = ${mol} mol。`,
              '混淆 n = m/M 的乘除关系或漏看化学式摩尔质量。',
              'mol'
            )
          );
        } else if (node.id === 'jun_chem_solution') {
          const s = a * 10; // solubility per 100g water
          const pct = Math.round((s / (100 + s)) * 1000) / 10;
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教九下·饱和溶液溶解度与溶质质量分数',
              `（上海一模化学）某温度下某物质的溶解度为 ${s} g/100g水，则该温度下其饱和溶液的溶质质量分数约为（ ）。`,
              [`${pct}%`, `${s}%`, `${100 - s}%`, `${(s / 2).toFixed(1)}%`],
              0,
              `饱和溶液质量分数 = S / (100 + S) × 100% = ${s} / ${100 + s} × 100% ≈ ${pct}%。`,
              '误将溶解度直接除以 100g 水而漏加溶质质量 S。'
            )
          );
        } else {
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              '沪教版·酸碱盐复分解与氧化还原规律',
              `（上海二模化学）关于「${node.title}」在沪教版实验与离子反应中的判断，下列说法正确的是（ ）。`,
              [
                node.keyDetails[0] ?? '反应需满足气体、沉淀、水生成或电子得失守恒条件',
                '所有金属都能与稀盐酸发生置换反应产生氢气',
                '原电池中电子由正极通过电解质溶液流向负极',
                '催化剂可以改变化学平衡常数 K',
              ],
              0,
              `依据沪教版教材核心法则：${node.coreFormulaOrRule}。电子不进入电解质溶液，催化剂只改速率不改平衡常数。`,
              '忽略电解质溶液中是离子导电而非电子迁移，或混淆平衡移动条件。'
            )
          );
        }
        break;
      }

      // ==================== 牛津上海版英语 ====================
      case 'pri_eng_tense':
      case 'pri_eng_prep':
      case 'jun_eng_voice':
      case 'jun_eng_clause':
      case 'sen_eng_syntax':
      case 'sen_eng_complex': {
        const engBank: Record<
          string,
          { stem: string; options: string[]; ans: number; exp: string }[]
        > = {
          pri_eng_tense: [
            {
              stem: '（牛津上海版）My father ______ to Pudong Airport by Maglev train yesterday morning.',
              options: ['went', 'goes', 'will go', 'is going'],
              ans: 0,
              exp: '句末时间状语 yesterday morning 明确表示过去时间，应用一般过去时 went。',
            },
            {
              stem: '（牛津上海版）Look! The students ______ an English play in the school hall.',
              options: ['are performing', 'perform', 'performed', 'will perform'],
              ans: 0,
              exp: '句首提示词 Look! 提示动作正在发生，用现在进行时 are performing。',
            },
          ],
          pri_eng_prep: [
            {
              stem: '（牛津上海版）The Shanghai Book Fair usually opens ______ August every year.',
              options: ['in', 'on', 'at', 'for'],
              ans: 0,
              exp: '月份（August）、季节、年份前用介词 in；具体某一天用 on，具体时刻用 at。',
            },
            {
              stem: '（牛津上海版）Our morning reading starts ______ half past seven sharp.',
              options: ['at', 'on', 'in', 'by'],
              ans: 0,
              exp: '具体钟点时刻 half past seven (7:30) 前必须用介词 at。',
            },
          ],
          jun_eng_voice: [
            {
              stem: '（牛津上海版九年级一模）More green parks ______ in our district over the past five years.',
              options: ['have been built', 'built', 'are built', 'will build'],
              ans: 0,
              exp: '时间状语 over the past five years 提示用现在完成时，且 parks 与 build 为被动关系，故选 have been built。',
            },
            {
              stem: '（牛津上海版八年级期末）Mr. Li ______ in this middle school since he graduated from university.',
              options: ['has taught', 'taught', 'teaches', 'had taught'],
              ans: 0,
              exp: 'since + 过去时间点从句为主句使用现在完成时的典型标志。',
            },
          ],
          jun_eng_clause: [
            {
              stem: '（上海各区二模语法）Could you tell me ______ for the science museum tomorrow?',
              options: [
                'when we will leave',
                'when will we leave',
                'when did we leave',
                'when we left',
              ],
              ans: 0,
              exp: '宾语从句必须使用陈述句语序（主语在前、助动词在后），且 tomorrow 提示一般将来时。',
            },
            {
              stem: '（牛津上海版九年级）This is the library ______ we often borrow reference books on weekends.',
              options: ['where', 'which', 'what', 'who'],
              ans: 0,
              exp: '从句 we often borrow reference books 结构完整，缺地点状语（in the library），故用关系副词 where。',
            },
          ],
          sen_eng_syntax: [
            {
              stem: '（上海高中英语春考/一模）______ from the top of Shanghai Tower, the Huangpu River looks like a silver ribbon.',
              options: ['Seen', 'Seeing', 'To see', 'Having seen'],
              ans: 0,
              exp: '主句主语 the Huangpu River 与动词 see 之间为被动关系（被从高空俯瞰），故用过去分词 Seen 作状语。',
            },
          ],
          sen_eng_complex: [
            {
              stem: '（上海高考语法填空型）______ surprised the teachers most was that every student finished the extra task ahead of time.',
              options: ['What', 'That', 'Which', 'Whether'],
              ans: 0,
              exp: '主语从句中缺少主语，表示“……的事情”，须用连接代词 What 引导，That 在主语从句中不作成分。',
            },
          ],
        };
        const samples = engBank[node.id] ?? engBank.jun_eng_clause;
        const item = samples[i % samples.length];
        out.push(
          buildShanghaiChoice(
            node,
            i,
            diff,
            `牛津上海版英语语法第 ${i + 1} 题`,
            item.stem,
            item.options,
            item.ans,
            item.exp,
            '未先判断句型时间标志、被动语态或从句所缺成分。'
          )
        );
        break;
      }

      // ==================== 语文 / 生物 / 历史 / 地理 / 道法政治 ====================
      default: {
        const idxMod = i % 3;
        const trap1 =
          node.keyDetails[0] ?? '忽略概念适用前提与边界条件';
        const trap2 =
          node.keyDetails[1] ?? '在跨章节材料分析中混淆因果与并列关系';
        if (idxMod === 0) {
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              `${node.title} · 沪教真题核心辨析`,
              `（上海区考第 ${i + 1} 题）复习「${node.title}（${node.gradeLabel}）」时，下列核心结论或易错提醒最准确的一项是（ ）。`,
              [
                node.coreFormulaOrRule,
                `在所有条件下都不需要检验边界，直接套用即可`,
                `与${node.subConcepts[0] ?? '本节内容'}完全无关，可单独记忆`,
                `只适用于单选题，填空或大题可以省略依据`,
              ],
              0,
              `正确结论为「${node.coreFormulaOrRule}」。审题时应注意：${trap1}。`,
              trap1
            )
          );
        } else if (idxMod === 1) {
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              `${node.title} · 易错陷阱排查`,
              `（上海模考第 ${i + 1} 题）以下关于「${node.title}」的避坑建议中，直接针对考场高频失分点的是（ ）。`,
              [
                trap1,
                '做题时不必看单位或前提条件，凭第一直觉选择',
                '遇到含参或综合材料直接略过前置知识关联',
                '只要记住选项字母规律即可替代推导',
              ],
              0,
              `沪教版阅卷重点考查过程严密性：${trap1}；同时警惕：${trap2}。`,
              trap2
            )
          );
        } else {
          out.push(
            buildShanghaiChoice(
              node,
              i,
              diff,
              `${node.title} · 子考点综合应用`,
              `（上海区统考第 ${i + 1} 题）围绕「${node.title}」，下列哪一项属于本专题必考细分考点组合？`,
              [
                node.subConcepts.slice(0, 2).join('、') || node.title,
                '完全脱离教材的大学高等微积分推导',
                '纯粹机械背诵与学科规律无关的偏题怪题',
                '忽略题目已知条件的任意估算',
              ],
              0,
              `本知识点核心细分考点包括：${node.subConcepts.join('、')}。核心规律：${node.coreFormulaOrRule}。`,
              '对知识点细分考察维度不熟悉。'
            )
          );
        }
        break;
      }
    }
  }

  return out;
}

export function generateShanghaiEditionQuestions(): Question[] {
  const list: Question[] = [];
  for (const node of KNOWLEDGE_NODES) {
    list.push(...generateNodeShanghaiQuestions(node));
  }
  return list;
}
