import { KNOWLEDGE_NODES } from './k12Nodes';
import { KnowledgeNode, Question } from '../types/curriculum';

function buildGradedChoice(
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
  return {
    id: `gr_${node.id}_${idx}`,
    type: 'choice',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${difficulty}强化] ${title}`,
    stem,
    options,
    correctIndex,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `${node.title} · ${difficulty}层级失误`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `该题属于「${node.title}」${difficulty}梯度专项，建议沿先修链巩固核心法则：${node.coreFormulaOrRule}`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: idx % 3 === 0 ? 'shanghai' : idx % 3 === 1 ? 'renjiao' : 'general',
  };
}

function buildGradedBlank(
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
  return {
    id: `gr_${node.id}_${idx}`,
    type: 'fill_blank',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${difficulty}强化] ${title}`,
    stem,
    correctAnswers,
    blankPlaceholder: '请输入结果',
    blankUnit,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `${node.title} · ${difficulty}定量偏差`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `请在「${node.title}」的${difficulty}训练中注意单位统一与符号检验。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: idx % 3 === 0 ? 'shanghai' : idx % 3 === 1 ? 'renjiao' : 'general',
  };
}

function buildGradedMultiChoice(
  node: KnowledgeNode,
  idx: number,
  difficulty: '基础' | '进阶' | '压轴',
  title: string,
  stem: string,
  options: string[],
  correctIndices: number[],
  analysis: string,
  errorPoint: string
): Question {
  return {
    id: `gr_${node.id}_${idx}`,
    type: 'multi_choice',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${difficulty}多选] ${title}`,
    stem,
    options,
    correctIndices,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `${node.title} · 多维辨析漏选`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `多选题考查「${node.title}」多条件同时成立与边界甄别能力。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: idx % 3 === 0 ? 'shanghai' : idx % 3 === 1 ? 'renjiao' : 'general',
  };
}

function buildGradedJudge(
  node: KnowledgeNode,
  idx: number,
  difficulty: '基础' | '进阶' | '压轴',
  title: string,
  stem: string,
  correctJudge: boolean,
  analysis: string,
  errorPoint: string
): Question {
  return {
    id: `gr_${node.id}_${idx}`,
    type: 'judge',
    stage: node.stage,
    gradeLabel: node.gradeLabel,
    subject: node.subject,
    knowledgeNodeId: node.id,
    title: `[${difficulty}判断] ${title}`,
    stem,
    correctJudge,
    difficulty,
    analysis,
    defaultDiagnostic: {
      problemType: `${node.title} · 概念辨析误判`,
      errorPoint,
      rootCauseNodeId: node.prerequisites[0] ?? node.id,
      rootCauseReason: `概念判断出错说明对「${node.title}」成立前提或反例把握不足。`,
    },
    extensionQuestionIds: [],
    source: 'builtin',
    edition: idx % 3 === 0 ? 'shanghai' : idx % 3 === 1 ? 'renjiao' : 'general',
  };
}

function generateNodeGradedQuestions(node: KnowledgeNode): Question[] {
  const out: Question[] = [];
  const PER_NODE = 280; // 61 * 280 = +17,080 -> 30,740 total built-in

  for (let i = 0; i < PER_NODE; i++) {
    const tier: '基础' | '进阶' | '压轴' =
      i < 95 ? '基础' : i < 190 ? '进阶' : '压轴';

    const p = (i % 11) + 2; // 2..12
    const q = ((i * 7) % 13) + 3; // 3..15
    const r = ((i * 5) % 9) + 1; // 1..9
    const k = Math.floor(i / 11) + 1; // 1..26

    if (node.subject === 'math') {
      if (node.stage === 'primary') {
        if (tier === '基础') {
          if (i % 2 === 0) {
            const total = (p + q) * (r + 1);
            const part = p * (r + 1);
            out.push(
              buildGradedBlank(
                node,
                i,
                tier,
                `${node.title} · 基础算理第${i + 1}题`,
                `把 ${total} 按 ${p} : ${q} 分配成两部分，较小/前一部分的值为 ______。`,
                [String(part)],
                `总份数 = ${p} + ${q} = ${p + q}，每份 = ${total} ÷ ${p + q} = ${r + 1}，第一部分 = ${p} × ${r + 1} = ${part}。`,
                '未先求总份数或乘法计算出错。'
              )
            );
          } else {
            const x = p * 4;
            const y = q * 4;
            out.push(
              buildGradedJudge(
                node,
                i,
                tier,
                `${node.title} · 基础概念判定`,
                `判断题：化简比 ${x} : ${y} 时，将前项和后项同时除以 4 得到 ${p} : ${q}，比值不变。`,
                true,
                `根据比的基本性质，比的前项和后项同时乘或除以相同的非零数（4），比值不变。`,
                '混淆比的基本性质与加法运算。'
              )
            );
          }
        } else if (tier === '进阶') {
          const base = p * 10;
          const inc = (r % 4 + 1) * 10; // 10, 20, 30, 40%
          const afterInc = Math.round(base * (1 + inc / 100));
          const finalVal = Number((afterInc * (1 - inc / 100)).toFixed(2));
          out.push(
            buildGradedChoice(
              node,
              i,
              tier,
              `${node.title} · 单位“1”连续变化`,
              `一件商品原价 ${base} 元，先涨价 ${inc}%，再在此基础上降价 ${inc}%，现价是（ ）元。`,
              [
                String(finalVal),
                String(base),
                String(base + inc),
                String(Number((base * (1 - (inc * 2) / 100)).toFixed(2))),
              ],
              0,
              `先涨价后为 ${base}×(1+${inc}%) = ${afterInc} 元，再降价 ${inc}% 时单位“1”变为 ${afterInc} 元，现价 = ${afterInc}×(1-${inc}%) = ${finalVal} 元（低于原价）。`,
              '误以为先涨再降相同百分比后价格回到原价，忽略两次单位“1”不同。'
            )
          );
        } else {
          // 压轴
          const aLen = p + 3;
          const bLen = q + 2;
          const area = aLen * bLen;
          const cutA = p;
          const remain = area - cutA * bLen;
          out.push(
            buildGradedBlank(
              node,
              i,
              tier,
              `${node.title} · 压轴等积/比例综合`,
              `长方形水池长 ${aLen} m、宽 ${bLen} m，若把长缩短为 ${cutA} m 而宽不变，剩余矩形面积与裁剪后减少的面积之差（或剩余面积）为 ______ m²（填剩余部分面积）。`,
              [String(remain)],
              `剩余面积 = ${cutA} × ${bLen} = ${remain} m²（原面积 ${area} 减去减少的 ${(aLen - cutA) * bLen}）。`,
              '几何裁剪题未画草图导致长宽对应错误。',
              'm²'
            )
          );
        }
      } else if (node.stage === 'junior') {
        if (tier === '基础') {
          const x1 = r;
          const x2 = p;
          const sum = x1 + x2;
          const prod = x1 * x2;
          out.push(
            buildGradedChoice(
              node,
              i,
              tier,
              `${node.title} · 方程与代数基础`,
              `已知一元二次方程 x² - ${sum}x + ${prod} = 0 的两根为 x₁、x₂，则 x₁ + x₂ 与 x₁·x₂ 分别为（ ）。`,
              [`${sum} 和 ${prod}`, `-${sum} 和 ${prod}`, `${prod} 和 ${sum}`, `${sum} 和 -${prod}`],
              0,
              `由韦达定理 x₁ + x₂ = -b/a = ${sum}，x₁·x₂ = c/a = ${prod}。`,
              '套用韦达定理时漏掉 -b/a 中的负号。'
            )
          );
        } else if (tier === '进阶') {
          const m = r + 1;
          const n = p + 2;
          const val = m * m + n * n;
          out.push(
            buildGradedBlank(
              node,
              i,
              tier,
              `${node.title} · 进阶对称式恒等变形`,
              `若实数 x₁、x₂ 满足 x₁ + x₂ = ${m + n}，x₁·x₂ = ${m * n}，则 x₁² + x₂² = ______。`,
              [String(val)],
              `利用完全平方变形：x₁² + x₂² = (x₁ + x₂)² - 2x₁x₂ = ${(m + n) ** 2} - ${2 * m * n} = ${val}。`,
              '将 x₁² + x₂² 错记为 (x₁ + x₂)² 而忘记减去 2x₁x₂。'
            )
          );
        } else {
          // 压轴：动点、判别式与含参分类讨论
          const kTarget = p + 1;
          const maxB = 4 * kTarget;
          out.push(
            buildGradedChoice(
              node,
              i,
              tier,
              `${node.title} · 压轴含参分类与判别式`,
              `已知关于 x 的方程 ax² + ${maxB}x + ${kTarget} = 0 有两个不相等的实数根，则实数 a 的取值范围是（ ）。`,
              [
                `a < ${4 * kTarget} 且 a ≠ 0`,
                `a < ${4 * kTarget}`,
                `a ≤ ${4 * kTarget} 且 a ≠ 0`,
                `a > ${4 * kTarget}`,
              ],
              0,
              `一元二次方程必须同时满足：① 二次项系数 a ≠ 0；② Δ = ${maxB}² - 4a·${kTarget} > 0，解得 a < ${4 * kTarget} 且 a ≠ 0。`,
              '压轴含参方程只算 Δ > 0，漏掉隐藏前提“二次项系数 a ≠ 0”。'
            )
          );
        }
      } else {
        // senior math
        if (tier === '基础') {
          const coeff = p;
          const x0 = r;
          const ans = 2 * coeff * x0 + q;
          out.push(
            buildGradedBlank(
              node,
              i,
              tier,
              `${node.title} · 高中基础运算`,
              `设函数 f(x) = ${coeff}x² + ${q}x + ${k}，则导数 f'(${x0}) = ______。`,
              [String(ans)],
              `f'(x) = ${2 * coeff}x + ${q}，代入 x = ${x0} 得 ${2 * coeff}×${x0} + ${q} = ${ans}。`,
              '求导公式 (xⁿ)\' = n·xⁿ⁻¹ 计算失误或忘记常数导数为 0。'
            )
          );
        } else if (tier === '进阶') {
          const aRoot = r;
          const bRoot = r + p;
          out.push(
            buildGradedChoice(
              node,
              i,
              tier,
              `${node.title} · 进阶单调区间判定`,
              `已知某三次函数的导函数为 f'(x) = 3(x - ${aRoot})(x - ${bRoot})，则原函数 f(x) 的单调递减区间是（ ）。`,
              [`(${aRoot}, ${bRoot})`, `(-∞, ${aRoot})`, `(${bRoot}, +∞)`, `(-∞, ${aRoot}) ∪ (${bRoot}, +∞)`],
              0,
              `令 f'(x) < 0，开口向上的二次导函数两根之间小于 0，故单调递减区间为 (${aRoot}, ${bRoot})。`,
              '把导函数大于0与小于0对应的单调增减区间弄反。'
            )
          );
        } else {
          // 压轴：定义域优先与恒成立分离参数
          const m = p + 1;
          out.push(
            buildGradedMultiChoice(
              node,
              i,
              tier,
              `${node.title} · 压轴多维综合辨析`,
              `关于参数恒成立与函数定义域性质（以 f(x) = ${m}lnx - x 为例），下列推理正确的有（ ）。`,
              [
                '讨论单调性前必须先标明定义域 x ∈ (0, +∞)',
                `函数在 (0, ${m}) 上单调递增，在 (${m}, +∞) 上单调递减`,
                `函数的极大值同时也是最大值，等于 ${m}ln${m} - ${m}`,
                '对任意实数 x 都有 lnx ≤ x 成立，且仅在 x=1 取等（注意此条对全体实数不成立）',
              ],
              [0, 1, 2],
              `定义域 x > 0 是前提；f'(x) = ${m}/x - 1，令 f'(x) = 0 得极大值点 x = ${m}；D 项说“对任意实数 x”忽略了 x > 0 定义域限制。`,
              '压轴分析忽略对数函数 x > 0 的定义域约束。'
            )
          );
        }
      }
      continue;
    }

    if (node.subject === 'physics' || node.subject === 'science') {
      if (tier === '基础') {
        const mass = p;
        const acc = r + 1;
        out.push(
          buildGradedBlank(
            node,
            i,
            tier,
            `${node.title} · 基础定律定量训练`,
            `一物体质量 m = ${mass} kg，在合外力作用下产生 a = ${acc} m/s² 的加速度，合外力 F = ______ N。`,
            [String(mass * acc)],
            `由牛顿第二定律 F = ma = ${mass} × ${acc} = ${mass * acc} N。`,
            '代入公式时忘记单位国际制或算术出错。',
            'N'
          )
        );
      } else if (tier === '进阶') {
        const u = (p + 2) * 2;
        const r1 = r + 1;
        const r2 = r + 3;
        const iSeries = Number((u / (r1 + r2)).toFixed(2));
        out.push(
          buildGradedChoice(
            node,
            i,
            tier,
            `${node.title} · 进阶串联电路与能量转化`,
            `电源电压恒为 ${u}V，将 R₁ = ${r1}Ω 与 R₂ = ${r2}Ω 串联接入电路，闭合开关后干路电流约为（ ）A。`,
            [`${iSeries}`, `${(u / r1).toFixed(2)}`, `${(u / r2).toFixed(2)}`, `${(u / Math.abs(r1 - r2) || 1).toFixed(2)}`],
            0,
            `串联总电阻 R总 = R₁ + R₂ = ${r1 + r2}Ω，电流 I = U / R总 = ${u} / ${r1 + r2} ≈ ${iSeries} A。`,
            '串联总电阻误算成并联电阻或只除以单个电阻。'
          )
        );
      } else {
        const v0 = p * 2;
        const mu = 0.2;
        const g = 10;
        const stopDist = Number(((v0 * v0) / (2 * mu * g)).toFixed(2));
        out.push(
          buildGradedBlank(
            node,
            i,
            tier,
            `${node.title} · 压轴滑行制动距离陷阱`,
            `水平面上初速度 v₀ = ${v0} m/s 的滑块在动摩擦因数 μ = ${mu}（g = 10 m/s²）的粗糙面滑行直到停下，滑行总位移为 ______ m。`,
            [String(stopDist)],
            `由动能定理 -μmgx = 0 - ½mv₀²，解得 x = v₀²/(2μg) = ${v0 * v0} / (2×${mu}×10) = ${stopDist} m。`,
            '制动类题目若给定过长时间，容易超程算错或漏掉 ½ 系数。',
            'm'
          )
        );
      }
      continue;
    }

    if (node.subject === 'chemistry') {
      if (tier === '基础') {
        const mol = r;
        const mass = mol * 58.5;
        out.push(
          buildGradedBlank(
            node,
            i,
            tier,
            `${node.title} · 基础物质的量计算`,
            `已知 NaCl 的摩尔质量约为 58.5 g/mol，则 ${mass} g NaCl 的物质的量为 ______ mol。`,
            [String(mol)],
            `n = m / M = ${mass} / 58.5 = ${mol} mol。`,
            '混淆 n = m / M 与 m = n / M。',
            'mol'
          )
        );
      } else if (tier === '进阶') {
        const c1 = r;
        const v1 = p * 100;
        const v2 = v1 * 2;
        out.push(
          buildGradedChoice(
            node,
            i,
            tier,
            `${node.title} · 溶液稀释守恒`,
            `将 ${v1} mL 浓度为 ${c1}.0 mol/L 的盐酸加水稀释至 ${v2} mL，稀释后溶液物质的量浓度为（ ）mol/L。`,
            [`${(c1 / 2).toFixed(2)}`, `${c1.toFixed(2)}`, `${(c1 * 2).toFixed(2)}`, `${(c1 / 4).toFixed(2)}`],
            0,
            `稀释前后溶质物质的量守恒 c₁V₁ = c₂V₂，体积扩大 2 倍，浓度减半为 ${(c1 / 2).toFixed(2)} mol/L。`,
            '忽略稀释前后溶质物质的量守恒规律。'
          )
        );
      } else {
        out.push(
          buildGradedMultiChoice(
            node,
            i,
            tier,
            `${node.title} · 压轴守恒与平衡陷阱`,
            `关于「${node.title}」在复杂体系中的判断，下列符合化学定量与守恒原理的有（ ）。`,
            [
              node.coreFormulaOrRule,
              node.keyDetails[0] ?? '反应前后电荷守恒与原子守恒必须同时成立',
              '同温同压下，气体摩尔体积与气体分子的相对分子质量成正比',
              '向已达平衡的可逆反应体系中加入高效催化剂，正逆反应速率同等程度加快但平衡不移动',
            ],
            [0, 1, 3],
            `同温同压下气体摩尔体积相同（与摩尔质量无关），C 错；A、B、D 均符合教材守恒与平衡规律。`,
            '在阿伏加德罗定律与化学平衡移动中混淆速率与平衡转化率。'
          )
        );
      }
      continue;
    }

    // Biology / English / Chinese / History / Geography / Politics:
    // Alternate across Choice, Multi-Choice, Judge, and Fill-Blank across Foundation -> Intermediate -> Challenge
    const detail = node.keyDetails[i % Math.max(1, node.keyDetails.length)] ?? node.coreFormulaOrRule;
    const subConcept = node.subConcepts[i % Math.max(1, node.subConcepts.length)] ?? node.title;
    const mod = i % 4;

    if (tier === '基础') {
      if (mod === 0 || mod === 1) {
        out.push(
          buildGradedChoice(
            node,
            i,
            tier,
            `${node.title} · ${subConcept}基础识别`,
            `（基础第 ${i + 1} 练）围绕「${node.title}」中的核心要素「${subConcept}」，下列基础表述准确的一项是（ ）。`,
            [
              node.coreFormulaOrRule,
              `与「${subConcept}」无关，考试时可直接跳过前置条件`,
              `在任何语境或题型中都可以忽略关键词「${subConcept}」的限制`,
              `只需记住一个固定模板，不需要理解「${node.title}」的本质规律`,
            ],
            0,
            `核心规律为：${node.coreFormulaOrRule}。重点关注：${detail}。`,
            `对「${subConcept}」的基本概念边界记忆不清晰。`
          )
        );
      } else {
        out.push(
          buildGradedJudge(
            node,
            i,
            tier,
            `${node.title} · 易错概念判断`,
            `判断题：在「${node.title}」的解题中，“${detail}”是需要重点检查的关键准则。`,
            true,
            `该说法正确。「${node.title}」在基础阶段就必须养成核查「${detail}」的习惯。`,
            `忽视「${detail}」导致基础题丢分。`
          )
        );
      }
    } else if (tier === '进阶') {
      out.push(
        buildGradedChoice(
          node,
          i,
          tier,
          `${node.title} · 进阶迁移与排错（第 ${i + 1} 题）`,
          `（进阶第 ${i + 1} 练）在综合应用「${node.title}（${subConcept}）」时，下列哪种解题做法最能避免考场常见失分陷阱？`,
          [
            `先核查核心细节：${detail}`,
            '凭印象直接套用旧年级单一规律，不看新题干约束条件',
            '略过材料关键限定词，只按字面最长的选项作答',
            '遇到跨模块综合题时直接放弃关联基础知识',
          ],
          0,
          `进阶题常在题干隐含条件设坑，紧扣「${detail}」并结合「${node.coreFormulaOrRule}」即可稳步避坑。`,
          detail
        )
      );
    } else {
      // 压轴多选与综合辨析
      out.push(
        buildGradedMultiChoice(
          node,
          i,
          tier,
          `${node.title} · 压轴多维综合检验（第 ${i + 1} 题）`,
          `（压轴多选强化）攻克「${node.title}」高难度综合题时，以下做法与学科逻辑全部成立的有（ ）。`,
          [
            `紧扣主干法则：${node.coreFormulaOrRule}`,
            `严守易错细节：${detail}`,
            `重点突破子考点「${subConcept}」的多角度迁移`,
            '可以脱离教材课标与材料原文，仅凭主观臆断下结论',
          ],
          [0, 1, 2],
          `A、B、C 完整对应本专题核心规律、关键易错点及高阶考点「${subConcept}」，D 项违背客观学科逻辑。`,
          `压轴多选未能同时兼顾前提约束与细节检验（${detail}）。`
        )
      );
    }
  }

  return out;
}

export function generateGradedReinforcementQuestions(): Question[] {
  const result: Question[] = [];
  for (const node of KNOWLEDGE_NODES) {
    result.push(...generateNodeGradedQuestions(node));
  }
  return result;
}
