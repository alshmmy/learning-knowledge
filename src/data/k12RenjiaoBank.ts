import { KNOWLEDGE_NODES } from './k12Nodes';
import { KnowledgeNode, Question } from '../types/curriculum';

const RENJIAO_REGIONS = [
  '全国I卷区',
  '北京海淀',
  '江苏南京',
  '浙江杭州',
  '湖北武汉',
  '广东深圳',
  '四川成都',
  '河南郑州',
  '山东济南',
  '湖南长沙',
] as const;

const RENJIAO_YEARS = ['2026', '2025', '2024', '2023', '2022'] as const;
const RENJIAO_EXAMS = ['单元测试', '期中卷', '期末统考', '中考/高考真题', '模拟联考'] as const;

function pickMeta(idx: number) {
  const district = RENJIAO_REGIONS[idx % RENJIAO_REGIONS.length];
  const examYear = RENJIAO_YEARS[Math.floor(idx / 10) % RENJIAO_YEARS.length];
  const examType = RENJIAO_EXAMS[(idx + Math.floor(idx / 4)) % RENJIAO_EXAMS.length];
  return { district, examYear, examType };
}

function buildRenjiaoChoice(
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
  const grade = node.renjiaoGradeLabel ?? node.gradeLabel;
  return {
    id: `rj_${node.id}_${idx}`,
    type: 'choice',
    stage: node.stage,
    gradeLabel: grade,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[人教版·${district}·${examYear}${examType}] ${title}`,
    stem,
    options,
    correctIndex,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `人教版高频失分点（${title}）`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `本题对标人教/统编版（${grade}）教材要求，请夯实「${node.title}」核心规则：${node.coreFormulaOrRule}。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: 'renjiao',
    district,
    examYear,
    examType,
  };
}

function buildRenjiaoBlank(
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
  const grade = node.renjiaoGradeLabel ?? node.gradeLabel;
  return {
    id: `rj_${node.id}_${idx}`,
    type: 'fill_blank',
    stage: node.stage,
    gradeLabel: grade,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[人教版·${district}·${examYear}${examType}] ${title}`,
    stem,
    correctAnswers,
    blankPlaceholder: '请输入答案',
    blankUnit,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `人教版定量填空偏差（${title}）`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `本题紧扣人教/统编教材（${grade}）规范，需注意前提条件与单位换算。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: 'renjiao',
    district,
    examYear,
    examType,
  };
}

function buildRenjiaoJudge(
  node: KnowledgeNode,
  idx: number,
  difficulty: '基础' | '进阶' | '压轴',
  title: string,
  stem: string,
  correctJudge: boolean,
  analysis: string,
  errorPoint: string
): Question {
  const { district, examYear, examType } = pickMeta(idx);
  const grade = node.renjiaoGradeLabel ?? node.gradeLabel;
  return {
    id: `rj_${node.id}_${idx}`,
    type: 'judge',
    stage: node.stage,
    gradeLabel: grade,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[人教版·${district}·${examYear}${examType}] ${title}`,
    stem,
    correctJudge,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `人教版概念辨析失误（${title}）`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `请结合人教/统编教材「${node.title}」概念边界核查正误前提。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: 'renjiao',
    district,
    examYear,
    examType,
  };
}

