import {
  DailyProgress,
  MistakeRecord,
  Question,
} from '../types/curriculum';
import { EXTRA_STEM_QUESTIONS } from './k12ExtraQuestionsStem';
import { EXTRA_HUMANITIES_QUESTIONS } from './k12ExtraQuestionsHumanities';
import { generateProceduralStemQuestions } from './k12ProceduralStem';
import { generateProceduralHumanitiesQuestions } from './k12ProceduralHumanities';
import { generateShanghaiEditionQuestions } from './k12ShanghaiBank';
import { generateGradedReinforcementQuestions } from './k12GradedReinforcementBank';

const ALL_QUESTIONS: Question[] = [
  // ================= 小学题目 =================
  {
    id: 'q_pri_math_1',
    type: 'choice',
    stage: 'primary',
    gradeLabel: '六年级',
    subject: 'math',
    knowledgeNodeId: 'pri_math_ratio',
    title: '按比例分配溶液浓度问题',
    stem: '实验室将盐和水按 1 : 9 的质量比配制成 200 克盐水。如果再向这杯盐水中加入 20 克水（盐不析出），此时盐占盐水的几分之几？',
    options: ['1/10', '1/11', '2/19', '1/9'],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '原盐水中盐占 1/(1+9) = 1/10，即盐的质量为 200 × 1/10 = 20 克。加入 20 克水后，盐水总质量变为 200 + 20 = 220 克，盐仍是 20 克，因此盐占盐水的 20/220 = 1/11。',
    errorDiagnostics: {
      0: {
        problemType: '动态变量漏算',
        errorPoint:
          '直接沿用了未加水前的 1/(1+9) = 1/10，忽略了加入 20 克水后分母（盐水总量）同步增至 220 克。',
        rootCauseNodeId: 'pri_math_ratio',
        rootCauseReason: '混淆了“部分与部分之比”及变化后的“部分与整体之比”。',
      },
      2: {
        problemType: '分母计算错误',
        errorPoint: '错误地把新水量或旧比例直接相加减，导致总量计算失准。',
        rootCauseNodeId: 'pri_math_ratio',
        rootCauseReason:
          '求分数比时未先明确不变量（盐 = 20g）和变化量（总溶液 = 220g）。',
      },
      3: {
        problemType: '比与分数概念混淆',
        errorPoint:
          '将“盐与水的比 1:9”误当作“盐占盐水的 1/9”，分母漏加了溶质本身的 1 份。',
        rootCauseNodeId: 'pri_math_ratio',
        rootCauseReason:
          '对部分与整体（盐水 = 盐 + 水）的关系理解不扎实，这也会直接影响中学化学质量分数计算。',
      },
    },
    defaultDiagnostic: {
      problemType: '比与分数关系计算失误',
      errorPoint: '未先求出盐的不变量 20g 与变化后盐水总量 220g。',
      rootCauseNodeId: 'pri_math_ratio',
      rootCauseReason: '比例缩放与溶液总量守恒关系有待巩固。',
    },
    extensionQuestionIds: ['q_jun_chem_1', 'q_sen_chem_1'],
  },
  {
    id: 'q_pri_math_2',
    type: 'fill_blank',
    stage: 'primary',
    gradeLabel: '五年级',
    subject: 'math',
    knowledgeNodeId: 'pri_math_geom',
    title: '等积变形求组合图形面积（填空）',
    stem: '一个平行四边形的底是 12 厘米，高是 5 厘米。如果在它里面画一个最大的三角形，这个三角形的面积是多少平方厘米？',
    correctAnswers: ['30', '30平方厘米'],
    blankPlaceholder: '请输入数字，例如 30',
    blankUnit: '平方厘米',
    difficulty: '基础',
    analysis:
      '平行四边形内面积最大的三角形与平行四边形等底等高，面积为其一半：12 × 5 ÷ 2 = 30 平方厘米。',
    blankErrorRules: [
      {
        matchValues: ['60', '60平方厘米'],
        diagnostic: {
          problemType: '公式系数遗漏',
          errorPoint:
            '直接输入了平行四边形面积 12 × 5 = 60，忘记三角形面积公式中必须除以 2。',
          rootCauseNodeId: 'pri_math_geom',
          rootCauseReason:
            '未理解“两个完全相同的三角形拼成一个平行四边形”的面积推导本源。',
        },
      },
      {
        matchValues: ['34', '17'],
        diagnostic: {
          problemType: '周长与面积公式混淆',
          errorPoint: '误用边长相加求周长或半周长代替底乘高求面积。',
          rootCauseNodeId: 'pri_math_geom',
          rootCauseReason: '平面图形的周长（长度和）与面积（二维度量）概念边界不清。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '三角形面积公式应用偏差',
      errorPoint:
        '正确答案应为 12 × 5 ÷ 2 = 30 平方厘米，检查是否遗漏除以 2 或算术出错。',
      rootCauseNodeId: 'pri_math_geom',
      rootCauseReason: '等底等高平行四边形与三角形的 2 倍面积关系掌握不牢。',
    },
    extensionQuestionIds: ['q_jun_math_2'],
  },
  {
    id: 'q_pri_sci_1',
    type: 'judge',
    stage: 'primary',
    gradeLabel: '六年级',
    subject: 'science',
    knowledgeNodeId: 'pri_sci_force',
    title: '简单机械“既省力又省距离”判断',
    stem: '判断题：在生活中我们可以通过巧妙设计杠杆或滑轮组的支点位置，制造出“既省力又省距离”的理想省功机械。',
    correctJudge: false,
    difficulty: '基础',
    analysis:
      '该说法错误。根据功的原理与能量守恒，任何机械都不省功。省力杠杆（动力臂 > 阻力臂）必然费距离；费力杠杆（如镊子、钓鱼竿）虽然费力，但能省距离。',
    errorDiagnostics: {
      1: {
        problemType: '违背能量守恒常识',
        errorPoint: '误判为“正确”，认为机械结构可以同时省力和省距离。',
        rootCauseNodeId: 'pri_sci_force',
        rootCauseReason:
          '缺乏“力与距离相互制约（W = F × s 守恒）”的科学底层直觉，初中学习机械效率时容易再次受阻。',
      },
    },
    defaultDiagnostic: {
      problemType: '机械省力与省距离关系误判',
      errorPoint: '简单机械要么省力费距离，要么费力省距离，不存在既省力又省距离的机械。',
      rootCauseNodeId: 'pri_sci_force',
      rootCauseReason: '杠杆力臂关系与能量守恒概念尚未建立。',
    },
    extensionQuestionIds: ['q_jun_phy_1'],
  },
  {
    id: 'q_pri_chi_1',
    type: 'choice',
    stage: 'primary',
    gradeLabel: '五年级',
    subject: 'chinese',
    knowledgeNodeId: 'pri_chi_imagery',
    title: '古诗意象与情感基调辨析',
    stem: '王维《山居秋暝》中“明月松间照，清泉石上流”两句，最核心的表达效果是什么？',
    options: [
      '以动衬静，勾勒出秋夜山林的清幽宁静',
      '运用夸张修辞，表现山洪暴发的震撼气势',
      '借明月与流泉抒发作者仕途失意后的激烈愤懑',
      '直抒胸臆，直接表明作者急切想要离开山林回家',
    ],
    correctIndex: 0,
    difficulty: '基础',
    analysis:
      '明月、青松为静景，清泉石上流动为动景，动静结合（以动衬静），凸显了雨后初晴山林的清幽与诗人恬淡闲适之心。',
    errorDiagnostics: {
      1: {
        problemType: '修辞与意境误读',
        errorPoint: '将恬静的“清泉石上流”曲解为“山洪暴发”和夸张修辞。',
        rootCauseNodeId: 'pri_chi_imagery',
        rootCauseReason: '未结合“清泉”“秋暝”等冷色调、静态词素体悟整体意境。',
      },
      2: {
        problemType: '情感基调误判',
        errorPoint: '看到“明月”便机械套用“思乡/愤懑”，脱离了全诗归隐闲适的语境。',
        rootCauseNodeId: 'pri_chi_imagery',
        rootCauseReason: '孤立理解单一意象，忽视意象群的组合语境。',
      },
      3: {
        problemType: '表现手法混淆',
        errorPoint: '此句纯写景，属于借景抒情/寓情于景，并非直抒胸臆。',
        rootCauseNodeId: 'pri_chi_imagery',
        rootCauseReason: '未能区分“直抒胸臆”与“借景抒情”两种基本抒情方式。',
      },
    },
    defaultDiagnostic: {
      problemType: '古诗意象群理解偏差',
      errorPoint: '诗句通过清泉流水之“动”反衬山林秋夜之“静”。',
      rootCauseNodeId: 'pri_chi_imagery',
      rootCauseReason: '动静结合与借景抒情手法体悟不足。',
    },
    extensionQuestionIds: ['q_jun_chi_1', 'q_sen_chi_1'],
  },
  {
    id: 'q_pri_eng_1',
    type: 'fill_blank',
    stage: 'primary',
    gradeLabel: '六年级',
    subject: 'english',
    knowledgeNodeId: 'pri_eng_tense',
    title: '一般过去时动词变形填空',
    stem: '用括号内动词的正确形式填空：My father ______ (go) to Beijing for a meeting last Tuesday, and he will come back tomorrow.',
    correctAnswers: ['went'],
    blankPlaceholder: '输入动词的正确形式，如 went',
    difficulty: '基础',
    analysis:
      '前半句的时间状语是 last Tuesday（上周二），表示过去发生的动作，动词 go 必须使用不规则过去式 went。',
    blankErrorRules: [
      {
        matchValues: ['goes'],
        diagnostic: {
          problemType: '受三单惯性误导',
          errorPoint:
            '填了一般现在时三单 goes，看到 My father 就机械加 es，忽略了句末时间状语 last Tuesday。',
          rootCauseNodeId: 'pri_eng_tense',
          rootCauseReason:
            '英语动词填空缺乏“先锁定时间状语定大时态，再考虑主谓一致”的流程意识。',
        },
      },
      {
        matchValues: ['go', 'goed'],
        diagnostic: {
          problemType: '不规则动词过去式漏记',
          errorPoint: '使用了原形 go 或错误规则变形 goed，未掌握 go → went 的不规则变化。',
          rootCauseNodeId: 'pri_eng_tense',
          rootCauseReason: '小学高频不规则动词过去式表识记不牢固。',
        },
      },
      {
        matchValues: ['will go', 'is going'],
        diagnostic: {
          problemType: '并列分句时态干扰',
          errorPoint:
            '受后半句 tomorrow 干扰使用了将来时，忽略了前句自己的过去时间标志 last Tuesday。',
          rootCauseNodeId: 'pri_eng_tense',
          rootCauseReason: '未切分清两个独立并列分句各自的时间坐标系。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '动词时态判定与变形失误',
      errorPoint: '时间状语 last Tuesday 明确指示一般过去时，go 的过去式为 went。',
      rootCauseNodeId: 'pri_eng_tense',
      rootCauseReason: '基本时态时间标志词与不规则变化未准确对应。',
    },
    extensionQuestionIds: ['q_jun_eng_1', 'q_sen_eng_1'],
  },

  // ================= 初中题目 =================
  {
    id: 'q_jun_math_1',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'math',
    knowledgeNodeId: 'jun_math_func',
    title: '二次函数区间最值求解',
    stem: '已知二次函数 y = x² - 4x + 5，当自变量 x 的取值范围为 0 ≤ x ≤ 3 时，y 的最小值和最大值分别是多少？',
    options: ['最小值 5，最大值 2', '最小值 1，最大值 5', '最小值 1，最大值 2', '最小值 2，最大值 5'],
    correctIndex: 1,
    difficulty: '进阶',
    analysis:
      '配方得 y = (x - 2)² + 1，对称轴为 x = 2。因为 x = 2 在区间 [0, 3] 内，所以当 x = 2 时取最小值 1；比较端点距离对称轴远近，|0 - 2| = 2 > |3 - 2| = 1，故在 x = 0 处取最大值 y = 5。',
    errorDiagnostics: {
      0: {
        problemType: '最值对应关系颠倒',
        errorPoint: '将端点函数值直接作为最值，或颠倒了大小顺序。',
        rootCauseNodeId: 'jun_math_func',
        rootCauseReason: '未画出开口向上的抛物线草图辅助判断单调区间。',
      },
      2: {
        problemType: '闭区间端点漏判',
        errorPoint: '只代入了右端点 x = 3（得 y = 2）与顶点 x = 2（得 y = 1），漏掉比较左端点 x = 0（y = 5）。',
        rootCauseNodeId: 'jun_math_func',
        rootCauseReason: '未掌握“对称轴在区间内时，离对称轴越远函数值越大（开口向上）”的数形结合规律。',
      },
      3: {
        problemType: '忽视对称轴在区间内',
        errorPoint:
          '直接把区间两端点 x = 3 和 x = 0 的值当成最小值和最大值，漏掉了顶点 x = 2 处的最小值 1。',
        rootCauseNodeId: 'jun_math_func',
        rootCauseReason: '机械套用一次函数单调性思路，忽略了二次函数在对称轴两侧单调性改变。',
      },
    },
    defaultDiagnostic: {
      problemType: '二次函数数形结合分析不足',
      errorPoint: '需先配方找对称轴 x = 2，再比较顶点与左右端点距离对称轴远近。',
      rootCauseNodeId: 'jun_math_func',
      rootCauseReason: '二次函数顶点式与闭区间最值规律掌握不熟练。',
    },
    extensionQuestionIds: ['q_sen_math_1'],
  },
  {
    id: 'q_jun_math_2',
    type: 'fill_blank',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'math',
    knowledgeNodeId: 'jun_math_trig',
    title: '直角三角形锐角三角函数计算（填空）',
    stem: '在 Rt△ABC 中，∠C = 90°，斜边 AB = 10，sinA = 3/5，则直角边 AC 的长度是多少？',
    correctAnswers: ['8'],
    blankPlaceholder: '输入 AC 的长度数值',
    difficulty: '基础',
    analysis:
      'sinA = 对边 / 斜边 = BC / AB = 3/5，已知 AB = 10，故 BC = 6。再由勾股定理 AC = √(AB² - BC²) = √(100 - 36) = 8。',
    blankErrorRules: [
      {
        matchValues: ['6'],
        diagnostic: {
          problemType: '邻边与对边混淆',
          errorPoint: '求出了 ∠A 的对边 BC = 6，误以为这就是题目要求的邻边 AC。',
          rootCauseNodeId: 'jun_math_trig',
          rootCauseReason:
            '未在草稿纸上标注直角顶点 C 及边角对应关系（sin 对边，cos 邻边），这正是高中物理正交分解频繁算反的原因！',
        },
      },
      {
        matchValues: ['4'],
        diagnostic: {
          problemType: '三角形三边关系失误',
          errorPoint: '直接用 10 - 6 = 4，把斜边与直角边当成线性相减而非勾股定理。',
          rootCauseNodeId: 'jun_math_tri',
          rootCauseReason: '直角三角形边长关系未通过勾股定理求解。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '三角函数边角对应或勾股计算失误',
      errorPoint: '先由 sinA = BC/AB = 3/5 得 BC = 6，再由勾股定理得 AC = 8。',
      rootCauseNodeId: 'jun_math_trig',
      rootCauseReason: '锐角三角函数定义与勾股定理联立运用不够熟练。',
    },
    extensionQuestionIds: ['q_sen_math_2', 'q_sen_phy_1'],
  },
  {
    id: 'q_jun_math_3',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'math',
    knowledgeNodeId: 'jun_math_circle',
    title: '垂径定理求弦长与弦心距',
    stem: '已知 ⊙O 的半径为 5 cm，弦 AB 的长度为 8 cm，则圆心 O 到弦 AB 的距离（弦心距）是多少？',
    options: ['2 cm', '3 cm', '4 cm', '6 cm'],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '过圆心 O 作 OC⊥AB 于点 C，由垂径定理得 AC = ½AB = 4 cm。在 Rt△OAC 中，OA = 5 cm，由勾股定理得 OC = √(5² - 4²) = 3 cm。',
    errorDiagnostics: {
      2: {
        problemType: '弦半长当成弦心距',
        errorPoint: '算出了半弦长 AC = 4 cm 后直接当作弦心距，忘记再做一步勾股定理。',
        rootCauseNodeId: 'jun_math_circle',
        rootCauseReason: '垂径定理“半径² = 弦心距² + 半弦长²”直角三角形模型未画图对照。',
      },
    },
    defaultDiagnostic: {
      problemType: '垂径定理直角三角形建模失误',
      errorPoint: '弦半长为 4 cm，半径 5 cm，由勾股数 3-4-5 得弦心距为 3 cm。',
      rootCauseNodeId: 'jun_math_tri',
      rootCauseReason: '勾股定理与垂径定理平分弦性质联动不熟。',
    },
    extensionQuestionIds: ['q_jun_math_2'],
  },
  {
    id: 'q_jun_phy_1',
    type: 'judge',
    stage: 'junior',
    gradeLabel: '八年级',
    subject: 'physics',
    knowledgeNodeId: 'jun_phy_mech',
    title: '匀速直线运动受力与二力平衡判断',
    stem: '判断题：质量为 2 kg 的木块在水平桌面上向右做匀速直线运动，由于速度不变且没有加速度，说明木块在水平方向上“完全不受任何外力作用”。',
    correctJudge: false,
    difficulty: '基础',
    analysis:
      '该说法错误。木块在粗糙水平面上做匀速直线运动时，水平方向同时受到向右的拉力和向左的滑动摩擦力，二者大小相等、方向相反、合力为 0（二力平衡），并非“不受力”。',
    errorDiagnostics: {
      1: {
        problemType: '“不受力”与“受平衡力”混淆',
        errorPoint:
          '误判为“正确”，把“合力为 0”等同于“完全不受力”，忽视了实际桌面存在滑动摩擦力。',
        rootCauseNodeId: 'jun_phy_mech',
        rootCauseReason: '受前概念干扰，未能区分理想光滑无外力状态与实际运动中的平衡力状态。',
      },
    },
    defaultDiagnostic: {
      problemType: '二力平衡条件理解偏差',
      errorPoint: '物体处于匀速直线运动状态时，既可能不受力（理想），也可能受平衡力（合力为 0）。',
      rootCauseNodeId: 'jun_phy_mech',
      rootCauseReason: '牛顿第一定律与二力平衡条件衔接不清。',
    },
    extensionQuestionIds: ['q_sen_phy_1'],
  },
  {
    id: 'q_jun_phy_2',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'physics',
    knowledgeNodeId: 'jun_phy_elec',
    title: '欧姆定律物理意义概念辨析',
    stem: '关于公式 R = U / I，下列关于导体电阻的说法中科学严谨的是哪一项？',
    options: [
      '导体的电阻与它两端的电压成正比',
      '导体的电阻与通过它的电流成反比',
      '导体电阻由材料、长度、横截面积和温度决定，可用 U/I 来测量大小',
      '当导体两端电压降为 0 时，导体的电阻也随之变为 0',
    ],
    correctIndex: 2,
    difficulty: '基础',
    analysis:
      '电阻是导体本身的固有属性，只与材料、长度、横截面积和温度有关，与电压 U 和电流 I 无关；U = 0 时电流 I = 0，但电阻 R 依然存在且不变。',
    errorDiagnostics: {
      0: {
        problemType: '数学比值式误读为因果正比',
        errorPoint: '误以为公式 R = U/I 中 R 随 U 增大而增大，忽略了电阻是导体自身属性。',
        rootCauseNodeId: 'jun_phy_elec',
        rootCauseReason: '混淆了“决定式”与“比值定义式/测量式”的物理含义。',
      },
      3: {
        problemType: '零电压状态电阻误判',
        errorPoint: '未接入电路时电阻依然存在（只是电流为0），不会因为断电变成超导体。',
        rootCauseNodeId: 'jun_phy_elec',
        rootCauseReason: '导体固有属性概念理解不透彻。',
      },
    },
    defaultDiagnostic: {
      problemType: '电阻固有属性与欧姆定律理解偏差',
      errorPoint: '电阻只由材料、长度、横截面积与温度决定，U/I 仅是计算测量方法。',
      rootCauseNodeId: 'jun_phy_elec',
      rootCauseReason: '物理比值定义式实质未把握。',
    },
    extensionQuestionIds: ['q_sen_phy_1', 'q_sen_phy_3'],
  },
  {
    id: 'q_jun_chem_1',
    type: 'fill_blank',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'chemistry',
    knowledgeNodeId: 'jun_chem_eq',
    title: '化学方程式质量守恒限量计算（填空）',
    stem: '在反应 2H₂ + O₂ =点燃= 2H₂O 中，现有 4 克氢气与 40 克氧气在密闭容器中充分反应，最终能生成多少克水？',
    correctAnswers: ['36', '36克', '36g'],
    blankPlaceholder: '输入生成水的质量数字，如 36',
    blankUnit: '克',
    difficulty: '进阶',
    analysis:
      '氢气与氧气反应的质量比为 (2×2) : 32 = 4 : 32 = 1 : 8。4 克氢气完全反应只需 32 克氧气，因此氧气过量（剩余 8 克），生成水的质量为 4 + 32 = 36 克。',
    blankErrorRules: [
      {
        matchValues: ['44', '44克', '44g'],
        diagnostic: {
          problemType: '忽略反应物过量判断',
          errorPoint:
            '直接把 4 + 40 = 44 克当作生成物总质量，忘记检验反应物是否恰好按化学计量比完全反应！',
          rootCauseNodeId: 'jun_chem_eq',
          rootCauseReason:
            '质量守恒指的是“参加反应的各物质质量总和”，过量未反应的氧气不计入生成物质量！',
        },
      },
      {
        matchValues: ['32', '32克'],
        diagnostic: {
          problemType: '漏算参与反应的氢气质量',
          errorPoint: '只算出了消耗的氧气质量 32 克，却忘记加上参与反应的 4 克氢气。',
          rootCauseNodeId: 'pri_math_ratio',
          rootCauseReason: '比例分配中混淆了单一反应物质量与生成物总质量。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '化学方程式计量比计算失误',
      errorPoint: '反应质量比为 1 : 8 : 9，4g H₂ 消耗 32g O₂，生成 36g H₂O（O₂ 剩余 8g）。',
      rootCauseNodeId: 'jun_chem_eq',
      rootCauseReason: '化学方程式下方相对质量比列式与过量判断不熟练。',
    },
    extensionQuestionIds: ['q_sen_chem_1'],
  },
  {
    id: 'q_jun_bio_1',
    type: 'multi_choice',
    stage: 'junior',
    gradeLabel: '七年级',
    subject: 'biology',
    knowledgeNodeId: 'jun_bio_photo',
    title: '植物大棚增产调控措施辨析（多选）',
    stem: '【多选题】大棚种植黄瓜时，农技人员常通过调控环境条件提高有机物净积累量。下列措施中科学有效的有哪些？',
    options: [
      '白天适当增加光照强度并补充二氧化碳（CO₂）',
      '夜间适当降低棚内温度，减弱植物呼吸消耗',
      '全天 24 小时密封大棚且保持 38℃ 高温不通风',
      '合理密植，使叶片充分受光避免互相遮挡',
    ],
    correctIndices: [0, 1, 3],
    difficulty: '进阶',
    analysis:
      '提高净光合积累 = 增强光合（白天增光、补 CO₂、合理密植）+ 减弱呼吸消耗（夜间适当降温）。全天密封高温会耗尽 CO₂ 并使呼吸消耗暴增，导致减产。',
    errorDiagnostics: {
      2: {
        problemType: '代谢调控原理反用',
        errorPoint:
          '误选了“24小时密封且保持38℃高温”，高温会大幅增强夜间呼吸作用消耗有机物，密封也会导致白天 CO₂ 原料不足。',
        rootCauseNodeId: 'jun_bio_photo',
        rootCauseReason: '未抓住“净积累 = 光合合成 - 呼吸消耗”的动态平衡模型。',
      },
      0: {
        problemType: '光合作用原料条件遗漏',
        errorPoint: '漏选了“白天增光与补 CO₂”，CO₂ 是暗反应合成有机物的直接碳源。',
        rootCauseNodeId: 'jun_bio_photo',
        rootCauseReason: '光合作用反应式 CO₂ + H₂O → 有机物 + O₂ 的条件要素掌握不全。',
      },
      1: {
        problemType: '呼吸消耗调控遗漏',
        errorPoint: '漏选了“夜间降温”，夜间无光不进行光合作用，降温可降低呼吸酶活性减少消耗。',
        rootCauseNodeId: 'jun_bio_photo',
        rootCauseReason: '昼夜生理代谢差异理解不够透彻。',
      },
      3: {
        problemType: '群体光能利用率概念遗漏',
        errorPoint: '漏选了“合理密植”，合理密植能最大化有效受光面积而不互相遮阴。',
        rootCauseNodeId: 'jun_bio_photo',
        rootCauseReason: '未能将细胞光合原理迁移到农田生态应用。',
      },
    },
    defaultDiagnostic: {
      problemType: '光合与呼吸协同增产原理漏选或误选',
      errorPoint: '正确措施为 A、B、D：白天促光合（光、CO₂、密植），夜间抑呼吸（适当降温）。',
      rootCauseNodeId: 'jun_bio_photo',
      rootCauseReason: '植物物质能量净积累模型尚未完整构建。',
    },
    extensionQuestionIds: ['q_sen_bio_1'],
  },
  {
    id: 'q_jun_chi_1',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '八年级',
    subject: 'chinese',
    knowledgeNodeId: 'jun_chi_classical',
    title: '文言实词古今异义辨析',
    stem: '下列加点词在文言语境中的解释，属于“古今异义”现象的是哪一项？',
    options: [
      '“学而时习之”中的“习”（温习）',
      '“率妻子邑人来此绝境”中的“妻子”（妻子和儿女）',
      '“策之不以其道”中的“道”（正确的方法）',
      '“山不在高，有仙则名”中的“名”（出名）',
    ],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '在古代汉语中，“妻子”是双音节并列词组，指“妻子和儿女”；而在现代汉语中专指男子的配偶，属于典型的词义缩小（古今异义）。“名”属于名词活用为动词。',
    errorDiagnostics: {
      0: {
        problemType: '古今词义演变判断偏差',
        errorPoint: '“习”古义有温习之意，在现代汉语如“复习/温习”中仍保留，并非典型古今异义陷阱。',
        rootCauseNodeId: 'jun_chi_classical',
        rootCauseReason: '未识别双音节词（如“妻子”“交通”“无论”）在古文里往往拆分为两个单音节词。',
      },
      2: {
        problemType: '一词多义与古今异义混淆',
        errorPoint: '“道”在此处为“方法、规律”（如“门道”“生财之道”），属于一词多义范畴。',
        rootCauseNodeId: 'jun_chi_classical',
        rootCauseReason: '文言词汇语法分类边界不清。',
      },
      3: {
        problemType: '词类活用与古今异义混淆',
        errorPoint: '“名”在句中受副词“则”修饰，是名词活用作动词（出名、闻名），而非古今异义。',
        rootCauseNodeId: 'jun_chi_classical',
        rootCauseReason: '对词类活用（语法临时变化）与古今异义（历史词义演变）区分不足。',
      },
    },
    defaultDiagnostic: {
      problemType: '文言词汇语法现象分辨不清',
      errorPoint: '古文中“妻子”为“妻子与儿女”双词并列，现代专指配偶，属典型古今异义。',
      rootCauseNodeId: 'jun_chi_classical',
      rootCauseReason: '古今双音词词义演变规律掌握不牢。',
    },
    extensionQuestionIds: ['q_jun_his_1', 'q_sen_chi_1'],
  },
  {
    id: 'q_jun_eng_1',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '九年级',
    subject: 'english',
    knowledgeNodeId: 'jun_eng_clause',
    title: '定语从句关系词选择',
    stem: 'The museum ______ we visited last weekend holds over 3,000 ancient bronze artifacts.',
    options: ['where', 'who', 'which', 'what'],
    correctIndex: 2,
    difficulty: '进阶',
    analysis:
      '先行词是 The museum（物），定语从句 we visited 缺宾语（visit 是及物动词，visit the museum），因此必须选关系代词 which 或 that，不能选关系副词 where。',
    errorDiagnostics: {
      0: {
        problemType: '定语从句成分分析缺失',
        errorPoint:
          '看到先行词 museum 是地点，便机械秒选 where，没有分析从句中 visited 缺少直接宾语！',
        rootCauseNodeId: 'jun_eng_clause',
        rootCauseReason:
          '做定语从句题必须先“把先行词代入从句”检验是否缺主语或宾语，再决定用关系代词还是关系副词。',
      },
      1: {
        problemType: '先行词指人指物误判',
        errorPoint: 'who 只能指代人，不能修饰物（museum）。',
        rootCauseNodeId: 'jun_eng_clause',
        rootCauseReason: '忽略先行词的语义属性。',
      },
      3: {
        problemType: '名词性从句与定语从句混淆',
        errorPoint:
          'what 不能引导定语从句，它通常用于引导主语/宾语/表语从句（相当于 the thing that）。',
        rootCauseNodeId: 'jun_eng_clause',
        rootCauseReason: '未区分定语从句（有先行词）与名词性从句（无先行词）。',
      },
    },
    defaultDiagnostic: {
      problemType: '定语从句关系代词与关系副词辨析失误',
      errorPoint: '从句谓语 visited 缺宾语且先行词为物，故应选 which。',
      rootCauseNodeId: 'jun_eng_clause',
      rootCauseReason: '从句成分还原检验法未落实。',
    },
    extensionQuestionIds: ['q_sen_eng_1'],
  },
  {
    id: 'q_jun_his_1',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '七年级',
    subject: 'history',
    knowledgeNodeId: 'jun_his_dynasty',
    title: '中国古代地方行政制度演变',
    stem: '秦始皇统一六国后，在地方全面推行郡县制以取代西周以来的分封制。郡县制最重要的历史作用是？',
    options: [
      '扩大了地方诸侯王的世袭领地权力',
      '实现了中央对地方的垂直管理，奠定了中央集权体制的基础',
      '确立了科举取士的选官制度',
      '导致六国旧贵族迅速复辟割据',
    ],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '郡县长官由皇帝直接任免且不得世袭，打破了血缘分封带来的割据隐患，标志着官僚政治取代贵族政治，强化了中央集权。',
    errorDiagnostics: {
      0: {
        problemType: '制度特征张冠李戴',
        errorPoint: '扩大世袭领地权力是分封制的特征，郡县制恰恰是废除世袭、改由中央任免。',
        rootCauseNodeId: 'jun_his_dynasty',
        rootCauseReason: '未抓住“血缘世袭 vs 中央任免流官”这一本质区别。',
      },
      2: {
        problemType: '朝代时间轴错位',
        errorPoint: '科举制创立于隋朝（隋炀帝设进士科），晚于秦朝八百余年。',
        rootCauseNodeId: 'jun_his_dynasty',
        rootCauseReason: '历史时空观念与重大制度的朝代坐标混淆。',
      },
      3: {
        problemType: '因果判断颠倒',
        errorPoint: '郡县制本身削弱了旧贵族势力，秦末动乱源自暴政而非郡县制自身割据。',
        rootCauseNodeId: 'jun_his_dynasty',
        rootCauseReason: '历史事件直接原因与制度本身功能混为一谈。',
      },
    },
    defaultDiagnostic: {
      problemType: '古代政治制度核心作用误判',
      errorPoint: '郡县制通过官僚任免制替代血缘分封制，实现中央集权垂直管理。',
      rootCauseNodeId: 'jun_his_dynasty',
      rootCauseReason: '中国古代政治制度时空主线记忆模糊。',
    },
    extensionQuestionIds: ['q_sen_his_1'],
  },
  {
    id: 'q_jun_geo_1',
    type: 'fill_blank',
    stage: 'junior',
    gradeLabel: '七年级',
    subject: 'geography',
    knowledgeNodeId: 'jun_geo_coord',
    title: '经度差与地方时换算（填空）',
    stem: '北京（约 40°N，116°E）正处于正午 12:00 时，位于东经 131°E 附近的地区地方时大约是多少？（按 HH:MM 格式填写，如 13:00）',
    correctAnswers: ['13:00', '13：00', '13点', '13'],
    blankPlaceholder: '输入时间，例如 13:00',
    difficulty: '基础',
    analysis:
      '经度每隔 15° 地方时相差 1 小时，且“东早西晚”（东边时间数值更大）。131°E - 116°E = 15°，位于北京以东，故时间为 12:00 + 1h = 13:00。',
    blankErrorRules: [
      {
        matchValues: ['11:00', '11：00', '11点', '11'],
        diagnostic: {
          problemType: '东加西减方向颠倒',
          errorPoint: '算出了相差 1 小时，但错误地用 12:00 - 1h = 11:00，把“东边时刻数值大”记反了。',
          rootCauseNodeId: 'jun_geo_coord',
          rootCauseReason: '地球自西向东自转导致东边先见日出，“东加西减”规则未结合自转模型理解。',
        },
      },
      {
        matchValues: ['12:15', '12：15'],
        diagnostic: {
          problemType: '经度与分钟换算混淆',
          errorPoint: '直接把 15° 当成了 15 分钟。实际上每 1° 相差 4 分钟，15° 相差 60 分钟（1小时）。',
          rootCauseNodeId: 'pri_math_ratio',
          rootCauseReason: '360° 对应 24 小时的比例换算不熟练。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '经度差与时差换算失误',
      errorPoint: '131°E 比 116°E 偏东 15°，即早 1 小时，地方时应为 13:00。',
      rootCauseNodeId: 'jun_geo_coord',
      rootCauseReason: '经度差 15°/h 与“东加西减”规则运用不熟。',
    },
    extensionQuestionIds: ['q_sen_geo_1'],
  },
  {
    id: 'q_jun_pol_1',
    type: 'choice',
    stage: 'junior',
    gradeLabel: '八年级',
    subject: 'politics',
    knowledgeNodeId: 'jun_pol_law',
    title: '宪法地位与根本大法属性',
    stem: '我国每年开展“国家宪法日”主题教育活动，强调任何组织和个人都不得有超越宪法和法律的特权。这是因为宪法？',
    options: [
      '规定了社会生活中的所有具体惩罚细节',
      '具有最高的法律效力，是其他法律的立法基础和立法依据',
      '是由全国人民代表大会常务委员会独自制定修改的',
      '只对国家机关工作人员具有约束力',
    ],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '宪法是国家的根本法，规定国家生活中最根本、最重要的问题，具有最高法律效力，是其他普通法律的立法基础（母法）。',
    errorDiagnostics: {
      0: {
        problemType: '宪法与普通法律职责混淆',
        errorPoint: '具体惩罚细节（如刑期、治安处罚金额）由刑法、民法典等普通法律规定，宪法规定根本原则。',
        rootCauseNodeId: 'jun_pol_law',
        rootCauseReason: '未区分“根本性/原则性规定”与“具体化规定”。',
      },
      2: {
        problemType: '国家机构职权混淆',
        errorPoint: '宪法的制定和修改权属于全国人民代表大会（需全体代表 2/3 以上多数通过），而非全国人大常委会。',
        rootCauseNodeId: 'jun_pol_law',
        rootCauseReason: '对全国人大与全国人大常委会的职权划分记忆模糊。',
      },
      3: {
        problemType: '法治主体范围误判',
        errorPoint: '宪法是一切组织和个人的根本活动准则，不仅约束国家机关。',
        rootCauseNodeId: 'pri_pol_rule',
        rootCauseReason: '公民权利义务平等与法律面前人人平等观念有待加强。',
      },
    },
    defaultDiagnostic: {
      problemType: '宪法根本法特征理解偏差',
      errorPoint: '宪法规定国家根本问题，具有最高法律效力，是其他法律的立法基础。',
      rootCauseNodeId: 'jun_pol_law',
      rootCauseReason: '宪法与普通法律的关系定位不清。',
    },
    extensionQuestionIds: ['q_sen_pol_1'],
  },

  // ================= 高中题目 =================
  {
    id: 'q_sen_phy_1',
    type: 'choice',
    stage: 'senior',
    gradeLabel: '高一',
    subject: 'physics',
    knowledgeNodeId: 'sen_phy_force',
    title: '斜面上物块受力的正交分解与摩擦临界',
    stem: '质量为 m 的物块置于倾角为 θ 的固定斜面上，恰好能沿斜面匀速下滑。若此时对物块施加一个平行于斜面向上的推力 F，使物块沿斜面向上做匀速直线运动，推力 F 的大小应为？',
    options: [
      'mg sinθ',
      '2mg sinθ',
      'mg cosθ',
      'mg sinθ + μmg sinθ',
    ],
    correctIndex: 1,
    difficulty: '进阶',
    analysis:
      '第一步：物块恰好匀速下滑时，沿斜面方向合力为 0，即重力分力与滑动摩擦力平衡：mg sinθ = f = μmg cosθ；第二步：改用推力 F 使其向上匀速运动时，滑动摩擦力方向改为沿斜面向下，大小仍为 f = μmg cosθ = mg sinθ。故沿斜面平衡方程为 F = mg sinθ + f = 2mg sinθ。',
    errorDiagnostics: {
      0: {
        problemType: '摩擦力方向突变漏判',
        errorPoint:
          '只计算了重力沿斜面的下滑分力 mg sinθ，忘记了物块向上运动时滑动摩擦力也改为沿斜面向下阻碍运动！',
        rootCauseNodeId: 'jun_phy_mech',
        rootCauseReason:
          '根源在初中“二力平衡与摩擦力方向总与相对运动方向相反”未彻底内化，运动方向反转时摩擦力同步反向。',
      },
      2: {
        problemType: '三角函数正交分解投影写反',
        errorPoint: '把重力沿斜面的分力错写成了垂直斜面方向的支持力分量 mg cosθ。',
        rootCauseNodeId: 'jun_math_trig',
        rootCauseReason: '直角三角形边角投影（sin 对边 / cos 邻边）基本功不牢，导致受力分解角度关系弄反！',
      },
      3: {
        problemType: '法向支持力与三角函数混用',
        errorPoint: '误将支持力 N 写作 mg sinθ 从而算出 f = μmg sinθ。',
        rootCauseNodeId: 'jun_math_trig',
        rootCauseReason: '正交坐标系 y 轴垂直斜面方向的投影关系（N = mg cosθ）未画出几何角度证明。',
      },
    },
    defaultDiagnostic: {
      problemType: '斜面正交分解与摩擦力反向分析失误',
      errorPoint: '上滑时需同时克服重力分力 mg sinθ 和向下的滑动摩擦力 μmg cosθ(= mg sinθ)，故 F = 2mg sinθ。',
      rootCauseNodeId: 'sen_phy_force',
      rootCauseReason: '牛顿运动定律正交分解与滑动摩擦力动态方向判定不熟练。',
    },
    extensionQuestionIds: ['q_sen_phy_2', 'q_jun_math_2', 'q_sen_math_2'],
  },
  {
    id: 'q_sen_phy_2',
    type: 'multi_choice',
    stage: 'senior',
    gradeLabel: '高一',
    subject: 'physics',
    knowledgeNodeId: 'sen_phy_force',
    title: '斜面加速与超失重受力分析（多选）',
    stem: '【多选题】静止在光滑斜面上的物体突然解除约束沿斜面向下加速滑行（斜面体始终静止在粗糙水平地面上）。在此过程中，下列说法正确的有？',
    options: [
      '物体沿斜面向下的加速度大小为 g sinθ',
      '物体对斜面的压力大小为 mg cosθ',
      '水平地面对斜面体的摩擦力方向水平向右',
      '水平地面对斜面体的摩擦力方向水平向左',
    ],
    correctIndices: [0, 1, 3],
    difficulty: '压轴',
    analysis:
      '隔离滑块：正交分解得沿斜面向下加速度 a = g sinθ，支持力 N = mg cosθ（A、B 正确）。对滑块-斜面整体用牛顿第二定律水平方向分量：滑块有水平向左的加速度分量 ax = a cosθ，故整体水平合力必向左，只能由地面对斜面体的静摩擦力提供，因此摩擦力水平向左（D 正确，C 错）。',
    errorDiagnostics: {
      2: {
        problemType: '系统牛顿第二定律水平分量判反',
        errorPoint: '错选 C（摩擦力向右）。滑块加速下滑时对斜面的压力向右下方推斜面体，故地面对斜面体静摩擦力必须向左抵消。',
        rootCauseNodeId: 'sen_phy_force',
        rootCauseReason: '对斜面体受力隔离分析时，作用力与反作用力方向投影搞反。',
      },
      0: {
        problemType: '斜面加速度投影漏选',
        errorPoint: '漏选了光滑斜面加速度 a = g sinθ。',
        rootCauseNodeId: 'jun_math_trig',
        rootCauseReason: '重力沿斜面分力三角函数投影不够果断。',
      },
      1: {
        problemType: '法向压力大小判断遗漏',
        errorPoint: '漏选了压力 N = mg cosθ，垂直斜面方向滑块无加速度，合力为 0。',
        rootCauseNodeId: 'jun_phy_mech',
        rootCauseReason: '未在垂直斜面方向列平衡方程。',
      },
      3: {
        problemType: '整体法与隔离法摩擦方向漏判',
        errorPoint: '漏选 D：滑块对斜面体的压力 N\' 方向垂直斜面向右下方，斜面体有向右滑动趋势，故静摩擦力向左。',
        rootCauseNodeId: 'sen_phy_force',
        rootCauseReason: '静摩擦力方向与“相对运动趋势相反”判别不到位。',
      },
    },
    defaultDiagnostic: {
      problemType: '整体法与正交分解综合失误',
      errorPoint: '滑块加速度 g sinθ、压力 mg cosθ；压力推斜面体使其受向左静摩擦力（选 A、B、D）。',
      rootCauseNodeId: 'sen_phy_force',
      rootCauseReason: '系统牛顿定律与多体受力分析链路尚需加强。',
    },
    extensionQuestionIds: ['q_sen_phy_1', 'q_sen_math_2'],
  },
  {
    id: 'q_sen_phy_3',
    type: 'choice',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'physics',
    knowledgeNodeId: 'sen_phy_momentum',
    title: '一维完全非弹性碰撞与能量损失',
    stem: '光滑水平面上，质量为 2 kg 的物块 A 以 6 m/s 的速度向右运动，与静止的质量为 4 kg 的物块 B 发生碰撞并粘在一起共同运动。碰撞后共同速度以及碰撞过程中系统损失的机械能分别为？',
    options: ['2 m/s，损失 24 J', '3 m/s，损失 18 J', '2 m/s，损失 12 J', '4 m/s，损失 24 J'],
    correctIndex: 0,
    difficulty: '进阶',
    analysis:
      '动量守恒：m₁v₁ = (m₁+m₂)v共 ⇒ 2×6 = (2+4)v共 ⇒ v共 = 2 m/s。碰前总动能 Ek1 = ½×2×6² = 36 J；碰后总动能 Ek2 = ½×6×2² = 12 J；损失机械能 ΔE = 36 - 12 = 24 J。',
    errorDiagnostics: {
      2: {
        problemType: '把碰后剩余动能误作损失动能',
        errorPoint: '算出碰后总动能 12 J 后直接选成了“损失 12 J”，忘记用碰前 36 J 减去碰后 12 J！',
        rootCauseNodeId: 'sen_phy_momentum',
        rootCauseReason: '完全非弹性碰撞能量关系（损失最大 ΔE = Ek初 - Ek末）审题读数粗心。',
      },
    },
    defaultDiagnostic: {
      problemType: '动量守恒或动能计算失误',
      errorPoint: '共同速度 v共 = 12 / 6 = 2 m/s，机械能损失 36 - 12 = 24 J。',
      rootCauseNodeId: 'sen_phy_momentum',
      rootCauseReason: '碰撞双方程（动量守恒 + 能量差）列式不熟练。',
    },
    extensionQuestionIds: ['q_sen_phy_1'],
  },
  {
    id: 'q_sen_math_1',
    type: 'choice',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'math',
    knowledgeNodeId: 'sen_math_deriv',
    title: '利用导数求函数极值与单调区间',
    stem: '已知函数 f(x) = x³ - 3x + 1，则 f(x) 在区间 [-2, 2] 上的极大值与极小值分别是多少？',
    options: [
      '极大值 3，极小值 -1',
      '极大值 1，极小值 -1',
      '极大值 3，极小值 -3',
      '极大值 2，极小值 -2',
    ],
    correctIndex: 0,
    difficulty: '进阶',
    analysis:
      "求导得 f'(x) = 3x² - 3 = 3(x + 1)(x - 1)。令 f'(x) = 0 得 x = -1 或 x = 1。在 (-2, -1) 上 f'(x) > 0（增），(-1, 1) 上 f'(x) < 0（减），(1, 2) 上 f'(x) > 0（增）。因此 x = -1 为极大值点，f(-1) = -1 + 3 + 1 = 3；x = 1 为极小值点，f(1) = 1 - 3 + 1 = -1。",
    errorDiagnostics: {
      1: {
        problemType: '极大值点代值计算失误',
        errorPoint: '算对了导数零点 x = ±1，但代入原函数 f(-1) 时误将 (-1)³ - 3(-1) + 1 算成 1。',
        rootCauseNodeId: 'jun_math_func',
        rootCauseReason: '负数奇次幂与负负得正符号运算失误，缺乏代入验算习惯。',
      },
      2: {
        problemType: '极值与端点最值概念混淆',
        errorPoint: '混淆了“区间最值”与“函数极值”。',
        rootCauseNodeId: 'sen_math_deriv',
        rootCauseReason: '极值是局部导数变号点处的函数值，区间端点一般不称极值。',
      },
      3: {
        problemType: '导数求导公式或零点解错',
        errorPoint: '未正确对 x³ - 3x 求导，导致驻点位置偏移。',
        rootCauseNodeId: 'sen_math_deriv',
        rootCauseReason: '基本初等函数求导公式 (xⁿ)\' = nxⁿ⁻¹ 未熟记。',
      },
    },
    defaultDiagnostic: {
      problemType: '导数极值求解偏差',
      errorPoint: '驻点为 x = -1（极大值 3）和 x = 1（极小值 -1）。',
      rootCauseNodeId: 'sen_math_deriv',
      rootCauseReason: '导数零点两侧单调性变号检验不到位。',
    },
    extensionQuestionIds: ['q_jun_math_1'],
  },
  {
    id: 'q_sen_math_2',
    type: 'fill_blank',
    stage: 'senior',
    gradeLabel: '高一',
    subject: 'math',
    knowledgeNodeId: 'sen_math_trig',
    title: '余弦定理求解三角形最大内角（填空）',
    stem: '在 △ABC 中，三边长分别为 a = 3，b = 5，c = 7，则三角形的最大内角 C 的度数是多少？（只填写数字，如 120）',
    correctAnswers: ['120', '120°', '120度'],
    blankPlaceholder: '输入角度数字，例如 120',
    blankUnit: '°',
    difficulty: '基础',
    analysis:
      '大边对大角，c = 7 最大故角 C 最大。由余弦定理 cosC = (a² + b² - c²) / (2ab) = (9 + 25 - 49) / (2×3×5) = -15 / 30 = -1/2。因为 C ∈ (0°, 180°)，所以 C = 120°。',
    blankErrorRules: [
      {
        matchValues: ['60', '60°', '60度'],
        diagnostic: {
          problemType: '余弦值正负号判断失误',
          errorPoint: '算出 |cosC| = 1/2 就直接填了锐角 60°，忽略了分子 9 + 25 - 49 = -15 为负数！',
          rootCauseNodeId: 'sen_math_trig',
          rootCauseReason: '未能将锐角三角函数（初中所学恒正）正确过渡到钝角余弦值可以为负。',
        },
      },
      {
        matchValues: ['150', '150°', '150度'],
        diagnostic: {
          problemType: '特殊角余弦值记忆互混',
          errorPoint: '把 cos120° = -1/2 与 cos150° = -√3/2 混淆了。',
          rootCauseNodeId: 'jun_math_trig',
          rootCauseReason: '特殊角 30°/45°/60° 的 sin 与 cos 数值未牢固对应。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '余弦定理运算或钝角符号判断有误',
      errorPoint: 'cosC = (9 + 25 - 49)/(2×3×5) = -1/2，故最大内角 C = 120°。',
      rootCauseNodeId: 'sen_math_trig',
      rootCauseReason: '余弦定理公式结构或第二象限角转换不熟。',
    },
    extensionQuestionIds: ['q_sen_phy_1', 'q_sen_geo_1'],
  },
  {
    id: 'q_sen_math_3',
    type: 'fill_blank',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'math',
    knowledgeNodeId: 'sen_math_prob',
    title: '独立重复事件“至少一人解出”概率（填空）',
    stem: '甲、乙两名学生独立解同一道数学题，甲解出的概率为 0.6，乙解出的概率为 0.5，则这道题至少被一人解出的概率是多少？（填写小数，如 0.80）',
    correctAnswers: ['0.8', '0.80', '4/5', '80%'],
    blankPlaceholder: '输入小数概率，例如 0.8',
    difficulty: '基础',
    analysis:
      '“至少一人解出”的对立事件是“两人都没解出”。甲没解出概率为 1 - 0.6 = 0.4，乙没解出概率为 1 - 0.5 = 0.5。两人都没解出概率为 0.4 × 0.5 = 0.20，故至少一人解出概率为 1 - 0.20 = 0.80。',
    blankErrorRules: [
      {
        matchValues: ['0.3', '0.30', '3/10'],
        diagnostic: {
          problemType: '“都解出”与“至少一人”混淆',
          errorPoint: '0.6 × 0.5 = 0.30 计算的是“甲乙同时解出”的交事件概率，而非“至少一人解出”。',
          rootCauseNodeId: 'sen_math_prob',
          rootCauseReason: '未能准确把握随机事件“交（且）”与“并（至少一个）”的集合语义。',
        },
      },
      {
        matchValues: ['1.1', '1.10'],
        diagnostic: {
          problemType: '概率值越界（>1）',
          errorPoint: '直接把 0.6 + 0.5 = 1.10 相加，忽视了概率必须满足 0 ≤ P ≤ 1，且两事件非互斥！',
          rootCauseNodeId: 'sen_math_prob',
          rootCauseReason: '混淆了互斥事件加法公式与一般并事件容斥公式 P(A∪B)=P(A)+P(B)-P(AB)。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '对立事件与容斥原理应用失误',
      errorPoint: '利用对立事件：1 - (1 - 0.6)×(1 - 0.5) = 1 - 0.2 = 0.8。',
      rootCauseNodeId: 'sen_math_prob',
      rootCauseReason: '“正难则反”对立事件转化思维有待巩固。',
    },
    extensionQuestionIds: ['q_sen_bio_1'],
  },
  {
    id: 'q_sen_chem_1',
    type: 'fill_blank',
    stage: 'senior',
    gradeLabel: '高一',
    subject: 'chemistry',
    knowledgeNodeId: 'sen_chem_mol',
    title: '物质的量浓度定量换算（填空）',
    stem: '在标准状况下，将 22.4 L 的 HCl 气体完全溶于水，配制成 500 mL 盐酸溶液。该盐酸的物质的量浓度是多少 mol/L？（气体摩尔体积 Vm = 22.4 L/mol，填小数如 2.0）',
    correctAnswers: ['2', '2.0', '2mol/l', '2.0mol/l'],
    blankPlaceholder: '输入数字，例如 2.0',
    blankUnit: 'mol/L',
    difficulty: '基础',
    analysis:
      '标况下 22.4 L HCl 气体的物质的量 n = V / Vm = 22.4 / 22.4 = 1 mol。溶液体积 V = 500 mL = 0.5 L。因此物质的量浓度 c = n / V = 1 mol / 0.5 L = 2.0 mol/L。',
    blankErrorRules: [
      {
        matchValues: ['1', '1.0', '1mol/l'],
        diagnostic: {
          problemType: '溶液体积默认当成 1 L',
          errorPoint: '算出了 n = 1 mol 后直接当作浓度 1.0 mol/L，忽略了题目中溶液体积是 500 mL（0.5 L）！',
          rootCauseNodeId: 'sen_chem_mol',
          rootCauseReason: '审题漏掉单位换算（500 mL → 0.5 L），与浓度定义 c = n/V 脱离。',
        },
      },
      {
        matchValues: ['0.5', '.5'],
        diagnostic: {
          problemType: '乘除关系颠倒',
          errorPoint: '错用了 n × V = 1 × 0.5 = 0.5，混淆了“每升溶液含溶质摩尔数”的除法定义。',
          rootCauseNodeId: 'pri_math_ratio',
          rootCauseReason: '小学单位率比值除法概念迁移不稳。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '物质的量及体积单位换算失误',
      errorPoint: 'n = 22.4/22.4 = 1 mol，V = 0.5 L，故 c = n/V = 2.0 mol/L。',
      rootCauseNodeId: 'sen_chem_mol',
      rootCauseReason: '气体摩尔体积与溶液浓度公式联立运算不熟练。',
    },
    extensionQuestionIds: ['q_pri_math_1', 'q_jun_chem_1'],
  },
  {
    id: 'q_sen_chem_2',
    type: 'judge',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'chemistry',
    knowledgeNodeId: 'sen_chem_rate',
    title: '化学平衡催化剂作用判断',
    stem: '判断题：在可逆反应 N₂ + 3H₂ ⇌ 2NH₃ 合成氨工业中，使用高效铁触媒催化剂既能大幅提高反应速率，又能显著提高氮气（N₂）的平衡转化率。',
    correctJudge: false,
    difficulty: '基础',
    analysis:
      '该说法错误。催化剂能同等程度地降低正逆反应活化能、同等倍数加快正逆反应速率，因此只能缩短到达平衡的时间，绝不改变化学平衡状态与反应物平衡转化率。',
    errorDiagnostics: {
      1: {
        problemType: '催化剂与平衡移动混为一谈',
        errorPoint: '误以为反应速率加快了，反应物平衡转化率也会随之升高。',
        rootCauseNodeId: 'sen_chem_rate',
        rootCauseReason: '未能区分“反应动力学（速率快慢）”与“反应热力学（平衡限度/转化率）”两套独立指标。',
      },
    },
    defaultDiagnostic: {
      problemType: '催化剂对化学平衡影响判断失误',
      errorPoint: '催化剂不改变化学平衡移动方向，也不提高平衡转化率。',
      rootCauseNodeId: 'sen_chem_rate',
      rootCauseReason: '勒夏特列原理与速率平衡本质差异掌握不牢。',
    },
    extensionQuestionIds: ['q_sen_chem_1'],
  },
  {
    id: 'q_sen_bio_1',
    type: 'choice',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'biology',
    knowledgeNodeId: 'sen_bio_genetics',
    title: '自由组合定律与跨学科概率乘法',
    stem: '已知人类白化病为常染色体隐性遗传病（a），多指为常染色体显性遗传病（B），两对基因独立遗传。表现型正常但携带白化病基因的母亲（Aa bb）与多指且携带白化病基因的父亲（Aa Bb）婚配，生出一个“既患白化病又患多指”孩子的概率是？',
    options: ['1/4', '1/8', '1/16', '3/8'],
    correctIndex: 1,
    difficulty: '进阶',
    analysis:
      '利用数学“分步乘法与独立事件拆解法”：先单独看白化病：Aa × Aa → 患白化病(aa)的概率 = 1/4；再单独看多指：bb × Bb → 患多指(Bb)的概率 = 1/2。两病均独立遗传，故两病同患概率 = 1/4 × 1/2 = 1/8。',
    errorDiagnostics: {
      0: {
        problemType: '漏乘第二对性状概率',
        errorPoint: '只算出白化病概率 1/4，忘记父亲的 Bb 与母亲 bb 杂交生出多指孩子只有 1/2 的可能性。',
        rootCauseNodeId: 'sen_math_prob',
        rootCauseReason: '数学分步乘法原理未能迁移应用到多对性状独立遗传问题中。',
      },
      2: {
        problemType: '机械套用双杂合子自交比例',
        errorPoint: '误以为只要两对基因就套用 AaBb × AaBb 的 1/16，没有看清题干中母亲基因型是 Aabb 而非 AaBb！',
        rootCauseNodeId: 'sen_bio_genetics',
        rootCauseReason: '审题提取亲本基因型错误，机械背诵模板未做拆解推导。',
      },
      3: {
        problemType: '显隐性性状概率算反',
        errorPoint: '把正常不患白化病(3/4)算进了“患白化病”概率（3/4 × 1/2 = 3/8）。',
        rootCauseNodeId: 'sen_bio_genetics',
        rootCauseReason: '显性病与隐性病的目标基因型（aa vs B_）对应关系搞反。',
      },
    },
    defaultDiagnostic: {
      problemType: '遗传概率拆分计算偏差',
      errorPoint: 'aa 概率 1/4，Bb 概率 1/2，二者相乘得 1/8。',
      rootCauseNodeId: 'sen_math_prob',
      rootCauseReason: '数学独立事件乘法与基因型拆解法结合不牢。',
    },
    extensionQuestionIds: ['q_sen_math_3', 'q_jun_bio_1'],
  },
  {
    id: 'q_sen_geo_1',
    type: 'fill_blank',
    stage: 'senior',
    gradeLabel: '高一',
    subject: 'geography',
    knowledgeNodeId: 'sen_geo_earth',
    title: '正午太阳高度角定量计算（填空）',
    stem: '某地位于 40°N，在夏至日（太阳直射 23.5°N）这一天，该地正午太阳高度角 H 是多少度？（填写数值，如 73.5）',
    correctAnswers: ['73.5', '73.5°', '73.5度'],
    blankPlaceholder: '输入角度值，例如 73.5',
    blankUnit: '°',
    difficulty: '基础',
    analysis:
      '公式 H = 90° - |当地纬度 - 直射点纬度|（同半球纬度相减）。当地 40°N 与直射点 23.5°N 同在北半球，故纬度差为 40° - 23.5° = 16.5°，因此 H = 90° - 16.5° = 73.5°。',
    blankErrorRules: [
      {
        matchValues: ['26.5', '26.5°'],
        diagnostic: {
          problemType: '同减异加规则用反',
          errorPoint: '误将同在北半球的两个纬度相加（40° + 23.5° = 63.5°），再用 90° 减得到 26.5°。',
          rootCauseNodeId: 'sen_geo_earth',
          rootCauseReason: '未画出太阳直射光线与地心夹角示意图，硬背公式导致“同减异加”颠倒。',
        },
      },
      {
        matchValues: ['50', '50°'],
        diagnostic: {
          problemType: '直射点纬度误用春秋分',
          errorPoint: '误以为夏至日直射赤道 0°，得出 90° - 40° = 50°。',
          rootCauseNodeId: 'jun_geo_coord',
          rootCauseReason: '二分二至日太阳直射点回归纬度记忆混淆。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '太阳高度角纬度差计算失误',
      errorPoint: '同在北半球取纬度差 40° - 23.5° = 16.5°，H = 90° - 16.5° = 73.5°。',
      rootCauseNodeId: 'sen_geo_earth',
      rootCauseReason: '黄赤交角空间投影模型不熟练。',
    },
    extensionQuestionIds: ['q_jun_geo_1', 'q_sen_math_2'],
  },
  {
    id: 'q_sen_chi_1',
    type: 'judge',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'chinese',
    knowledgeNodeId: 'sen_chi_logic',
    title: '论述类文本逻辑条件偷换判断',
    stem: '判断题：若原文说“宋代活字印刷术的推广，助推了书院教育和科举文化的普及”，那么选项将其转述为“只要推广活字印刷术，一个朝代的教育与文化就必然普及”是完全忠实于原文逻辑的。',
    correctJudge: false,
    difficulty: '进阶',
    analysis:
      '该说法错误。原文“助推了”表示活字印刷术只是文化普及的多重重要条件之一（还依赖重文政策、经济与造纸术）；选项将其改为“只要……就必然……”，犯了“把必要/助推条件偷换为唯一充分条件（绝对化）”的典型高考论述文逻辑谬误。',
    errorDiagnostics: {
      1: {
        problemType: '必要条件与充分条件混同',
        errorPoint:
          '误判为“正确”，被“印刷术”和“普及”等原词复现迷惑，忽略了关联词从“助推”被偷换成了绝对化的“只要…就必然…”。',
        rootCauseNodeId: 'sen_chi_logic',
        rootCauseReason: '现代文阅读缺乏对命题人“程度词与逻辑关联词篡改”的敏感度。',
      },
    },
    defaultDiagnostic: {
      problemType: '文本逻辑推理严密性判别失误',
      errorPoint: '“助推”非唯一充分条件，“只要…就必然…”属于逻辑绝对化陷阱。',
      rootCauseNodeId: 'sen_chi_logic',
      rootCauseReason: '论述文因果充分/必要条件辨识能力不足。',
    },
    extensionQuestionIds: ['q_sen_his_1', 'q_sen_pol_1'],
  },
  {
    id: 'q_sen_his_1',
    type: 'choice',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'history',
    knowledgeNodeId: 'sen_his_evidence',
    title: '史料实证原则与文献互证',
    stem: '研究商朝历史时，将《史记·殷本纪》中的商王世系记载，与河南安阳殷墟出土的甲骨卜辞进行逐一对照印证，使商朝成为信史。这体现了哪一核心史学研究方法？',
    options: [
      '以孤立的晚期传说替代考古实物',
      '王国维提出的“二重证据法”（地下实物史料与地上文献史料互证）',
      '历史演绎推理取代实证考察',
      '仅仅依赖一手文人笔记推断朝代兴衰',
    ],
    correctIndex: 1,
    difficulty: '基础',
    analysis:
      '甲骨卜辞属于地下出土的一手实物史料，《史记》属于传世文献史料，二者相互印证正是近代史学大师王国维倡导的“二重证据法”，是高考历史“史料实证”核心素养的高频考点。',
    errorDiagnostics: {
      0: {
        problemType: '史料价值排序颠倒',
        errorPoint: '研究上古史时，一手出土文物（甲骨文）往往比晚期传说更可靠，不可用传说取代实物。',
        rootCauseNodeId: 'sen_his_evidence',
        rootCauseReason: '对一手实物史料与二手文献史料的信度层级缺乏认识。',
      },
      2: {
        problemType: '方法论定性错误',
        errorPoint: '材料强调的是文献与实物对照印证，恰好是实证考察而非脱离史料的空想演绎。',
        rootCauseNodeId: 'sen_his_evidence',
        rootCauseReason: '未能提取材料中的“对照印证”动作关键词。',
      },
      3: {
        problemType: '以偏概全',
        errorPoint: '材料同时用到了传世史书与出土甲骨文两种不同载体，并非单一文人笔记。',
        rootCauseNodeId: 'jun_chi_classical',
        rootCauseReason: '阅读理解信息提取遗漏“甲骨卜辞”这一核心要素。',
      },
    },
    defaultDiagnostic: {
      problemType: '史料实证研究方法判别偏差',
      errorPoint: '传世文献与出土甲骨文互相印证即“二重证据法”。',
      rootCauseNodeId: 'sen_his_evidence',
      rootCauseReason: '地下实物与地上文献互证素养掌握不牢。',
    },
    extensionQuestionIds: ['q_jun_his_1', 'q_sen_chi_1'],
  },
  {
    id: 'q_sen_eng_1',
    type: 'fill_blank',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'english',
    knowledgeNodeId: 'sen_eng_syntax',
    title: '非谓语动词作状语语法填空',
    stem: '用括号内动词的适当形式填空：______ (see) from the top of the mountain, the whole city looks like a glowing circuit board at night.',
    correctAnswers: ['seen'],
    blankPlaceholder: '输入非谓语动词形式（注意大小写均可）',
    difficulty: '进阶',
    analysis:
      '非谓语动词作状语时，其逻辑主语必须与主句主语一致。主句主语是 the whole city（整个城市），城市是被“从山顶看（be seen）”，存在被动关系，因此必须填过去分词 Seen。',
    blankErrorRules: [
      {
        matchValues: ['seeing'],
        diagnostic: {
          problemType: '逻辑主语错位（悬垂分词误区）',
          errorPoint:
            '填了主动形式 Seeing，从“人站在山顶看城市”的中文习惯出发，忽略了英文主句主语是 the whole city！',
          rootCauseNodeId: 'sen_eng_syntax',
          rootCauseReason: '非谓语解题黄金法则：先找主句主语，判断它与非谓语动词是主动还是被动关系。',
        },
      },
      {
        matchValues: ['tosee', 'to see'],
        diagnostic: {
          problemType: '目的状语与条件状语混用',
          errorPoint: 'To see 表目的或将来，且隐含主动逻辑主语，与 the whole city 不搭配。',
          rootCauseNodeId: 'jun_eng_clause',
          rootCauseReason: '句子主干与状语成分切分不清晰。',
        },
      },
    ],
    defaultDiagnostic: {
      problemType: '非谓语动词语态与逻辑主语判定失误',
      errorPoint: '主句主语 the whole city 与 see 为被动关系，应填过去分词 Seen。',
      rootCauseNodeId: 'sen_eng_syntax',
      rootCauseReason: '非谓语主动(V-ing)与被动(V-ed)逻辑主语核对习惯未养成。',
    },
    extensionQuestionIds: ['q_jun_eng_1', 'q_pri_eng_1'],
  },
  {
    id: 'q_sen_pol_1',
    type: 'multi_choice',
    stage: 'senior',
    gradeLabel: '高二',
    subject: 'politics',
    knowledgeNodeId: 'sen_pol_dialectic',
    title: '唯物辩证法矛盾观材料分析（多选）',
    stem: '【多选题】在推进人工智能教育应用时，既要肯定它提升个性化学习效率的主流优势，也要警惕过度依赖带来的思考惰性问题，同时针对不同学段采取差异化引导策略。这体现的唯物辩证法原理包括？',
    options: [
      '分清矛盾的主要方面和次要方面，坚持两点论与重点论的统一',
      '具体问题具体分析（矛盾具有特殊性）',
      '坚持静止的形而上学观点看待技术发展',
      '任何事物都包含既对立又统一的两个方面',
    ],
    correctIndices: [0, 1, 3],
    difficulty: '进阶',
    analysis:
      '肯定主流优势同时警惕隐患，体现了矛盾主次方面及对立统一的两点论（A、D）；针对不同学段采取差异化策略，体现了矛盾特殊性与具体问题具体分析（B）。C 项“静止观点”属于形而上学错误表述。',
    errorDiagnostics: {
      2: {
        problemType: '辩证法与形而上学原理混淆',
        errorPoint: '误选 C 项“静止的形而上学观点”，马克思主义哲学强调运动和发展的辩证法，反对孤立静止片面地看问题。',
        rootCauseNodeId: 'sen_pol_dialectic',
        rootCauseReason: '辩证法基本立场与形而上学错项辨识敏感度不足。',
      },
      0: {
        problemType: '主次方面原理遗漏',
        errorPoint: '漏选了“主流优势与隐患”对应的矛盾主要方面和次要方面原理。',
        rootCauseNodeId: 'sen_pol_dialectic',
        rootCauseReason: '未能将“主流/支流”“利大于弊”关键词映射到矛盾主次方面。',
      },
      1: {
        problemType: '矛盾特殊性遗漏',
        errorPoint: '漏选了“针对不同学段采取差异化策略”对应的具体问题具体分析原理。',
        rootCauseNodeId: 'sen_pol_dialectic',
        rootCauseReason: '审题时遗漏了材料后半句中的差异化关键词。',
      },
      3: {
        problemType: '矛盾对立统一基本属性遗漏',
        errorPoint: '漏选 D：有利有弊本身即矛盾双方既对立又统一的体现。',
        rootCauseNodeId: 'sen_pol_dialectic',
        rootCauseReason: '矛盾基本属性（同一性与斗争性）提取不全。',
      },
    },
    defaultDiagnostic: {
      problemType: '哲学原理与材料关键词对应不全',
      errorPoint: '材料完整对应 A（主次方面）、B（具体问题具体分析）、D（对立统一两点论）。',
      rootCauseNodeId: 'sen_pol_dialectic',
      rootCauseReason: '高中哲学材料分析“关键词→原理”映射框架尚需巩固。',
    },
    extensionQuestionIds: ['q_jun_pol_1', 'q_sen_chi_1'],
  },
  ...EXTRA_STEM_QUESTIONS,
  ...EXTRA_HUMANITIES_QUESTIONS,
  ...generateProceduralStemQuestions(),
  ...generateProceduralHumanitiesQuestions(),
  ...generateShanghaiEditionQuestions(),
  ...generateGradedReinforcementQuestions(),
];

// 已下线人教版体系，只保留上教版（沪教五四制）题目
export const QUESTIONS: Question[] = ALL_QUESTIONS.filter(
  (q) => q.edition !== 'renjiao'
);

export const QUESTION_MAP = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q])
) as Record<string, Question>;

export const INITIAL_MISTAKES: MistakeRecord[] = [
  {
    id: 'm_seed_1',
    questionId: 'q_sen_phy_1',
    selectedOptionIndex: 0,
    userAnswerDisplay: 'A. mg sinθ',
    timestamp: '2026-11-25 19:40',
    errorType: '摩擦力方向突变漏判',
    problemPoint: '运动方向反转后，未同步更新滑动摩擦力的方向判定',
    errorPoint:
      '误选 mg sinθ，只算了重力下滑分力，漏算了向上推物块时摩擦力改为沿斜面向下阻碍运动。',
    linkedFoundationNodeId: 'jun_phy_mech',
    rootCauseReason:
      '初中“二力平衡与摩擦力方向总与相对运动方向相反”未结合动态过程转化彻底内化。',
    personalNote: '下次做斜面往返运动题，必须分“上滑”“下滑”重新画一遍受力箭头图！',
    retryCount: 1,
    consecutiveCorrect: 0,
    status: 'unmastered',
  },
  {
    id: 'm_seed_2',
    questionId: 'q_sen_math_2',
    userAnswerDisplay: '60 °',
    timestamp: '2026-11-24 20:15',
    errorType: '余弦值正负号判断失误',
    problemPoint: '从初中锐角三角函数迁移到高中任意角时，忽略了钝角余弦为负',
    errorPoint:
      '算出 |cosC| = 1/2 后直接填了 60°，忽略了分子 9 + 25 - 49 = -15 为负数，实际应为 120°。',
    linkedFoundationNodeId: 'sen_math_trig',
    rootCauseReason: '受初中直角三角形锐角恒正惯性影响，未建立单位圆象限符号意识。',
    personalNote: '三边求最大角先看 a²+b² 与 c² 大小关系，若小于 c² 必为钝角。',
    retryCount: 2,
    consecutiveCorrect: 1,
    status: 'reviewing',
  },
  {
    id: 'm_seed_3',
    questionId: 'q_sen_bio_1',
    selectedOptionIndex: 2,
    userAnswerDisplay: 'C. 1/16',
    timestamp: '2026-11-23 18:20',
    errorType: '机械套用双杂合子自交比例',
    problemPoint: '审题提取亲本基因型偏差，未用数学独立乘法拆分两对性状',
    errorPoint: '未看清母亲基因型是 Aabb 而非 AaBb，直接背了 1/16 的错解。',
    linkedFoundationNodeId: 'sen_math_prob',
    rootCauseReason: '未将数学“分步乘法与独立事件拆解法”迁移应用到自由组合遗传题中。',
    personalNote: '先拆成两条单基因线：Aa×Aa 和 bb×Bb，分别算再相乘。',
    retryCount: 1,
    consecutiveCorrect: 0,
    status: 'unmastered',
  },
  {
    id: 'm_seed_4',
    questionId: 'q_sen_chem_1',
    userAnswerDisplay: '1.0 mol/L',
    timestamp: '2026-11-22 21:05',
    errorType: '溶液体积默认当成 1 L',
    problemPoint: '审题漏掉单位换算（500 mL → 0.5 L）及浓度定义 c = n/V',
    errorPoint: '算出溶质物质的量 n = 1 mol 后直接填成浓度 1.0 mol/L，忘记除以体积 0.5 L。',
    linkedFoundationNodeId: 'pri_math_ratio',
    rootCauseReason: '小学比例除法量纲意识未迁移到溶液配比计算中。',
    personalNote: '物质的量浓度必须先统一体积单位为升(L)再除。',
    retryCount: 1,
    consecutiveCorrect: 0,
    status: 'unmastered',
  },
  {
    id: 'm_seed_5',
    questionId: 'q_jun_eng_1',
    selectedOptionIndex: 0,
    userAnswerDisplay: 'A. where',
    timestamp: '2026-11-20 17:30',
    errorType: '定语从句成分分析缺失',
    problemPoint: '看到地点名词便机械选 where，未检验从句是否缺宾语',
    errorPoint: 'visit 为及物动词，后缺宾语，应选关系代词 which 而非关系副词 where。',
    linkedFoundationNodeId: 'jun_eng_clause',
    rootCauseReason: '做定语从句缺乏“代入还原检验缺主宾还是缺状语”的步骤。',
    personalNote: '先行词放回从句：visit the museum 完整结构不缺介词，所以用 which。',
    retryCount: 3,
    consecutiveCorrect: 2,
    status: 'mastered',
  },
];

export const INITIAL_DAILY_PROGRESS: DailyProgress[] = [
  { date: '11-14', practicedCount: 6, correctCount: 4, mistakesCleared: 0 },
  { date: '11-15', practicedCount: 8, correctCount: 5, mistakesCleared: 1 },
  { date: '11-16', practicedCount: 7, correctCount: 5, mistakesCleared: 1 },
  { date: '11-17', practicedCount: 10, correctCount: 7, mistakesCleared: 2 },
  { date: '11-18', practicedCount: 5, correctCount: 4, mistakesCleared: 1 },
  { date: '11-19', practicedCount: 12, correctCount: 9, mistakesCleared: 2 },
  { date: '11-20', practicedCount: 9, correctCount: 7, mistakesCleared: 2 },
  { date: '11-21', practicedCount: 11, correctCount: 9, mistakesCleared: 1 },
  { date: '11-22', practicedCount: 8, correctCount: 6, mistakesCleared: 1 },
  { date: '11-23', practicedCount: 14, correctCount: 11, mistakesCleared: 3 },
  { date: '11-24', practicedCount: 10, correctCount: 8, mistakesCleared: 2 },
  { date: '11-25', practicedCount: 12, correctCount: 10, mistakesCleared: 2 },
  { date: '11-26', practicedCount: 15, correctCount: 13, mistakesCleared: 3 },
  { date: '11-27', practicedCount: 9, correctCount: 8, mistakesCleared: 2 },
];