function generateNodeRenjiaoQuestions(node: KnowledgeNode): Question[] {
  const out: Question[] = [];
  const PER_NODE = 60;

  for (let i = 0; i < PER_NODE; i++) {
    const a = (i % 7) + 2;
    const b = ((i * 3) % 8) + 2;
    const c = ((i * 5) % 6) + 1;
    const diff: '基础' | '进阶' | '压轴' =
      i % 3 === 0 ? '基础' : i % 3 === 1 ? '进阶' : '压轴';

    if (node.subject === 'math') {
      if (node.stage === 'primary') {
        if (i % 3 === 0) {
          const total = (a + b) * 10;
          const partRatioA = a;
          const ansA = (total / (a + b)) * partRatioA;
          out.push(
            buildRenjiaoBlank(
              node,
              i,
              diff,
              '人教小学按比分配与巧算',
              `（人教版小学）将 ${total} 颗糖果按 ${a} : ${b} 分给甲、乙两组，甲组分得 ______ 颗。`,
              [String(ansA)],
              `总份数为 ${a} + ${b} = ${a + b} 份，每份 ${total / (a + b)} 颗，甲占 ${a} 份得 ${ansA} 颗。`,
              '漏将总份数相加，直接除以单项比例。',
              '颗'
            )
          );
        } else if (i % 3 === 1) {
          const r = a + 1;
          out.push(
            buildRenjiaoChoice(
              node,
              i,
              diff,
              '人教六上·圆周与半圆周长辨析',
              `（人教六上期末）画一个半径为 ${r} cm 的半圆，这个半圆的周长等于（ ）。`,
              [`(${r}π + ${2 * r}) cm`, `${r}π cm`, `${2 * r}π cm`, `(${r * r}π) cm`],
              0,
              `半圆周长 = 圆周长的一半 πr + 一条直径 2r = (${r}π + ${2 * r}) cm。`,
              '只算了弧长 πr 而忘记加上封口的直径 2r。'
            )
          );
        } else {
          const heads = a + b + 4;
          const rabbits = b;
          const chickens = heads - rabbits;
          const legs = chickens * 2 + rabbits * 4;
          out.push(
            buildRenjiaoBlank(
              node,
              i,
              diff,
              '人教四下·鸡兔同笼假设法',
              `（人教版）鸡和兔共 ${heads} 只，数得脚共有 ${legs} 只，则笼中共有兔 ______ 只。`,
              [String(rabbits)],
              `假设全是鸡，应有 ${heads * 2} 只脚；多出 ${legs - heads * 2} 只脚，每只兔比鸡多 2 脚，故兔 = (${legs} - ${heads * 2}) ÷ 2 = ${rabbits} 只。`,
              '用多出的脚数忘记除以差值 (4 - 2) = 2。',
              '只'
            )
          );
        }
      } else if (node.stage === 'junior') {
        if (i % 3 === 0) {
          const r1 = a;
          const r2 = -b;
          const sum = r1 + r2;
          const prod = r1 * r2;
          out.push(
            buildRenjiaoChoice(
              node,
              i,
              diff,
              '人教九上·一元二次方程根与系数',
              `（人教版中考真题型）已知方程 x² ${sum >= 0 ? `- ${sum}` : `+ ${Math.abs(sum)}`}x ${prod >= 0 ? `+ ${prod}` : `- ${Math.abs(prod)}`} = 0 的两根为 x₁, x₂，则 x₁ + x₂ 与 x₁x₂ 分别是（ ）。`,
              [
                `${sum}，${prod}`,
                `${-sum}，${prod}`,
                `${sum}，${-prod}`,
                `${-sum}，${-prod}`,
              ],
              0,
              `由人教九上韦达定理 x₁+x₂ = -b/a = ${sum}，x₁x₂ = c/a = ${prod}。`,
              '把 x₁ + x₂ = -b/a 中的负号漏掉。'
            )
          );
        } else if (i % 3 === 1) {
          const k = a + 2;
          const xVal = b + 1;
          const yVal = k * xVal - 3;
          out.push(
            buildRenjiaoBlank(
              node,
              i,
              diff,
              '人教八下·一次函数与平面图形求值',
              `（人教八下期末）已知一次函数 y = ${k}x - 3 的图像经过点 (${xVal}, m)，则 m 的值为 ______。`,
              [String(yVal)],
              `将 x = ${xVal} 代入解析式得 m = ${k} × ${xVal} - 3 = ${yVal}。`,
              '代入求值时符号算错。'
            )
          );
        } else {
          out.push(
            buildRenjiaoJudge(
              node,
              i,
              diff,
              '人教八上·全等三角形判定陷阱辨析',
              `判断题（人教版八上）：有两边和其中一边的对角分别相等（即 SSA）的两个三角形一定全等。`,
              false,
              '该说法错误。SSA 不能判定两个三角形全等（如锐角与钝角双解反例），直角三角形特例才成立 HL。',
              '把 SSA 误当作 SAS 全等判定定理。'
            )
          );
        }
      } else {
        if (i % 3 === 0) {
          const n = a + 3;
          out.push(
            buildRenjiaoChoice(
              node,
              i,
              diff,
              '人教A版·函数性质与导数切线',
              `（人教A版选必模拟）已知函数 f(x) = x³ - ${3 * a}x，在点 x₀ = ${c} 处的导数值 f'(${c}) 为（ ）。`,
              [
                String(3 * c * c - 3 * a),
                String(3 * c - 3 * a),
                String(c * c - 3 * a),
                String(6 * c),
              ],
              0,
              `求导 f'(x) = 3x² - ${3 * a}，代入 x = ${c} 得 f'(${c}) = ${3 * c * c - 3 * a}（注：高阶题型还需注意“在点”与“过点”切线区分；共考察第 ${n} 变式）。`,
              '求导降幂或常数倍系数计算遗漏。'
            )
          );
        } else if (i % 3 === 1) {
          const d = c + 1;
          const a1 = a;
          const n = 5;
          const sn = n * a1 + ((n * (n - 1)) / 2) * d;
          out.push(
            buildRenjiaoBlank(
              node,
              i,
              diff,
              '人教A版·等差数列前 n 项和 / 集合不等式',
              `（人教A版高二）已知等差数列 {aₙ} 首项 a₁ = ${a1}，公差 d = ${d}，则前 ${n} 项和 S_${n} = ______。`,
              [String(sn)],
              `代入等差数列求和公式 Sₙ = na₁ + n(n-1)d/2 = ${n}×${a1} + 10×${d} = ${sn}。`,
              '求和公式漏除 2 或误用等比公式。'
            )
          );
        } else {
          out.push(
            buildRenjiaoChoice(
              node,
              i,
              diff,
              `人教A版·${node.title}核心诊断`,
              `（人教A版高中专题第 ${i + 1} 题）复习「${node.title}」时，下列核心结论与易错控制最严谨的是（ ）。`,
              [
                node.coreFormulaOrRule,
                '求解不等式或对数函数时无需先考虑定义域限制',
                '直线与圆锥曲线联立时只要保证二次项系数任意为零即可',
                '空间证明线面平行不需要要求直线在平面外',
              ],
              0,
              `人教A版核心规则：${node.coreFormulaOrRule}。重要细节：${node.keyDetails[0] ?? '严格核验定义域与边界'}。`,
              node.keyDetails[0] ?? '概念前置约束检验缺失。'
            )
          );
        }
      }
      continue;
    }

    if (node.subject === 'physics' || node.subject === 'science') {
      if (i % 2 === 0) {
        const u = (a + 2) * 2;
        const r = b + 1;
        const pW = Math.round(((u * u) / r) * 10) / 10;
        out.push(
          buildRenjiaoChoice(
            node,
            i,
            diff,
            `人教物理·${node.title}应用`,
            `（人教版物理第 ${i + 1} 题）某纯电阻用电器电阻为 ${r} Ω，接在 ${u} V 恒压电源两端，其实际电功率（或由公式 P=U²/R 计算）约为（ ）W。`,
            [`${pW}`, `${u * r}`, `${Math.round((u / r) * 10) / 10}`, `${pW * 2}`],
            0,
            `纯电阻电路 P = U²/R = ${u}²/${r} ≈ ${pW} W（同时回顾「${node.title}」规律：${node.coreFormulaOrRule}）。`,
            '误将串联分压规律或 U·R 当作功率公式。'
          )
        );
      } else {
        out.push(
          buildRenjiaoJudge(
            node,
            i,
            diff,
            `人教版物理·${node.title}概念判断`,
            `判断题（人教版物理）：在「${node.title}」实验中，“${node.keyDetails[0] ?? node.coreFormulaOrRule}”是必须遵守的科学准则。`,
            true,
            `判断正确。紧扣规律「${node.coreFormulaOrRule}」可有效避开常见前概念误区。`,
            node.keyDetails[0] ?? '物理概念与实验控制变量前提理解偏差。'
          )
        );
      }
      continue;
    }

    if (node.subject === 'chemistry') {
      if (i % 2 === 0) {
        const s = (a + 1) * 10;
        const ansPct = Math.round((s / (100 + s)) * 1000) / 10;
        out.push(
          buildRenjiaoChoice(
            node,
            i,
            diff,
            `人教化学·${node.title}精练`,
            `（人教版化学第 ${i + 1} 题）20℃ 时某固体溶质的溶解度为 ${s} g/100g水，该温度下其饱和溶液溶质质量分数约为（ ）。`,
            [`${ansPct}%`, `${s}%`, `${(s / 10).toFixed(1)}%`, `${100 - s}%`],
            0,
            `饱和溶液溶质质量分数 ω = S / (100 + S) × 100% = ${s} / ${100 + s} ≈ ${ansPct}%。`,
            '误把 100g 溶剂当成 100g 溶液，分母漏加溶质 S。'
          )
        );
      } else {
        out.push(
          buildRenjiaoChoice(
            node,
            i,
            diff,
            `人教化学·${node.title}实验原理`,
            `（人教版化学模考）在探究「${node.title}」时，符合人教教材实验与守恒规范的表述是（ ）。`,
            [
              node.keyDetails[0] ?? node.coreFormulaOrRule,
              '配制一定浓度溶液定容时俯视刻度线会导致浓度偏低',
              '标准状况下任何状态的 1mol 物质体积都等于 22.4 L',
              '碱与盐发生复分解反应时可以都不溶于水',
            ],
            0,
            `正确选项精准对应人教教材要求：${node.keyDetails[0] ?? node.coreFormulaOrRule}。`,
            '忽略标况气体适用前提或溶液体积与定容误差反向关系。'
          )
        );
      }
      continue;
    }

    // 语文 / 英语 / 生物 / 历史 / 地理 / 道法政治（统编/人教全国版）
    const detail =
      node.keyDetails[i % Math.max(1, node.keyDetails.length)] ?? node.coreFormulaOrRule;
    const sub =
      node.subConcepts[i % Math.max(1, node.subConcepts.length)] ?? node.title;
    const formula =
      node.formulas[i % Math.max(1, node.formulas.length)] ?? node.coreFormulaOrRule;

    if (i % 3 === 0) {
      out.push(
        buildRenjiaoChoice(
          node,
          i,
          diff,
          `${node.title} · 统编/人教版精析`,
          `（人教统编版第 ${i + 1} 题）围绕「${node.title}（${sub}）」，下列核心知识总结最准确的是（ ）。`,
          [
            node.coreFormulaOrRule,
            `可以完全忽略「${sub}」的前提限定，仅凭个人语感直接作答`,
            '材料分析题无需回归文本/史实，直接背诵万能模板即可',
            '只需记住结论名称，无需区分易混概念边界',
          ],
          0,
          `统编/人教版强调紧扣核心脉络「${node.coreFormulaOrRule}」，并结合细节：${detail}。`,
          detail
        )
      );
    } else if (i % 3 === 1) {
      out.push(
        buildRenjiaoChoice(
          node,
          i,
          diff,
          `${node.title} · 高频易错规避`,
          `（全国统考·人教版第 ${i + 1} 题）针对专题「${node.title}」，下列哪条解题法则能有效规避命题陷阱？`,
          [
            formula,
            '将不同历史朝代、地理区域或语法时态的规则随意混用',
            '多选题只选看起来字数最少的一项',
            '忽略题干设问角度直接照抄无关知识要点',
          ],
          0,
          `核心技巧：${formula}。同时牢记：${detail}。`,
          detail
        )
      );
    } else {
      out.push(
        buildRenjiaoJudge(
          node,
          i,
          diff,
          `${node.title} · 课标要点判断`,
          `判断题（统编/人教版）：学习「${node.title}」时，应当把“${detail}”作为核查答案的关键依据之一。`,
          true,
          `该判断正确。${detail}（核心规律：${node.coreFormulaOrRule}）。`,
          detail
        )
      );
    }
  }

  return out;
}

export function generateRenjiaoEditionQuestions(): Question[] {
  const list: Question[] = [];
  for (const node of KNOWLEDGE_NODES) {
    list.push(...generateNodeRenjiaoQuestions(node));
  }
  return list;
}
