import { Question, StageId, SubjectId } from '../types/curriculum';
import { NODE_MAP } from './k12Nodes';

function makeQuestion(
  id: string,
  nodeId: string,
  partial: Omit<
    Question,
    'id' | 'stage' | 'gradeLabel' | 'subject' | 'knowledgeNodeId' | 'extensionQuestionIds'
  > & {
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

function buildMultiChoice(
  id: string,
  nodeId: string,
  title: string,
  stem: string,
  options: string[],
  correctIndices: number[],
  difficulty: '基础' | '进阶' | '压轴',
  analysis: string,
  problemType: string,
  errorPoint: string,
  rootCauseReason: string,
  rootCauseNodeId?: string
): Question {
  return makeQuestion(id, nodeId, {
    type: 'multi_choice',
    title,
    stem,
    options,
    correctIndices,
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

function uniq4Options(
  correct: string,
  d1: string,
  d2: string,
  d3: string,
  slot: number
): { options: string[]; correctIndex: number } {
  const seen = new Set<string>([correct]);
  const distractors: string[] = [];
  for (const cand of [d1, d2, d3, `${correct}（变式）`, '以上表述均不准确', '无法直接确定']) {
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

interface ConceptRuleSeed {
  title: string;
  stem: string;
  correct: string;
  d1: string;
  d2: string;
  d3: string;
  analysis: string;
  problemType: string;
  errorPoint: string;
  reason: string;
  difficulty: '基础' | '进阶' | '压轴';
  judgeTrue?: string;
  judgeFalse?: string;
  blankStem?: string;
  blankAnswers?: string[];
  blankPlaceholder?: string;
  rootCauseNodeId?: string;
}

export function generateProceduralHumanitiesQuestions(): Question[] {
  const out: Question[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `gen_hum_${prefix}_${seq++}`;

  const emitConceptBank = (
    nodeId: string,
    prefix: string,
    totalCount: number,
    seeds: ConceptRuleSeed[],
    contexts: string[]
  ) => {
    for (let i = 0; i < totalCount; i++) {
      const s = seeds[i % seeds.length];
      const round = Math.floor(i / seeds.length);
      const ctx = contexts[(i + round) % contexts.length];
      const mod = i % 5;

      if (mod === 3 && s.judgeTrue && s.judgeFalse) {
        const isTrue = round % 2 === 0;
        out.push(
          buildJudge(
            nextId(prefix),
            nodeId,
            `${s.title}判断（#${round + 1}）`,
            `${ctx}判断题：${isTrue ? s.judgeTrue : s.judgeFalse}`,
            isTrue,
            s.difficulty,
            s.analysis,
            s.problemType,
            s.errorPoint,
            s.reason
          )
        );
      } else if (mod === 4 && s.blankStem && s.blankAnswers) {
        out.push(
          buildBlank(
            nextId(prefix),
            nodeId,
            `${s.title}填空（#${round + 1}）`,
            `${ctx}${s.blankStem}`,
            s.blankAnswers,
            s.blankPlaceholder ?? '请输入准确答案',
            s.difficulty,
            s.analysis,
            s.problemType,
            s.errorPoint,
            s.reason,
            undefined,
            s.rootCauseNodeId
          )
        );
      } else {
        const { options, correctIndex } = uniq4Options(s.correct, s.d1, s.d2, s.d3, i + round);
        out.push(
          buildChoice(
            nextId(prefix),
            nodeId,
            `${s.title}（#${round + 1}）`,
            `${ctx}${s.stem}`,
            options,
            correctIndex,
            s.difficulty,
            s.analysis,
            s.problemType,
            s.errorPoint,
            s.reason,
            s.rootCauseNodeId
          )
        );
      }
    }
  };

  // ======================== 语文 6 节点 (973 题) ========================
  // 1. pri_chi_word (163 题)
  emitConceptBank(
    'pri_chi_word',
    'chi_word',
    163,
    [
      {
        title: '介词淹没主语病句诊断',
        stem: '“通过这次跨学科实践活动，使同学们更加明白了观察的重要性。”这句病句的病因和修改方向是？',
        correct: '成分残缺（缺少主语），应删去“通过”或删去“使”',
        d1: '语序不当，应把“更加”移到“同学们”前面',
        d2: '搭配不当，“明白”不能与“重要性”搭配',
        d3: '表意不明，产生歧义，应把“同学们”改为“大家”',
        analysis: '“通过……”与“使……”连用导致整个句子没有主语，删去任意一个即可恢复主语。',
        problemType: '介词致主语残缺漏判',
        errorPoint: '未识别“通过/经过/由于……使……”结构会吞噬句子主语。',
        reason: '分析病句应先抽出“谁做了什么/怎么样”的句子主干。',
        difficulty: '基础',
        judgeTrue: '“经过老师的耐心辅导，他的作文水平明显提高了。”该句主语明确，没有成分残缺的毛病。',
        judgeFalse: '“由于天气突然降温，使很多同学今天都穿上了厚外套。”该句结构完整，没有语法错误。',
        blankStem: '修改病句“随着校园阅读节的开展，让同学们爱上了经典名著”，只需删去“随着”或删去______字即可。（填单个汉字）',
        blankAnswers: ['让', '“让”'],
        blankPlaceholder: '输入需删去的单个汉字',
      },
      {
        title: '两面对一面逻辑搭配',
        stem: '下列句子中，没有“一面对两面”搭配不当语病的是哪一项？',
        correct: '能否养成每日复盘错题的习惯，是学习成绩能否稳步提升的关键',
        d1: '能否坚持晨读，决定着我们语文素养的提高',
        d2: '学习效率的高低，在于平时认真听讲',
        d3: '是否遵守交通规则，是保障大家出行安全的重要前提',
        analysis: '“能否”“高低”“是否”包含正反两面，后半句必须有“能否/高低/与否”或同样包含两面的词与之对应。',
        problemType: '两面对一面搭配失察',
        errorPoint: '前半句用了“能否/是否/高低”，后半句却只表达肯定一面。',
        reason: '见到“是否、能否、好坏、成败、高低”等两面词，务必核查前后对应是否对称。',
        difficulty: '进阶',
        judgeTrue: '“一个班级的学风好不好，很大程度上取决于班风是否端正。”此句两面对两面，搭配恰当。',
        judgeFalse: '“考试成绩的优异与否，取决于考前认真复习。”此句前后逻辑一致，没有语病。',
      },
      {
        title: '顿号与概数标点规范',
        stem: '下列句子中，标点符号使用完全规范的一项是？',
        correct: '书包里装着语文、数学和英语三本练习册，大约十一二岁的小宇正认真整理着。',
        d1: '书包里装着语文、数学、和英语三本练习册。',
        d2: '大约十一、二岁的小宇正认真整理着书包。',
        d3: '老师说：“明天春游大家要带齐水壶、遮阳帽。”说完，便走出了教室。',
        analysis: '相邻两个数字连用表示约数（概数）时中间不加顿号；“和”前不再用顿号；“老师说”后面若引文完整独立且带句号合理，而B、C错误明显（注：A完全规范）。',
        problemType: '概数加顿号与连词前加顿号错误',
        errorPoint: '误在“十一二岁”中间加顿号，或在“和”字前多加了顿号。',
        reason: '约数（三五天、七八个）不加顿号；并列词最后两项用“和/及”连接时中间不用顿号。',
        difficulty: '基础',
        judgeTrue: '表示概数的“两三个”“十五六岁”中间不需要加顿号；如果是并列列举的“三、四年级”，则要加顿号。',
        judgeFalse: '“这条小巷大概有七、八米宽，住着四、五户人家。”句中的顿号使用全部正确。',
      },
      {
        title: '语义重复（成分赘余）辨析',
        stem: '“这个图书馆目前大约藏有十万册左右的古籍文献。”句中存在的主要问题是？',
        correct: '语义重复，“大约”和“左右”表意相同，应删去其中一个',
        d1: '缺少谓语动词，应把“藏有”改成“存在”',
        d2: '动宾搭配不当，“藏有”不能搭配“古籍文献”',
        d3: '句末漏掉了问号，属于标点使用错误',
        analysis: '“大约”和“左右”、“至少”和“以上”、“可以堪比”都属于常见的语义重复赘余错误。',
        problemType: '近义副词叠用导致赘余',
        errorPoint: '未察觉“大约……左右”“至少……以上”重复表达同一限制义。',
        reason: '读句时注意时间、数量、程度副词前后是否重复叠加。',
        difficulty: '基础',
        blankStem: '请写出能消除“目前全校至少有一千名以上的师生参加了活动”语病需要删去的一个词（填“至少”或“以上”）：______',
        blankAnswers: ['以上', '至少'],
        blankPlaceholder: '输入 至少 或 以上',
      },
      {
        title: '形近字与多音字精准辨析',
        stem: '下列词语中，完全没有错别字且注音逻辑无误的一组是？',
        correct: '再接再厉  迫不及待  默守成规中的“默”应写作“墨”',
        d1: '再接再励  迫不急待  名副其实',
        d2: '出类拔萃  按步就班  金榜题名',
        d3: '川流不息  一愁莫展  相辅相成',
        analysis: '“再接再厉”的“厉”意为磨砺，非鼓励的“励”；“迫不及待”的“及”是来得及；“按部就班”“一筹莫展”“墨守成规”需以义定形。',
        problemType: '同音形近成语误写',
        errorPoint: '受常用字干扰写成“再接再励”“迫不急待”“按步就班”。',
        reason: '识记成语字形必须结合本义（如墨子守城故为“墨守”，竹筹计数故为“一筹莫展”）。',
        difficulty: '基础',
      },
      {
        title: '否定词误用导致表意相反',
        stem: '“为了防止此类安全事故不再发生，学校加强了巡查力度。”如何修改最准确？',
        correct: '删去“不”字，改为“为了防止此类安全事故再次发生”',
        d1: '删去“为了”，改为“防止此类安全事故不再发生”',
        d2: '把“加强”改成“提高”，其余不变',
        d3: '将“防止”改成“避免”，保留“不再发生”',
        analysis: '“防止/避免/切忌”本身含有否定意味，再接“不/不再”变成双重否定即肯定，把原意说反了。',
        problemType: '否定词叠加导致语义反转',
        errorPoint: '未发现“防止……不再……”等于“希望它再发生”。',
        reason: '遇到“禁止、防止、避免、切忌、难免”等词时，需数清否定词总个数（奇数为否定，偶数为肯定）。',
        difficulty: '进阶',
        judgeTrue: '“切忌不要在楼道里追逐打闹”属于否定不当，应删去“切忌”或“不要”。',
        judgeFalse: '“经过宣传，大家避免了不再乱扔垃圾的坏习惯。”这句话表意清晰无语病。',
      },
    ],
    [
      '【语文基础练习】',
      '【语病与字词诊断】',
      '【小学语文规范训练】',
      '【语言表达微测】',
      '【标点与语感专项】',
    ]
  );

  // 2. pri_chi_imagery (162 题)
  emitConceptBank(
    'pri_chi_imagery',
    'chi_img',
    162,
    [
      {
        title: '“像”字句比喻与非比喻辨析',
        stem: '下列句子中，真正运用了“比喻”修辞手法的是哪一项？',
        correct: '平静的湖面像一面巨大的银镜，倒映着远处的青山',
        d1: '小刚跑起来的样子像他哥哥一样矫健',
        d2: '天阴沉沉的，好像很快就要下大雨了',
        d3: '我好像在哪里见过这位热心的叔叔',
        analysis: '构成比喻必须满足“本体与喻体是两种本质不同的事物且有相似点”。兄弟对比属同类比较，“好像下雨”“好像见过”属猜测或回忆，均非比喻。',
        problemType: '见“像/好像”就误判为比喻',
        errorPoint: '忽略了比喻要求本体与喻体必须是不同类别的事物。',
        reason: '辨别比喻看三要素：有本体、有喻体、二者不同类。',
        difficulty: '基础',
        judgeTrue: '“天空中漂浮着好像要落下来的乌云”只是对天气的推测，并没有构成比喻修辞。',
        judgeFalse: '只要句子里出现了“像”“仿佛”“好像”等比喻词，就一定是比喻句。',
      },
      {
        title: '古典诗词核心意象情感密码',
        stem: '在古代送别诗中，诗人常折下路旁的哪一种植物赠予友人，取其谐音“留”以表惜别依依之情？',
        correct: '杨柳（柳枝）',
        d1: '青松',
        d2: '腊梅',
        d3: '红豆',
        analysis: '“柳”与“留”谐音，折柳送别是中国古代诗词中最经典的离别意象（如“客舍青青柳色新”）。',
        problemType: '意象文化内涵混淆',
        errorPoint: '混淆了“柳（惜别）”“松梅竹菊（高洁）”“明月鸿雁（思乡）”的情感指向。',
        reason: '古诗意象往往具有稳定的历史文化象征密码。',
        difficulty: '基础',
        blankStem: '古诗中“露从今夜白，月是故乡明”借用______这一经典意象寄托深切的思乡怀亲之情。',
        blankAnswers: ['明月', '月亮', '月'],
        blankPlaceholder: '填写两字意象名称',
      },
      {
        title: '比喻与拟人的精准区分',
        stem: '“春风轻轻地抚摸着大地，唤醒了沉睡了一冬的小草。”这句话主要运用了什么修辞手法？',
        correct: '拟人',
        d1: '明喻',
        d2: '夸张',
        d3: '反问',
        analysis: '句子直接赋予“春风”以人类“抚摸、唤醒”的动作，赋予“小草”以“沉睡”的状态，没有出现喻体，属于典型的拟人修辞。',
        problemType: '比喻与拟人界限不清',
        errorPoint: '把具有画面感的拟人句误判断成比喻句。',
        reason: '比喻把甲说成乙（出现新事物乙）；拟人把物当作人来写（赋予人的言行神态心理）。',
        difficulty: '基础',
      },
      {
        title: '以动衬静与动静结合手法',
        stem: '王籍“蝉噪林逾静，鸟鸣山更幽”与王维“明月松间照，清泉石上流”共同运用的主要写景技巧是？',
        correct: '以动衬静（动静结合），反衬环境的幽深宁静',
        d1: '欲扬先抑，先批评噪声再赞美风景',
        d2: '托物言志，借蝉鸣象征作者高尚的品格',
        d3: '夸张渲染，表现山林里动物数量极多',
        analysis: '用细微的蝉鸣、鸟叫、流泉声响反衬山林的寂静，是古代写景诗最常用的以动衬静手法。',
        problemType: '写景衬托手法误判',
        errorPoint: '把“以声衬静”的写法误解为纯粹写喧闹。',
        reason: '注意关键词“逾静”“更幽”，声响是手段，凸显静谧才是目的。',
        difficulty: '进阶',
        judgeTrue: '“竹喧归浣女，莲动下渔舟”通过人的欢笑声与莲叶晃动之景，生动烘托出山村夜色的清新灵动。',
        judgeFalse: '“蝉噪林逾静”的意思是蝉叫得太吵了，让树林彻底失去了安静的感觉。',
      },
      {
        title: '古诗夸张与借代修辞识别',
        stem: '“飞流直下三千尺，疑是银河落九天”中“三千尺”主要运用了什么修辞？它和“白发三千丈”共同的表达效果是？',
        correct: '夸张；极力渲染瀑布之高峻雄伟与愁思之深长',
        d1: '借代；用精确的测量数据说明古代长度单位',
        d2: '设问；自问自答说明瀑布来自天上',
        d3: '反复；连续重复使用相同数字表示感叹',
        analysis: '夸张是对事物形象、特征、作用、程度有意扩大或缩小的修辞，用以增强感染力，切忌按真实测量数据理解。',
        problemType: '夸张修辞写实化误读',
        errorPoint: '把文学夸张的虚数“三千尺/九天”误解为科学写实或单纯列数字。',
        reason: '诗中的数字“三千、九万里、百尺”多为言其极致的夸张虚数。',
        difficulty: '基础',
      },
    ],
    [
      '【诗词鉴赏训练】',
      '【修辞与意象辨析】',
      '【语文素养进阶】',
      '【古诗手法探究】',
      '【审美赏析微练】',
    ]
  );

  // 3. jun_chi_classical (162 题)
  const classicalSeeds: ConceptRuleSeed[] = [
    {
      title: '“妻子/交通/无论”古今异义词',
      stem: '下列文言句中加点双音节词与现代汉语意思相同的一项是？',
      correct: '“温故而知新，可以为师矣”中表示“复习/温习”的“温”',
      d1: '“阡陌交通，鸡犬相闻”中的“交通”（交错相通）',
      d2: '“无论魏晋”中的“无论”（不要说，更不必说）',
      d3: '“先帝不以臣卑鄙”中的“卑鄙”（社会地位低微，见识短浅）',
      analysis: '古汉语中大量双音节实为两个单音节词连用：“交通”=交错相通，“无论”=不要说，“卑鄙”=身份低微见识浅陋。',
      problemType: '以今律古误解文言双音词',
      errorPoint: '用现代汉语“交通运输”“关联词无论”“品德恶劣”去套译古文。',
      reason: '文言文中看到熟悉的现代双音词必须拆分逐字翻译。',
      difficulty: '基础',
      judgeTrue: '“率妻子邑人来此绝境”中的“绝境”在古文中意为“与人世隔绝的地方”，并非现代“毫无出路的境地”。',
      judgeFalse: '“乃不知有汉，无论魏晋”中的“无论”意思是“不管是在魏朝还是晋朝”。',
      blankStem: '《出师表》“先帝不以臣卑鄙”中的“卑鄙”在文言文中的古义是：身份低微，______（填“见识短浅”或“品行恶劣”）。',
      blankAnswers: ['见识短浅'],
      blankPlaceholder: '填写四字词义',
    },
    {
      title: '词类活用：使动与意动辨析',
      stem: '“渔人甚异之”与“苦其心志”两句中“异”和“苦”的词类活用分别属于哪一类？',
      correct: '“异”为形容词意动用法（认为……奇异）；“苦”为形容词使动用法（使……痛苦）',
      d1: '二者均属于名词作状语',
      d2: '“异”为使动用法，“苦”为意动用法',
      d3: '二者均为动词活用为名词',
      analysis: '意动用法是主观心理认为宾语怎样（“异之”=以之为异，觉得它奇异）；使动用法是客观上使宾语处于某种状态（“苦其心志”=使他的心志受苦）。',
      problemType: '使动用法与意动用法混同',
      errorPoint: '把主观评价“觉得奇异”与客观动作“使之痛苦”弄混。',
      reason: '分辨口诀：心里觉得它……是意动；行动让它……是使动。',
      difficulty: '进阶',
      judgeTrue: '“箕畚运于渤海之尾”中的“箕畚”是名词作状语，译为“用箕畚（装土石）”。',
      judgeFalse: '“犬坐于前”中的“犬”作主语，意思是“一条狗坐在前面”。',
    },
    {
      title: '宾语前置与判断倒装特殊句式',
      stem: '“孔子云：何陋之有？”这句话的文言特殊句式及现代汉语正常语序分别是？',
      correct: '宾语前置句，“之”作提宾标志，正常语序为“有何陋”',
      d1: '被动句，译为“被简陋所困扰”',
      d2: '定语后置句，“陋”修饰“何”',
      d3: '状语后置句，正常语序为“于何有陋”',
      analysis: '疑问代词“何”作动词“有”的宾语时前置，“之”放在宾语与动词之间充当提宾标志，译为“有什么简陋的呢”。',
      problemType: '倒装句式语序还原失误',
      errorPoint: '把提宾标志“之”错翻成“的”或代词“它”。',
      reason: '记住典型宾语前置标志：“何……之有”“唯……是……”“不……之……”（否定句代词宾语前置）。',
      difficulty: '进阶',
      blankStem: '《陋室铭》“何陋之有”的现代汉语正常语序是“有______”（填两字）。',
      blankAnswers: ['何陋'],
      blankPlaceholder: '填写两字',
    },
    {
      title: '高频虚词“之”“而”“以”一词多义',
      stem: '比较下列各句中“之”字用法，与“予独爱莲之出淤泥而不染”中的“之”用法相同的是哪一项？',
      correct: '主谓之间取消句子独立性，如“无丝竹之乱耳”',
      d1: '动词“去、往”，如“辍耕之垄上”',
      d2: '代词“它”，如“学而时习之”',
      d3: '结构助词“的”，如“水陆草木之花”',
      analysis: '“莲之出淤泥而不染”与“丝竹之乱耳”中，“之”都位于主语和谓语之间取消句子独立性，使主谓短语作句子的宾语，译文时可不译。',
      problemType: '虚词“之”的词性与功能混淆',
      errorPoint: '把“取消句子独立性”的“之”机械翻译成“的”或“去”。',
      reason: '判断“之”看前后词性：动词后多为代词；名词+之+名词多为“的”；名/代+之+动词谓语多为主谓取消独立性。',
      difficulty: '进阶',
    },
    {
      title: '文言文断句节奏与标志词',
      stem: '下列对《生于忧患，死于安乐》中句子的朗读停顿划分，语法结构完全合理的一项是？',
      correct: '故天将降大任于是人也 / 必先苦其心志',
      d1: '故天将降 / 大任于是 / 人也必先苦其心志',
      d2: '故天将降大任于 / 是人也必先 / 苦其心志',
      d3: '故 / 天将降大任于 / 是人也必先苦 / 其心志',
      analysis: '句末语气词“也”后面通常要断开，“是人”是固定指代词组（这样的人），不能从“于是”中间切开误作现代连词“于是”！',
      problemType: '误把古文“于是（在这/对这）”当现代连词切分',
      errorPoint: '将“于 + 是人”错拆成“于是 / 人”，破坏了介宾短语完整性。',
      reason: '断句前先圈出句首关联词、句末语气词（也、矣、乎、哉）与完整动宾/介宾短语。',
      difficulty: '基础',
    },
  ];
  emitConceptBank(
    'jun_chi_classical',
    'chi_cls',
    162,
    classicalSeeds,
    [
      '【文言精读通关】',
      '【实词虚词辨析】',
      '【初中名篇直译】',
      '【古今词义对比】',
      '【文言句式诊疗】',
    ]
  );

  // 4. jun_chi_reading (162 题)
  emitConceptBank(
    'jun_chi_reading',
    'chi_read',
    162,
    [
      {
        title: '说明文限制性词语“大约/主要/之一”能否删去',
        stem: '说明文中写到“这种新型陶瓷目前**主要**应用于航天器的隔热瓦”。如果删去加粗词“主要”，对表达有何影响？',
        correct: '删去后变为“全部/只应用于航天器隔热瓦”，与客观事实不符，无法体现说明文语言的准确严谨性',
        d1: '删去后句子更简洁有力，能增强文学抒情感染力',
        d2: '删去后说明方法从“下定义”变成了“举例子”',
        d3: '删去后句意完全没有变化，属于多余修饰词',
        analysis: '“主要”从范围上做了限定，表示除航天器隔热瓦外还可能有其他用途；删去后过于绝对。',
        problemType: '说明文限制词答题要素漏答',
        errorPoint: '只回答“不能删”而未说清删后句意如何变得绝对化、不符合客观事实。',
        reason: '四步模板：表态不能删→释词义（范围/程度/估计）→删后句意违背事实→体现说明文语言准确严谨。',
        difficulty: '基础',
        judgeTrue: '说明文中“截至目前，该技术已在我国大部分地区推广”中的“截至目前”和“大部分”分别限制了时间和空间范围，均不可删去。',
        judgeFalse: '为了让说明文语言更加简练干脆，可以把“大约、左右、可能、之一”这类模糊词语全部删掉。',
      },
      {
        title: '说明方法及其核心作用对应',
        stem: '“港珠澳大桥全长55公里，其中海底隧道长约6.7公里，是世界上最长的跨海大桥。”这句话主要用了什么说明方法？',
        correct: '列数字，具体准确地说明了港珠澳大桥的规模与长度之大',
        d1: '打比方，生动形象地写出了大桥的外观美感',
        d2: '分类别，条理清晰地介绍了桥梁的建造材料',
        d3: '摹状貌，细致刻画了车辆在桥上行驶的场景',
        analysis: '出现精确数值“55公里”“6.7公里”，属于典型的列数字说明方法，核心作用是“具体准确地说明……”。',
        problemType: '说明方法与记叙文修辞术语混用',
        errorPoint: '在回答说明文分析题时错用了“比喻/夸张”等记叙文修辞术语，或漏写“具体准确”。',
        reason: '牢记对应关系：列数字(具体准确)、举例子(具体真实)、作比较(突出强调)、打比方(生动形象)。',
        difficulty: '基础',
      },
      {
        title: '记叙文自然环境描写的多维作用',
        stem: '小说开篇细致描写了“狂风卷着暴雨敲打窗棂，院里的老槐树在黑暗中剧烈摇晃”，这段环境描写最不可能起到的作用是？',
        correct: '直接代替全文揭示中心论点并给出最终答案',
        d1: '交代故事发生的时间与恶劣天气背景',
        d2: '渲染紧张压抑的气氛，烘托人物内心的焦虑不安',
        d3: '为后文主人公顶风冒雨出门救援的情节做铺垫',
        analysis: '环境描写四维功能：交代背景、渲染气氛、烘托心情、推动情节/铺垫。它属于记叙要素，不能充当议论文的中心论点。',
        problemType: '环境描写作用答题维度单一',
        errorPoint: '写作用题时只写“衬托心情”一句，忽略了渲染气氛和推动情节结构。',
        reason: '环境描写题从“景（背景气氛）—人（心情性格）—文（情节铺垫/主题）”三层展开。',
        difficulty: '进阶',
      },
      {
        title: '议论文中心论点与论题区分',
        stem: '下列句子中，能够作为议论文“中心论点”的规范表述是哪一项？',
        correct: '青年人只有在不断试错与深耕中，才能真正实现自我价值',
        d1: '论青年人的成长（只是一个短语/论题）',
        d2: '为什么说读书很重要？（只是一个问句）',
        d3: '苏轼被贬黄州后依然写下千古名篇（只是一个事实论据）',
        analysis: '中心论点必须是作者对所议论问题所持见解的“完整陈述句”（含肯定或否定判断），不能是短语、问句或孤立事例。',
        problemType: '把“论题”或“事实论据”错当“中心论点”',
        errorPoint: '摘抄了文章标题短语“谈诚实”作为中心论点，忽略了论点必须是完整判断句。',
        reason: '抓论点三看：看标题是否判断句、看开头结尾总结句、看“总之/由此可见”标志词。',
        difficulty: '进阶',
        blankStem: '议论文由论点、______和论证三要素构成，其中用于证明论点的事实与名言统称为该要素。',
        blankAnswers: ['论据'],
        blankPlaceholder: '输入两字要素名',
      },
      {
        title: '记叙文过渡段“承上启下”结构分析',
        stem: '某段落前半句总结了主人公童年的贫苦经历，后半句开启了她进入实验室后潜心攻关的故事。该段在结构上的主要作用是？',
        correct: '承上启下（过渡），使文章由回忆童年自然转入科研奋斗部分',
        d1: '开门见山点明主旨',
        d2: '首尾呼应，强化结尾情感',
        d3: '倒叙插叙交代悬念',
        analysis: '位于文章中间、前半部分回扣上文、后半部分引出下文的段落，结构上起到承上启下的过渡桥梁作用。',
        problemType: '段落结构作用与内容作用混淆',
        errorPoint: '问“结构作用”时只概括了段落大意，未指出“承上启下/铺垫照应”等篇章功能。',
        reason: '审题区分“内容上写了什么”和“结构上起什么衔接作用”。',
        difficulty: '基础',
      },
    ],
    [
      '【现代文精读】',
      '【文体规范训练】',
      '【阅读答题技巧】',
      '【文本结构拆解】',
      '【中考阅读专题】',
    ]
  );

  // 5. sen_chi_logic (162 题)
  emitConceptBank(
    'sen_chi_logic',
    'chi_log',
    162,
    [
      {
        title: '“已然”与“未然”时态偷换陷阱',
        stem: '原文：“科研团队**有望在未来三年内**攻克该型固态电池的低温衰减难题。” 选项：“科研团队**已经成功解决了**固态电池低温衰减问题。” 该选项犯了什么逻辑错误？',
        correct: '混淆时态（将“未然/将要”偷换为“已然/已经”）',
        d1: '强加因果关系',
        d2: '以偏概全（部分变全部）',
        d3: '条件与结果完全倒置',
        analysis: '“有望在未来……”属于尚未实现的预测（未然），选项改为“已经成功解决”（已然），属于典型的时间与状态错位。',
        problemType: '信息核查忽视时间状态词',
        errorPoint: '只比对了核心名词“固态电池低温衰减”，忽略了限定词“有望”与“已经”的本质冲突。',
        reason: '高三信息类文本阅读必圈四大敏感词：范围词、程度词、因果词、时态词（已然/未然）。',
        difficulty: '进阶',
        judgeTrue: '原文说“该政策或许能推动消费回暖”，选项改写为“该政策必然促使消费全面回暖”，这同时犯了“或然变必然”和“范围扩大”两重错误。',
        judgeFalse: '只要选项里的专业术语全部出现在原文同一段中，这个选项就一定符合文意。',
      },
      {
        title: '必要条件与充分条件偷换',
        stem: '原文：“只有建立严格的跨部门数据共享机制，智慧城市治理才可能真正落地。” 选项：“只要建立了严格的数据共享机制，智慧城市治理就一定能成功落地。” 错因在于？',
        correct: '混淆充分条件与必要条件，将“只有……才（必要）”偷换为“只要……就（充分）”',
        d1: '偷换主语对象',
        d2: '指代对象张冠李戴',
        d3: '无中生有编造新概念',
        analysis: '“只有 P 才 Q”说明 P 是必要条件（没 P 肯定不行，但有 P 未必够）；“只要 P 就 Q”把它变成了充要保证，逻辑夸大。',
        problemType: '充分与必要条件关联词误判',
        errorPoint: '把“只有……才”与“只要……就”当成等价替换句式。',
        reason: '比对选项时，凡见“只要……就……”“必定/一定”，立即回原文找是不是“只有……才……”或“可能”。',
        difficulty: '压轴',
      },
      {
        title: '以偏概全与程度夸大排查',
        stem: '原文：“在**部分沿海城市**的试点调研中，超过六成居民支持垃圾分类智能化。” 选项：“调查表明，**全国所有**居民都支持垃圾分类智能化。” 其逻辑谬误是？',
        correct: '以偏概全（将局部“部分城市/超六成”偷换为整体“全国所有”）',
        d1: '因果倒置',
        d2: '主客体颠倒',
        d3: '曲解文意（把支持理解成反对）',
        analysis: '选项把局部样本空间任意外推至全集，违背了统计推断与信息忠实原则。',
        problemType: '范围限定词漏核查',
        errorPoint: '忽视“部分、大多数、某些”被偷换为“全部、所有、凡是”。',
        reason: '阅读比对时养成圈画所有全称量词和特称量词的习惯。',
        difficulty: '基础',
        blankStem: '信息类文本中把原文“绝大多数青少年喜爱短视频”偷换为“所有青少年都喜爱短视频”，这种设错类型称为以______概全。（填单个汉字）',
        blankAnswers: ['偏'],
        blankPlaceholder: '输入单个汉字',
      },
      {
        title: '强加因果与因果倒置识别',
        stem: '原文：“近年来青少年近视率上升与电子屏幕过度使用、户外活动不足密切相关。” 选项：“由于电子屏幕在校园普及，因此彻底取代了青少年户外运动。” 错因是？',
        correct: '强加因果且绝对化夸大（原文是并列相关因素，非后者被前者“彻底取代”）',
        d1: '时态混淆（未然变已然）',
        d2: '论据与论点位置对调',
        d3: '比喻论证理解失误',
        analysis: '原文中屏幕使用与户外不足是并列共同导致近视的因素，选项强行把一个原因说成另一个原因的起因并加了“彻底取代”。',
        problemType: '并列关系误作因果推导',
        errorPoint: '看到两句话在同一句出现，就默认前者导致后者。',
        reason: '看到“因此、所以、导致、根源于”时，必须回原文验证是否存在真实的因果连词链条。',
        difficulty: '进阶',
      },
      {
        title: '概念偷换（外延不等）诊断',
        stem: '原文：“数字人文不仅利用算法检索古籍，更致力于重构历史语境。” 选项：“数字人文的核心任务就是开发人工智能古籍识别软件。” 其错误类型是？',
        correct: '偷换概念与主次倒置（把辅助工具“算法检索”偷换为“核心任务”）',
        d1: '以今律古',
        d2: '先总后分论证结构判断失误',
        d3: '古今异义词误用',
        analysis: '原文强调“不仅利用……更致力于重构历史语境”，“更”后面的内容才是核心旨归。',
        problemType: '递进关系重心误判',
        errorPoint: '忽略“不仅……更……”中递进连词“更”后面的核心语义重心。',
        reason: '“不仅 A，更 B”结构中，中心往往落在 B 上。',
        difficulty: '进阶',
      },
    ],
    [
      '【高考论述类阅读】',
      '【信息文本逻辑筛查】',
      '【命题陷阱诊断】',
      '【思辨信息提取】',
      '【逻辑推理精练】',
    ]
  );

  // 6. sen_chi_poetry (162 题)
  emitConceptBank(
    'sen_chi_poetry',
    'chi_poe',
    162,
    [
      {
        title: '用典手法与诗人情感寄托',
        stem: '辛弃疾《永遇乐·京口北固亭怀古》写“廉颇老矣，尚能饭否？”运用典故的核心抒情效果是？',
        correct: '以廉颇自比，既表自己虽年老仍渴望报效国家，又隐含对南宋朝廷不重用抗金老将的愤懑',
        d1: '赞美古代名将廉颇食量惊人、身体健康',
        d2: '表明自己已经彻底厌倦军旅生活、决定退隐田园',
        d3: '纯粹记录京口当地流传的一则民间饮食故事',
        analysis: '咏史怀古用典题要答出三层：用了谁的典故→表面讲什么→借古人自比或对比表达诗人此刻什么现实心境。',
        problemType: '只释典故表层故事，未点出作者现实寄托',
        errorPoint: '停留在历史人物廉颇本身，脱离了“知人论世”与南宋抗金背景。',
        reason: '古诗用典必问：作者是“正用自比”还是“反用讽刺”。',
        difficulty: '进阶',
        judgeTrue: '鉴赏用典诗句时，不仅要说明典故来源，更要结合诗人自身遭际阐明其表达的壮志难酬或怀才不遇之情。',
        judgeFalse: '诗中一旦出现历史人物姓名，就可以直接判断诗人崇拜羡慕该人物的全部生平经历。',
      },
      {
        title: '乐景衬哀情（反衬）手法辨析',
        stem: '杜甫《绝句》“江碧鸟逾白，山青花欲燃。今春看又过，何日是归年？”前两句写明媚春光，在全诗中起什么作用？',
        correct: '以乐景写哀情（反衬），用春天生机明丽反衬诗人漂泊他乡、归期无望的深切愁苦',
        d1: '纯粹赞美四川春天花草鲜艳，表达诗人毫无牵挂的快乐心情',
        d2: '正面烘托诗人即将加官进爵的喜悦',
        d3: '暗示气候异常导致花朵燃烧火灾',
        analysis: '结合后两句“今春看又过，何日是归年”，可见诗人身处战乱流离，明媚春景越美越勾起思归之痛，是“以乐景写哀情”的典范。',
        problemType: '孤立截取前两句误判感情基调',
        errorPoint: '仅看“山青花欲燃”便判定全诗基调欢快，未结合后两句及全诗主旨。',
        reason: '鉴赏古诗切忌断章取义，必须通读全诗特别是尾联点睛之笔。',
        difficulty: '进阶',
      },
      {
        title: '虚实相生手法鉴赏',
        stem: '李商隐“何当共剪西窗烛，却话巴山夜雨时”主要运用了哪一种经典表现手法？',
        correct: '虚实结合（借想象未来团聚重逢之“虚”，表达此刻巴山夜雨独处孤寂思念之“实”）',
        d1: '托物言志，借蜡烛燃烧歌颂无私奉献精神',
        d2: '列数字与作比较说明雨夜时间漫长',
        d3: '借古讽今批判晚唐政治腐败',
        analysis: '“何当”（何时才能）开启对未来重逢夜话的想象（虚景），以此反衬眼前巴山秋雨孤寂的实景，虚实相生余韵悠长。',
        problemType: '分不清古诗中“眼前实景”与“回忆/想象虚景”',
        errorPoint: '把“却话巴山夜雨时”当成正在发生的眼前场景。',
        reason: '识别虚写的关键词：思/忆/梦/想（回忆过去）或 何当/遥想/他日（设想未来）。',
        difficulty: '进阶',
        blankStem: '诗歌鉴赏中，把眼前亲见之景（实写）与回忆、梦境或未来想象之景（虚写）交织在一起，称为“______相生”。（填两字）',
        blankAnswers: ['虚实'],
        blankPlaceholder: '输入两字术语',
      },
      {
        title: '诗歌“炼字”三步答题结构',
        stem: '评价“春风又绿江南岸”中“绿”字妙处时，下列分析维度最完整准确的是？',
        correct: '指出词性活用（形容词作使动词“吹绿”）→ 描绘春风拂过江南草木焕绿的动态画面 → 蕴含欣喜与思乡盼归之情',
        d1: '只要指出“绿”是一种颜色词，读起来比较押韵即可',
        d2: '认为改用“到”或“过”字效果与“绿”字完全一样',
        d3: '说明江南冬天经常下绿色的雨水',
        analysis: '炼字题标准三步：释本义与词性（如活用）→ 描摹句中动态画面（化静为动/通感）→ 点明表达的意境与情感。',
        problemType: '炼字题漏答“画面还原”或“情感主旨”',
        errorPoint: '只翻译了字面意思“变成了绿色”，没有点出化静为动与整句意境情感。',
        reason: '炼字核心看动词、形容词活用及声音色彩感官迁移。',
        difficulty: '基础',
      },
      {
        title: '二元思辨写作破题立意',
        stem: '面对“AI检索带来知识获取的‘快’，而深度思考需要‘慢’”这一二元关系作文材料，最佳高分立意框架是？',
        correct: '辩证统一：肯定技术之“快”提升信息效率，同时坚守治学沉淀之“慢”，以“快”赋能“慢”，快慢相济方能致远',
        d1: '绝对偏执：彻底拒绝一切现代数字工具，回到原始手抄时代',
        d2: '唯快不破：只追求一秒获取答案，认为深度思考完全多余',
        d3: '脱离材料另起炉灶，大谈古代神话故事',
        analysis: '高考思辨作文忌走极端（非此即彼），应在充分承认各自价值与边界基础上，揭示二者的转化、互补与统筹之道。',
        problemType: '二元思辨立意陷入非黑即白片面性',
        errorPoint: '只写“慢的好”而全盘否定“快”，缺少对立统一与条件边界分析。',
        reason: '二元关系写作套路：是什么各自合理性 → 为什么不可偏废 → 如何在具体场景中协调统一。',
        difficulty: '进阶',
      },
    ],
    [
      '【高考古诗鉴赏】',
      '【表现手法与炼字】',
      '【思辨立意训练】',
      '【典故与意境剖析】',
      '【文学审美进阶】',
    ]
  );

  // ======================== 英语 6 节点 (973 题) ========================
  // 7. pri_eng_tense (163 题)
  const tenseItems: Array<{
    base: string;
    s3: string;
    past: string;
    ing: string;
    subj: string;
    obj: string;
    pastTime: string;
  }> = [
    { base: 'go', s3: 'goes', past: 'went', ing: 'going', subj: 'Tom', obj: 'to the science museum', pastTime: 'yesterday' },
    { base: 'see', s3: 'sees', past: 'saw', ing: 'seeing', subj: 'Lucy', obj: 'a lovely panda', pastTime: 'last Sunday' },
    { base: 'buy', s3: 'buys', past: 'bought', ing: 'buying', subj: 'My mother', obj: 'some fresh apples', pastTime: 'two days ago' },
    { base: 'write', s3: 'writes', past: 'wrote', ing: 'writing', subj: 'David', obj: 'a thank-you letter', pastTime: 'last night' },
    { base: 'read', s3: 'reads', past: 'read', ing: 'reading', subj: 'Mary', obj: 'an English storybook', pastTime: 'last weekend' },
    { base: 'take', s3: 'takes', past: 'took', ing: 'taking', subj: 'Our teacher', obj: 'many photos', pastTime: 'three days ago' },
    { base: 'eat', s3: 'eats', past: 'ate', ing: 'eating', subj: 'The little cat', obj: 'all the fish', pastTime: 'just now' },
    { base: 'visit', s3: 'visits', past: 'visited', ing: 'visiting', subj: 'My uncle', obj: 'his old friend', pastTime: 'last month' },
    { base: 'make', s3: 'makes', past: 'made', ing: 'making', subj: 'Sarah', obj: 'a paper lantern', pastTime: 'yesterday afternoon' },
    { base: 'swim', s3: 'swims', past: 'swam', ing: 'swimming', subj: 'Ben', obj: 'in the pool', pastTime: 'last Saturday' },
    { base: 'give', s3: 'gives', past: 'gave', ing: 'giving', subj: 'Grandpa', obj: 'me a nice gift', pastTime: 'on my last birthday' },
    { base: 'teach', s3: 'teaches', past: 'taught', ing: 'teaching', subj: 'Mr. Li', obj: 'us a new song', pastTime: 'last Tuesday' },
  ];

  for (let i = 0; i < 163; i++) {
    const it = tenseItems[i % tenseItems.length];
    const mode = i % 4;
    if (mode === 0) {
      // 一般过去时填空
      out.push(
        buildBlank(
          nextId('eng_tense'),
          'pri_eng_tense',
          `一般过去时动词变形（#${i + 1}）`,
          `用括号内动词的适当形式填空：${it.subj} ______ (${it.base}) ${it.obj} ${it.pastTime}.`,
          [it.past],
          `输入 ${it.base} 的过去式`,
          '基础',
          `句末时间状语 "${it.pastTime}" 表示过去发生的动作，因此 ${it.base} 应使用过去式 ${it.past}。`,
          '忽略过去时间状语',
          `受到主语 ${it.subj} 第三人称单数影响误填 ${it.s3}，或使用原形/错误规则变形。`,
          '英语动词填空务必先看时间状语定大时态，再核主谓一致。'
        )
      );
    } else if (mode === 1) {
      // 助动词 did/does 后接动词原形选择
      const aux = i % 2 === 0 ? 'Did' : 'Does';
      const timePhrase = aux === 'Did' ? it.pastTime : 'every weekend';
      const { options, correctIndex } = uniq4Options(it.base, it.past, it.s3, it.ing, i);
      out.push(
        buildChoice(
          nextId('eng_tense'),
          'pri_eng_tense',
          `助动词 ${aux} 后的动词形式（#${i + 1}）`,
          `选择正确形式填空：${aux} ${it.subj.toLowerCase().startsWith('my') ? it.subj.toLowerCase() : it.subj} ______ ${it.obj} ${timePhrase}?`,
          options,
          correctIndex,
          '基础',
          `一般疑问句句首已有显性助动词 ${aux}（承担时态与单三标记），后面实义动词必须还原为原形 ${it.base}！`,
          '助动词后重复变位',
          `看到 ${aux} 仍然选了过去式 ${it.past} 或三单 ${it.s3}，犯了“双重标记时态/人称”错误。`,
          '牢记口诀：助动词 did / does / will 一出场，实义动词立刻打回原形。'
        )
      );
    } else if (mode === 2) {
      // 现在进行时判断或选择
      const isNow = i % 3 !== 0;
      if (isNow) {
        const { options, correctIndex } = uniq4Options(`is ${it.ing}`, it.s3, it.past, it.base, i);
        out.push(
          buildChoice(
            nextId('eng_tense'),
            'pri_eng_tense',
            `现在进行时标志与结构（#${i + 1}）`,
            `Look! ${it.subj} ______ ${it.obj} right now.`,
            options,
            correctIndex,
            '基础',
            `句首 "Look!" 和句末 "right now" 表明动作正在进行，主语 ${it.subj} 为单数，现在进行时结构为 is + ${it.ing}。`,
            '进行时漏掉 be 动词',
            `直接选了 ${it.ing} 或误用了一般现在时 ${it.s3}。`,
            '现在进行时完整结构为 am/is/are + V-ing，缺一不可。'
          )
        );
      } else {
        out.push(
          buildJudge(
            nextId('eng_tense'),
            'pri_eng_tense',
            `助动词后动词形式正误判断（#${i + 1}）`,
            `判断题：句子 "${it.subj} didn't ${it.past} ${it.obj} ${it.pastTime}." 的语法完全正确。`,
            false,
            '基础',
            `该句错误。否定助动词 didn't 已经体现了过去时态，实义动词必须恢复原形 "${it.base}"，正确句子应为 ${it.subj} didn't ${it.base} ${it.obj} ${it.pastTime}.`,
            '否定句重复用过去式',
            `未发现 didn't 后面依然误用了过去式 ${it.past}。`,
            'didn’t / doesn’t / won’t 后面实义动词一律用原形。'
          )
        );
      }
    } else {
      // 一般现在时三单与将来时对比
      const { options, correctIndex } = uniq4Options(it.s3, it.base, it.past, it.ing, i);
      out.push(
        buildChoice(
          nextId('eng_tense'),
          'pri_eng_tense',
          `一般现在时第三人称单数（#${i + 1}）`,
          `${it.subj} always ______ ${it.obj} on Sunday mornings.`,
          options,
          correctIndex,
          '基础',
          `频率副词 always 及 "on Sunday mornings" 表示经常习惯性动作，用一般现在时；主语 ${it.subj} 为第三人称单数，动词用 ${it.s3}。`,
          '三单后缀漏加或误用原型',
          `忽略主语 ${it.subj} 为第三人称单数，误选原形 ${it.base}。`,
          '一般现在时主语为非三单用原形，三单(he/she/it/单个人名)动词需加 -s/-es。'
        )
      );
    }
  }

  // 8. pri_eng_prep (162 题)
  emitConceptBank(
    'pri_eng_prep',
    'eng_prep',
    162,
    [
      {
        title: '时间介词 in/on/at 具体某天早中晚',
        stem: 'We usually have a basketball match ______ Sunday morning.',
        correct: 'on',
        d1: 'in',
        d2: 'at',
        d3: 'for',
        analysis: '“in the morning”虽用 in，但一旦加上具体某天修饰（Sunday morning / a cold morning），前面必须改用介词 on！',
        problemType: '见到 morning 就机械选 in',
        errorPoint: '忽略了前面有限定词 Sunday 使其变成了“具体某一天的上午”。',
        reason: '口诀：光秃秃早中晚用 in；具体到某一天的早中晚用 on；几点几分用 at。',
        difficulty: '基础',
        judgeTrue: '表示“在2026年5月1日上午”应说 "on the morning of May 1st, 2026"，不能用 in。',
        judgeFalse: '因为有 morning 这个词，所以 "in Saturday morning" 才是正确的介词搭配。',
        blankStem: '填写正确时间介词：The autumn sports meeting will open ______ October 15th.',
        blankAnswers: ['on'],
        blankPlaceholder: '输入 in / on / at',
      },
      {
        title: 'There be 句型“就近原则”',
        stem: 'There ______ a dictionary and three notebooks on the teacher’s desk.',
        correct: 'is',
        d1: 'are',
        d2: 'have',
        d3: 'has',
        analysis: 'There be 句型遵循“就近原则”，紧挨着 be 动词的第一个主语是单数名词 a dictionary，所以用 is；且不能与 have/has 连用！',
        problemType: 'There be 与 have 混用或忽视就近原则',
        errorPoint: '把后面多个物品相加误选 are，或中文直译误用 "There has"。',
        reason: '记住两条铁律：①There be 禁止出现 have/has；②be 动词单复数只看离它最近的那个名词。',
        difficulty: '基础',
        blankStem: '用 be 动词适当形式填空：There ______ two bottles of water and an apple in the fridge.',
        blankAnswers: ['are'],
        blankPlaceholder: '输入 is 或 are',
      },
      {
        title: '名物代与形物代用法边界',
        stem: '—Is this blue schoolbag yours, Mike?\n—No, ______ is black. Ask Jenny, maybe it is ______.',
        correct: 'mine; hers',
        d1: 'my; her',
        d2: 'mine; her',
        d3: 'my; hers',
        analysis: '两个空后面均没有接名词，必须全部使用名词性物主代词（mine = my schoolbag; hers = her schoolbag）。',
        problemType: '形物代与名物代误用',
        errorPoint: '把形容词性物主代词 my / her 单独放在主语或表语位置（后面没有名词）。',
        reason: '口诀：有名(词)则“形”(my/her)，无名则“名”(mine/hers)。',
        difficulty: '基础',
      },
      {
        title: 'how many / how much / how often 疑问词',
        stem: '—______ do you visit your grandparents in the countryside?\n—Twice a month.',
        correct: 'How often',
        d1: 'How long',
        d2: 'How many',
        d3: 'How soon',
        analysis: '答语 "Twice a month"（每月两次）表示频率，提问频率用 How often；How long 问时间长度(for two days)；How soon 问将来“多久以后”(in two days)。',
        problemType: '频率、时长与将来时距疑问词混淆',
        errorPoint: '看到时间相关回答就盲目选 How long，未分辨“次数频率”与“持续时长”。',
        reason: '根据答语反向定疑问词：once/twice/always→How often；for+段时间→How long；in+段时间→How soon。',
        difficulty: '基础',
      },
      {
        title: '月份年份与时刻介词辨析',
        stem: 'Our school library opens ______ 8:00 a.m. and closes ______ 5:30 p.m. from Monday to Friday.',
        correct: 'at; at',
        d1: 'in; in',
        d2: 'on; on',
        d3: 'at; on',
        analysis: '具体时钟点（8:00 a.m. / 5:30 p.m. / noon / night）前面统一用介词 at。',
        problemType: '时刻与日期介词混淆',
        errorPoint: '将时刻前面误配 on 或 in。',
        reason: 'in+年月季节，on+具体日子，at+钟点时刻。',
        difficulty: '基础',
      },
    ],
    [
      '【小学英语语法】',
      '【介词代词专项】',
      '【句型就近原则】',
      '【高频易错精练】',
      '【英语基础筑基】',
    ]
  );

  // 9. jun_eng_voice (162 题)
  emitConceptBank(
    'jun_eng_voice',
    'eng_voice',
    162,
    [
      {
        title: '现在完成时延续性动词转换',
        stem: 'My cousin ______ this electric bike for three years, and it still works well.',
        correct: 'has had',
        d1: 'has bought',
        d2: 'bought',
        d3: 'buys',
        analysis: '标志词 "for three years"（持续三年）表示一段时间，现在完成时中瞬间动词 buy 不可与时间段连用，必须转换为延续性动词 have（过去分词 had）！',
        problemType: '瞬间动词直接连用 for/since 时间段',
        errorPoint: '误选 has bought，忽略了 buy（买下的一瞬间动作）不能持续三年。',
        reason: '常见转换：buy→have, borrow→keep, leave→be away, die→be dead, join→be in。',
        difficulty: '进阶',
        judgeTrue: '因为 join 是短暂性动词，所以表达“他入团两年了”不能说 He has joined the League for two years，而要说 He has been in the League for two years.',
        judgeFalse: '"My uncle has borrowed this camera for two weeks." 这句话完全符合现在完成时时间段规则。',
        blankStem: '改写同义句（每空一词）：The old film ended twenty minutes ago. = The old film has been ______ for twenty minutes.',
        blankAnswers: ['over'],
        blankPlaceholder: '输入一个英文单词',
      },
      {
        title: '被动语态使役/感官动词还原 to',
        stem: 'In the past, workers were often made ______ twelve hours a day by the boss.',
        correct: 'to work',
        d1: 'work',
        d2: 'working',
        d3: 'worked',
        analysis: 'make sb. do sth. 主动语态省略不定式符号 to，但变为被动语态 be made to do sth. 时，必须把省略的 to 还原回来！',
        problemType: '被动语态漏掉还原 to',
        errorPoint: '机械记忆 make sb do，变成被动 be made 后仍选动词原形 work。',
        reason: '口诀：一感二听三使四看（see/watch/hear/make/let），主动省 to 被动必须还 to！',
        difficulty: '进阶',
      },
      {
        title: 'have been to vs have gone to',
        stem: '—Where is Mr. Zhang? I need to hand in my lab report.\n—He ______ Shanghai on business and will be back next Tuesday.',
        correct: 'has gone to',
        d1: 'has been to',
        d2: 'has been in',
        d3: 'goes to',
        analysis: '对话说明张老师此刻不在本地、下周二才回来，即“去了某地尚未回来”，必须用 has gone to；has been to 表示“去过已回”。',
        problemType: 'have been to 与 have gone to 混用',
        errorPoint: '未读懂下句“下周二才回来”，误选表示已回来的 has been to。',
        reason: 'been to(去过已归)、gone to(去了未归，不能用于第一二人称)、been in(待在某地+for/since时间段)。',
        difficulty: '基础',
      },
      {
        title: '无被动语态的系动词与不及物动词',
        stem: 'Great changes ______ in our hometown since 2018, and the air smells much fresher now.',
        correct: 'have taken place',
        d1: 'have been taken place',
        d2: 'were happened',
        d3: 'are taking place by us',
        analysis: 'take place 和 happen 均属于不及物动词（短语），没有被动语态！同时 since 2018 提示用现在完成时 have taken place。',
        problemType: '不及物动词强加被动语态',
        errorPoint: '将汉语“变化被发生”直译为 "have been taken place"。',
        reason: 'happen, take place, break out, belong to, sell well(表性质) 均不用被动语态。',
        difficulty: '进阶',
      },
      {
        title: '比较级“the + 比较级，the + 比较级”',
        stem: '______ you practice speaking English, ______ confident you will feel in front of the class.',
        correct: 'The more; the more',
        d1: 'The most; the most',
        d2: 'More; more',
        d3: 'The much; the more',
        analysis: '固定句型 "the + 比较级..., the + 比较级..." 表示“越……，就越……”，两处都需用定冠词 the 加比较级。',
        problemType: '比较级句型漏掉定冠词 the 或误用最高级',
        errorPoint: '遗漏句首 the 或与最高级混淆。',
        reason: '掌握三大比较句型：the+比较级, the+比较级；比较级+and+比较级；one of the+最高级+复数名词。',
        difficulty: '基础',
      },
    ],
    [
      '【初中语法高阶】',
      '【完成时与被动语态】',
      '【比较等级专项】',
      '【中考高频易错】',
      '【时态语态辨析】',
    ]
  );

  // 10. jun_eng_clause (162 题)
  emitConceptBank(
    'jun_eng_clause',
    'eng_cls',
    162,
    [
      {
        title: '定语从句关系代词 vs 关系副词',
        stem: 'This is the science laboratory ______ we visited during our summer camp last year.',
        correct: 'which / that',
        d1: 'where',
        d2: 'what',
        d3: 'whose',
        analysis: '虽然先行词 laboratory 是地点名词，但定语从句 we visited 中及物动词 visit 缺少直接宾语（visit the laboratory），因此必须选关系代词 which/that，不可选关系副词 where！',
        problemType: '见地点名词就机械选 where',
        errorPoint: '未将先行词代入从句验证成分是否完整。',
        reason: '定语从句黄金检验法：把先行词放进从句末尾，缺主/宾用关系代词(that/which/who)，不缺主宾只缺介词状语才用 where/when/why。',
        difficulty: '进阶',
        judgeTrue: '对比两句："the factory where my father works"（work 不及物，缺地点状语用 where）和 "the factory which my father runs"（run 经营，缺宾语用 which），两句都正确。',
        judgeFalse: '在定语从句中，只要先行词是 place, school, museum 等地点词汇，关系词就必须填 where。',
      },
      {
        title: '宾语从句陈述语序与客观真理',
        stem: 'Our physics teacher told us in class yesterday that light ______ much faster than sound.',
        correct: 'travels',
        d1: 'traveled',
        d2: 'will travel',
        d3: 'was traveling',
        analysis: '“光比声音传播快”属于永恒不变的客观自然真理！在宾语从句中，无论主句谓语 told 是什么过去时态，客观真理一律使用一般现在时 travels。',
        problemType: '机械套用“主过从必过”忽略客观真理',
        errorPoint: '看到主句 told 是过去式便把 travels 改成了 traveled。',
        reason: '宾语从句三要素：引导词、陈述语序（主语在前谓语在后）、时态呼应（客观真理永远一般现在时）。',
        difficulty: '基础',
        blankStem: '将 "Where does she live?" 合并为宾语从句（保持陈述语序）：Could you tell me where ______ ______?（填两个单词）',
        blankAnswers: ['she lives'],
        blankPlaceholder: '输入 主语 + 谓语动词',
      },
      {
        title: 'if 引导条件状语从句 vs 宾语从句',
        stem: 'I don’t know if it ______ tomorrow. If it ______ tomorrow, we will stay indoors and review math.',
        correct: 'will rain; rains',
        d1: 'rains; will rain',
        d2: 'will rain; will rain',
        d3: 'rains; rains',
        analysis: '第一空跟在 know 后面是宾语从句（if 意为“是否”），由 tomorrow 决定用一般将来时 will rain；第二空是条件状语从句（if 意为“如果”），适用“主将从现”原则，用一般现在时 rains！',
        problemType: '混淆两类 if 从句的时态规则',
        errorPoint: '把“主将从现”误套到宾语从句中，或在条件从句里错用 will。',
        reason: '辨别方法：翻译为“是否”→宾语从句(按真实时间选时态)；翻译为“如果”→条件状语从句(主将从现)。',
        difficulty: '进阶',
      },
      {
        title: '只能用 that 不能用 which 的定语从句',
        stem: 'All ______ we can do right now is to calm down and check every calculation step carefully.',
        correct: 'that',
        d1: 'which',
        d2: 'what',
        d3: 'who',
        analysis: '先行词是不定代词 All（还有 everything, nothing, something 等，或被最高级、序数词修饰时），定语从句关系代词只能用 that 而不能用 which；what 不能引导定语从句。',
        problemType: '不定代词作先行词误选 what 或 which',
        errorPoint: '与 "What we can do is..." 名词性从句混淆，误在 All 后面填 what。',
        reason: '有先行词 All 必用 that；无先行词直接缺主语才用 what。',
        difficulty: '进阶',
      },
      {
        title: 'not...until... 主将从现与语境理解',
        stem: '—When will you hand back my notebook?\n—Not until I ______ copying the key formulas tonight.',
        correct: 'finish',
        d1: 'will finish',
        d2: 'finished',
        d3: 'am finishing',
        analysis: 'until 引导的时间状语从句同样遵循“主将从现”，即使前面省略了主句 I won’t hand it back，从句依然用一般现在时 finish。',
        problemType: '时间状语从句误用将来时',
        errorPoint: '看到 tonight 与前面的 will 就选了 will finish。',
        reason: 'when, until, as soon as, before, if, unless 引导状语从句，一律用一般现在时代替一般将来时。',
        difficulty: '基础',
      },
    ],
    [
      '【三大复合句专项】',
      '【定语与宾语从句】',
      '【从句语序与时态】',
      '【中考语法突破】',
      '【长句结构辨析】',
    ]
  );

  // 11. sen_eng_syntax (162 题)
  emitConceptBank(
    'sen_eng_syntax',
    'eng_syn',
    162,
    [
      {
        title: '悬垂分词逻辑主语核对（被动 V-ed）',
        stem: '______ from the top of the television tower, the whole city looks like a sparkling galaxy at night.',
        correct: 'Seen',
        d1: 'Seeing',
        d2: 'To see',
        d3: 'Having seen',
        analysis: '非谓语动词作状语时逻辑主语等于主句主语 "the whole city"。城市是被“从塔顶看”，逻辑被动关系，故填过去分词 Seen。',
        problemType: '受汉语主动习惯影响产生“悬垂分词”错误',
        errorPoint: '按中文“站在塔顶看城市”错选了主动形式 Seeing。',
        reason: '非谓语答题第一步永远是画出主句主语，直接问：“主句主语能自己发出这个动作，还是被做？”',
        difficulty: '进阶',
        judgeTrue: '对比 "Seeing from the hill, we found the river very clear."（主语是 we 主动看）与 "Seen from the hill, the river looks like a ribbon."（主语是 the river 被看），二者皆正确。',
        judgeFalse: '"Having written in simple English, the book is easy for beginners to read." 该句非谓语动词形态使用正确。',
        blankStem: '用括号内动词适当形式填空：______ (compare) with the old version, the new software runs twice as fast.',
        blankAnswers: ['Compared', 'compared'],
        blankPlaceholder: '输入非谓语动词形式',
      },
      {
        title: '谓语动词与非谓语动词界限判定',
        stem: 'The scientific research team, ______ by three senior engineers, completed the bridge safety test ahead of schedule.',
        correct: 'led',
        d1: 'was led',
        d2: 'leading',
        d3: 'to lead',
        analysis: '全句主干谓语是后面的 completed，且中间没有任何并列连词(and/but)或从句引导词，因此逗号隔开的插入成分只能填非谓语动词！team 与 lead 之间是被动关系，故填 led。',
        problemType: '一个简单句填了两个独立谓语动词',
        errorPoint: '误选了谓语结构 was led，导致出现“两个谓语无连词”的严重语法错误。',
        reason: '判断谓语/非谓语铁律：数句中已有几个谓语、几个连词，若已有谓语且无连词，括号动词必用非谓语！',
        difficulty: '进阶',
      },
      {
        title: '形容词化过去分词作状语',
        stem: '______ in deep thought over the physics problem, he didn’t even notice the school bell ring.',
        correct: 'Absorbed',
        d1: 'Absorbing',
        d2: 'To absorb',
        d3: 'Be absorbed',
        analysis: '固定搭配 be absorbed in（全神贯注于……）在句首作伴随/原因状语时，直接去掉 be 保留过去分词 Absorbed（类似的还有 lost in, dressed in, seated）。',
        problemType: '系表短语误当主动动作选 V-ing',
        errorPoint: '认为人是主动思考所以选 Absorbing，忽略了短语原型是 be absorbed in。',
        reason: '牢记常见过去分词形容词化短语作状语：absorbed in, lost in, buried in, faced with, seated。',
        difficulty: '压轴',
      },
      {
        title: 'with 复合结构宾语补足语',
        stem: 'With all his homework ______ ahead of time, Jack finally felt relaxed enough to play chess.',
        correct: 'finished',
        d1: 'finishing',
        d2: 'to finish',
        d3: 'was finished',
        analysis: 'with + 宾语(homework) + 宾补结构中，homework 与 finish 为被动且已完成关系，故填过去分词 finished；with 短语不是完整句子，不能用谓语 was finished。',
        problemType: 'with 短语中误用谓语动词或搞反主被动',
        errorPoint: '选了 was finished（介词短语不能放谓语）或 finishing。',
        reason: 'with + O + doing(主动进行) / done(被动完成) / to do(将要做)。',
        difficulty: '进阶',
      },
      {
        title: '动名词作主语与主谓一致',
        stem: 'Reviewing mistakes carefully and tracing them back to basic concepts ______ one of the best ways to improve.',
        correct: 'is',
        d1: 'are',
        d2: 'were',
        d3: 'have been',
        analysis: '“复盘错题并回溯基础概念”作为一个整体学习方法概念（对应后面的 one of the best ways），作主语时谓语动词通常视为单数 is。',
        problemType: '动名词短语作主语误判单复数',
        errorPoint: '看到里面有复数名词 mistakes 和 concepts 就跟着选了 are。',
        reason: '非谓语动名词短语作主语看整体含义（且后面表语是单数 one），不能被内部复数宾语带偏。',
        difficulty: '进阶',
      },
    ],
    [
      '【高中语法精练】',
      '【非谓语动词突破】',
      '【长难句主干剥离】',
      '【逻辑主语核查】',
      '【高考语法填空训练】',
    ]
  );

  // 12. sen_eng_complex (162 题)
  emitConceptBank(
    'sen_eng_complex',
    'eng_cpx',
    162,
    [
      {
        title: 'Only + 状语前置部分倒装',
        stem: 'Only when you combine math formulas with physical intuition ______ solve the problem smoothly.',
        correct: 'can you',
        d1: 'you can',
        d2: 'did you can',
        d3: 'you will',
        analysis: '“Only + 状语从句/介词短语”置于句首时，后面的主句必须采用部分倒装（把情态动词/助动词/be动词提前到主语前），从句本身不倒装！',
        problemType: 'Only 放句首忘记部分倒装或把从句倒装了',
        errorPoint: '漏掉了把 can 提到 you 之前。',
        reason: '记住部分倒装“主倒从不倒”原则：Only 修饰状语在句首时，只倒装主句！',
        difficulty: '进阶',
        judgeTrue: '“Not only did he finish his own task, but he also helped his deskmate.”中，Not only 放句首引起前一个分句部分倒装，后面分句保持正常语序。',
        judgeFalse: '“Only my deskmate knows the answer to this question.”中因为句首有 Only，所以必须写成 Only does my deskmate know.',
      },
      {
        title: '同位语从句 vs 定语从句辨析',
        stem: 'The news ______ our school robotics team won the national gold medal excited everyone.',
        correct: 'that',
        d1: 'which',
        d2: 'what',
        d3: 'where',
        analysis: '从句 "our school robotics team won the national gold medal" 成分完整（不缺主宾），用来具体解释抽象名词 news 的内容，属于同位语从句！引导同位语从句只起连接作用不作成分，只能用 that，不能用 which。',
        problemType: '把同位语从句误当作定语从句选 which',
        errorPoint: '看到抽象名词 news 就直接按照指物定语从句选了 which。',
        reason: '核心区别：定语从句关系词在从句中必充当主/宾/定/状；同位语从句 that 不充当任何成分，只说明内容。',
        difficulty: '压轴',
        blankStem: '填写正确引导词：I have no idea ______ he will arrive at the station tomorrow morning.（意为“什么时候”）',
        blankAnswers: ['when'],
        blankPlaceholder: '输入英文连接词',
      },
      {
        title: 'suggest“建议”与“暗示/表明”虚拟区分',
        stem: 'The pale look on his face suggested that he ______ ill, so we suggested that he ______ to the clinic at once.',
        correct: 'was; go',
        d1: 'be; went',
        d2: 'was; went',
        d3: 'be; go',
        analysis: '第一空 suggest 意为“表明、暗示”（事实），不用虚拟，按主句过去时用 was；第二空 suggest 意为“建议”，宾语从句必须用 (should) + 动词原形 go！',
        problemType: '一见到 suggest 就全部用虚拟语气',
        errorPoint: '未区分词义，第一空误填了原型 be。',
        reason: 'suggest(表明)/insist(坚持说客观事实) 用陈述语气；suggest(建议)/insist(坚决要求去做) 用 (should)+V原。',
        difficulty: '压轴',
      },
      {
        title: 'It is/was...that 强调句还原法',
        stem: 'It was in the small village ______ he spent his childhood ______ he learned the value of honesty.',
        correct: 'where; that',
        d1: 'that; where',
        d2: 'where; where',
        d3: 'that; that',
        analysis: '这是一个混合句型！先看最外层：去掉 "It was ... that" 后，In the small village ... he learned the value of honesty 依然完整，故第二空是强调句骨架词 that；而村子内部嵌套一个定语从句 he spent his childhood（缺地点状语），故第一空填 where！',
        problemType: '强调句与嵌套定语从句双重干扰',
        errorPoint: '分不清哪一个空属于强调句骨架、哪一个属于修饰名词的定语从句。',
        reason: '“去掉 It is/was 与 that 检验还原法”：先划出主干强调框架，再局部看名词后定语从句。',
        difficulty: '压轴',
      },
      {
        title: '与过去事实相反的虚拟语气',
        stem: 'If you had reviewed your mistake notebook yesterday, you ______ such a careless error in today’s quiz.',
        correct: 'wouldn’t have made',
        d1: 'wouldn’t make',
        d2: 'didn’t make',
        d3: 'won’t make',
        analysis: '从句 "had reviewed ... yesterday" 明确是与过去事实相反的虚拟条件；若主句同样指向过去（或刚才考试），用 would/could + have done；若明确写 today/now 则错综时间，此处 "had reviewed...yesterday" 且选项只有 wouldn’t have made 最严谨对应过去考试结果。',
        problemType: '虚拟语气三时态动词形态配对混乱',
        errorPoint: '混淆“与现在相反(would do)”与“与过去相反(would have done)”。',
        reason: '时间后退一格口诀：现在(did/were → would do)；过去(had done → would have done)。',
        difficulty: '进阶',
      },
    ],
    [
      '【高三语法压轴】',
      '【倒装与虚拟语气】',
      '【名词性从句辨析】',
      '【高考复合句精炼】',
      '【语篇逻辑句型】',
    ]
  );

  // ======================== 历史 4 节点 (649 题) ========================
  // 13. jun_his_dynasty (163 题)
  emitConceptBank(
    'jun_his_dynasty',
    'his_dyn',
    163,
    [
      {
        title: '秦朝郡县制与西周分封制对比',
        stem: '“天下共苦战斗不休，以有侯王。”基于这一认识，秦始皇在全国推广的地方行政制度及核心特征是？',
        correct: '郡县制；郡守县令由皇帝直接任免且不得世袭，强化了中央集权',
        d1: '分封制；将皇室子弟分封至各地做世袭诸侯',
        d2: '行省制；在全国设立十个行中书省',
        d3: '推恩令；允许诸侯王把封地分给所有儿子',
        analysis: '秦朝废分封、行郡县，实现了中央对地方的垂直管辖，官僚政治取代了血缘贵族政治。',
        problemType: '朝代制度对应错位',
        errorPoint: '将元朝行省制、西汉推恩令与秦朝郡县制混淆。',
        reason: '抓朝代坐标：西周(分封)、秦(郡县)、西汉(推恩令)、元(行省)。',
        difficulty: '基础',
        judgeTrue: '秦朝推行郡县制以后，地方长官均由朝廷任免调动，打破了按血缘世袭分封的政治传统。',
        judgeFalse: '元朝创立行省制度以前，秦始皇就已经在全国推行过行省制度。',
        blankStem: '中国古代官僚政治取代贵族政治、奠定两千多年地方行政基本格局的秦朝制度是______制。（填两字）',
        blankAnswers: ['郡县'],
        blankPlaceholder: '填写两字制度名',
      },
      {
        title: '隋唐三省六部制与科举创立',
        stem: '关于唐朝完善并盛行的“三省六部制”与“科举制”，下列史实表述完全严谨的一项是？',
        correct: '科举制正式创立于隋炀帝时期（设进士科），三省分工明确、相互牵制以削弱相权加强皇权',
        d1: '科举制由唐太宗最早创立，隋朝仍实行九品中正制',
        d2: '中书省负责执行政令，尚书省负责草拟诏书',
        d3: '三省六部制标志着我国君主专制达到历史顶峰',
        analysis: '科举制创立于隋朝(隋炀帝设进士科)；三省职能：中书草拟→门下审核→尚书执行(下设六部)；君主专制顶峰是清朝雍正设军机处。',
        problemType: '把隋朝创立误记成唐朝创立，或错记三省职权',
        errorPoint: '混淆“创立(隋)”与“完善(唐)”，或颠倒中书与尚书职能。',
        reason: '记忆三省流程：中书(起草) → 门下(封驳审议) → 尚书(执行政令)。',
        difficulty: '进阶',
      },
      {
        title: '元朝边疆管辖机构（西藏与台湾）',
        stem: '元朝时期，中央政府首次在中央设立专门机构直接管辖西藏地区，并在东南海域设立机构管辖澎湖与琉球（今台湾）。这两个机构分别是？',
        correct: '宣政院；澎湖巡检司',
        d1: '西域都护府；安西都护府',
        d2: '伊犁将军；台湾府',
        d3: '驻藏大臣；澎湖巡检司',
        analysis: '元朝设宣政院统领宗教与吐蕃(西藏)军政，西藏正式成为中央直接管辖的行政区；设澎湖巡检司管辖澎湖与琉球(台湾)。西域都护在西汉，驻藏大臣和台湾府在清朝。',
        problemType: '跨朝代边疆治理机构混记',
        errorPoint: '把清朝的“驻藏大臣/伊犁将军”安到元朝身上。',
        reason: '分朝代整理边疆线：汉(西域都护) → 唐(安西/北庭都护府) → 元(宣政院/澎湖巡检司) → 清(驻藏大臣/伊犁将军/台湾府)。',
        difficulty: '进阶',
      },
      {
        title: '明清君主专制强化的极点演变',
        stem: '清朝雍正帝时期为处理西北军务而设立的、标志中国封建君主专制制度达到顶峰的中枢机构是？',
        correct: '军机处',
        d1: '内阁',
        d2: '御史大夫',
        d3: '二府三司',
        analysis: '军机大臣跪受笔录、完全秉承皇帝旨意上传下达，无独立决策权，标志着君主专制达到顶峰。',
        problemType: '内阁（明）与军机处（清）朝代及定位混淆',
        errorPoint: '把明太祖废丞相后明成祖设的“内阁”误认为专制顶峰军机处。',
        reason: '秦三公九卿 → 唐三省六部 → 宋二府三司 → 明废丞相设内阁 → 清军机处（顶峰）。',
        difficulty: '基础',
        blankStem: '明朝废除丞相制度后，明成祖正式设立______协助皇帝处理政务；清朝雍正帝设立______标志着君主专制达到顶峰。（填后者三字机构名）',
        blankAnswers: ['军机处'],
        blankPlaceholder: '输入三字机构名称',
      },
      {
        title: '古代选官制度演变标准',
        stem: '从西汉察举制、魏晋九品中正制到隋唐科举制，中国古代选官制度选拔标准演变的总体趋势是？',
        correct: '由重品行门第逐渐转向重考试才学，扩大了统治基础与社会阶层流动',
        d1: '由公开考试逐渐退化为按血缘世袭',
        d2: '由只看财富转为只看身高体魄',
        d3: '科举制彻底消除了皇帝对官员的任免权',
        analysis: '察举重孝廉品德(易被大族操控) → 九品中正唯重门第(上品无寒门) → 科举制通过分科考试凭才学选官，促进公平与社会流动。',
        problemType: '忽略选官标准演进的主线脉络',
        errorPoint: '无法将制度名称与核心选拔标准（血缘/品德/门第/才学）精确配对。',
        reason: '用四关键词串联：世卿世禄(血缘)→察举(品行)→九品中正(门第)→科举(才学)。',
        difficulty: '基础',
      },
    ],
    [
      '【中国古代史专题】',
      '【制度演进对比】',
      '【时空坐标定位】',
      '【七年级历史精练】',
      '【中央集权主线】',
    ]
  );

  // 14. jun_his_modern (162 题)
  emitConceptBank(
    'jun_his_modern',
    'his_mod',
    162,
    [
      {
        title: '近代三大不平等条约阶段定位',
        stem: '允许日本在中国通商口岸开设工厂，标志着列强对华经济侵略从商品输出为主转为资本输出为主，并使中国半殖民地化程度大大加深的条约是？',
        correct: '1895年《马关条约》',
        d1: '1842年《南京条约》',
        d2: '1901年《辛丑条约》',
        d3: '1858年《天津条约》',
        analysis: '三大里程碑条约：《南京条约》(开始沦为半殖半封) → 《马关条约》(允许设厂，大大加深) → 《辛丑条约》(清政府保证严禁反帝，完全沦为半殖半封)。',
        problemType: '近代不平等条约影响程度记混',
        errorPoint: '混淆“开始沦为”“大大加深”与“完全沦为”三个节点。',
        reason: '把“时间 + 核心条款 + 阶段词”捆绑记忆：1842南京(割香港岛/开始) → 1895马关(设厂/大大加深) → 1901辛丑(洋人朝廷/完全沦为)。',
        difficulty: '基础',
        judgeTrue: '1901年《辛丑条约》中“清政府保证严禁人民参加各种形式的反帝活动”一条，最能说明清政府已完全沦为帝国主义统治中国的工具。',
        judgeFalse: '《南京条约》签订后，中国立即完全沦为了半殖民地半封建社会。',
        blankStem: '中国近代史上，标志着中国**开始**沦为半殖民地半封建社会的战争是______战争。（填两字名称）',
        blankAnswers: ['鸦片', '第一次鸦片'],
        blankPlaceholder: '输入战争名称',
      },
      {
        title: '近代化探索“器物—制度—思想”三阶',
        stem: '从洋务运动“师夷长技以自强”，到戊戌变法/辛亥革命，再到新文化运动高举“民主与科学”大旗，这一探索轨迹呈现出怎样的历史逻辑？',
        correct: '由学习西方军事器物技术，逐步深入到学习政治制度，再到变革思想文化，层层递进',
        d1: '先彻底改造民众思想文化，最后才开始引进西方机器工业',
        d2: '洋务运动已经彻底推翻了清朝两千多年的封建帝制',
        d3: '辛亥革命彻底完成了反帝反封建的民主革命任务',
        analysis: '洋务运动只学器物不改制度注定失败；戊戌/辛亥推进政治制度变革（辛亥推翻君主专制，但未改变社会性质）；新文化运动实现思想启蒙。',
        problemType: '对辛亥革命历史功绩与局限性把握失准',
        errorPoint: '误以为辛亥革命彻底消灭了封建制度或改变了半殖民地半封建社会性质。',
        reason: '精准表述：辛亥革命推翻了“清王朝统治和君主专制制度（帝制）”，而非全部封建社会残余。',
        difficulty: '进阶',
      },
      {
        title: '党史重大转折会议精确区分',
        stem: '挽救了党、挽救了红军、挽救了中国革命，在危急关头确立了以毛泽东为主要代表的马克思主义正确路线，成为中国共产党历史上生死攸关转折点的是？',
        correct: '1935年遵义会议',
        d1: '1921年中共一大',
        d2: '1927年八七会议',
        d3: '1978年十一届三中全会',
        analysis: '四大里程碑定位：中共一大(开天辟地，党成立) → 遵义会议(1935，幼年走向成熟，生死攸关转折) → 中共七大(确立毛泽东思想) → 十一届三中全会(1978，改革开放伟大转折)。',
        problemType: '两次“伟大转折”会议背景混记',
        errorPoint: '把革命时期的遵义会议与建设时期的十一届三中全会混为一谈。',
        reason: '先判年代与任务：长征途中救红军→遵义(1935)；停止阶级斗争为纲开启改革开放→十一届三中全会(1978)。',
        difficulty: '基础',
      },
      {
        title: '五四运动与新民主主义革命开端',
        stem: '之所以说 1919 年五四运动是中国旧民主主义革命走向新民主主义革命的转折点，最根本的历史依据是？',
        correct: '中国工人阶级作为独立的政治力量登上历史舞台，并开始传播马克思主义',
        d1: '北洋政府彻底废除了中国与列强的所有不平等条约',
        d2: '运动爆发的时间恰好在第一次世界大战结束前夕',
        d3: '资产阶级维新派首次提出建立君主立宪政体',
        analysis: '新旧民主主义革命的根本区别在于“领导阶级不同”：五四运动中工人阶级成为主力军，并促成马克思主义与中国工人运动结合。',
        problemType: '只看学生游行表面现象，忽略工人阶级决定性作用',
        errorPoint: '误以为五四运动只是青年学生爱国游行而未看到后期上海工人大罢工。',
        reason: '决定“新民主主义”性质的是无产阶级领导权。',
        difficulty: '进阶',
      },
      {
        title: '家庭联产承包责任制土地性质辨析',
        stem: '1978年后安徽凤阳小岗村率先实行的“大包干”（家庭联产承包责任制）之所以极大调动了农民生产积极性，是因为它？',
        correct: '在坚持土地社会主义公有制前提下，改变了农业经营方式，赋予农民生产经营与分配自主权',
        d1: '把农村土地重新变成农民私人永久买卖的私有财产',
        d2: '彻底废除了农村基层集体经济组织',
        d3: '直接由国家财政全额包揽农业亏损',
        analysis: '家庭联产承包责任制没有改变土地公有制性质（所有权归集体，承包经营权归农户），只是“所有权与经营权分离”！',
        problemType: '误以为包产到户改回了土地私有制',
        errorPoint: '把“土地私有(1950土改)”与“公有前提下承包经营(1978家庭联产)”混同。',
        reason: '新中国农村政策四步：1950土改(地主私→农民私) → 1953合作社(私→公) → 1958人民公社 → 1978家庭联产(坚持公有，改经营分配)。',
        difficulty: '进阶',
      },
    ],
    [
      '【中国近现代史】',
      '【救亡图存与改革】',
      '【历史转折点辨析】',
      '【八年级历史精练】',
      '【近现代时空线索】',
    ]
  );

  // 15. sen_his_evidence (162 题)
  emitConceptBank(
    'sen_his_evidence',
    'his_evd',
    162,
    [
      {
        title: '一手实物史料与二手文献信度排序',
        stem: '某历史研究小组探究“商朝后期王室政治与祭祀制度”，以下四项史料中具有最高直接实证价值（第一手史料）的是？',
        correct: '河南安阳殷墟考古出土的商王武丁时期刻辞甲骨',
        d1: '西汉司马迁撰写的《史记·殷本纪》',
        d2: '明代神魔小说《封神演义》中的朝歌描写',
        d3: '当代历史学者出版的《商代社会史讲义》',
        analysis: '殷墟甲骨文是商朝当时留存下来的第一手实物与文字遗存；《史记》距商朝近千年，属二手转述；小说经过大量艺术虚构，不能作为直接政制信史。',
        problemType: '迷信正史定论或文学作品，忽视实物一手史料',
        errorPoint: '把汉代的《史记》排在商朝当朝出土甲骨文前面。',
        reason: '史料实证原则：同时代实物/原始档案 > 后世正史转述 > 个人回忆/文学虚构，且讲求二重证据法（纸上之材料与地下之新材料互证）。',
        difficulty: '进阶',
        judgeTrue: '王国维提出的“二重证据法”，主张将地下考古发掘出土的实物文献与传世历史典籍相互印证，大大提升了古史研究的可信度。',
        judgeFalse: '文学作品如《水浒传》《红楼梦》没有任何历史研究价值，历史学研究应当完全排斥一切文学材料。',
      },
      {
        title: '文学艺术作品的史料辨析边界',
        stem: '北宋张择端的风俗画《清明上河图》常被用于研究宋代社会史。对待此类图像艺术史料的科学态度是？',
        correct: '可直观反映当时汴京商业市井与交通风貌，但存在画家审美取舍，仍需结合宋代文献档案交叉互证',
        d1: '画作里的每一家店铺招牌都可以当作绝对准确的统计数字使用',
        d2: '因为画作属于艺术创作，所以对宋代城市生活完全没有参考价值',
        d3: '凭借此画即可单独证明唐代长安也实行完全一样的坊市制度',
        analysis: '图像史料能提供生动形象的侧影，但存在主观美化或局部选取局限，必须“孤证不立，多重互证”。',
        problemType: '对待图像/文学史料走向“全盘尽信”或“完全否定”两极端',
        errorPoint: '忽略艺术再现的主观滤镜或全盘抹杀其风俗价值。',
        reason: '艺术史料观：有价值、有局限、需互证。',
        difficulty: '进阶',
      },
      {
        title: '新航路开辟与“价格革命”逻辑',
        stem: '16世纪新航路开辟后，大量美洲金银源源不断涌入欧洲，引起欧洲物价飞涨。这一现象对西欧社会转型的深远影响是？',
        correct: '引起“价格革命”，削弱了依靠固定货币地租的封建贵族实力，壮大了新兴工商业资产阶级',
        d1: '导致欧洲黄金严重贬值，迫使西方放弃海外殖民贸易',
        d2: '使依靠固定工资生活的欧洲手工业工人生活水平大幅提升',
        d3: '直接阻止了欧洲资本主义手工工场的发展',
        analysis: '商业革命指贸易规模扩大、中心由地中海转向大西洋；价格革命指金银贬值、物价飞涨，收取固定地租的封建领主破产，从事商品生产销售的新兴资产阶级获利！',
        problemType: '混淆“商业革命”与“价格革命”具体内涵',
        errorPoint: '分不清谁在物价通胀中受损（固定地租封建主与劳动者）、谁在其中获益（工商业资产阶级）。',
        reason: '抓货币购买力逻辑：通货膨胀利好商品卖家（资产阶级），冲击固定货币收入者（封建主）。',
        difficulty: '压轴',
        blankStem: '新航路开辟后，大量贵金属流入导致欧洲金银贬值、物价猛涨并加速西欧封建制度解体，史称“______革命”。（填两字）',
        blankAnswers: ['价格'],
        blankPlaceholder: '输入两字术语',
      },
      {
        title: '历史解释“以材料为准”防错策略',
        stem: '在做材料型历史选择题时，某个选项“在历史上本身确实发生过，但题干引用的这段材料里完全没有涉及”，应该如何选择？',
        correct: '不能选，因为历史解释题必须严格遵循“论从史出，选项须由本材料推论得出”',
        d1: '只要史实本身正确就可以直接秒选',
        d2: '优先选择时间最晚发生的那个正确史实',
        d3: '直接跳过材料内容，全凭课本记忆选最熟悉的一项',
        analysis: '高考历史材料题两大经典错项陷阱：①史实错误；②史实正确但材料未体现（过度推断/脱离材料）。',
        problemType: '用背诵的教材结论替代材料主旨推理',
        errorPoint: '看到教材原话就直接勾选，未检验题干材料到底在强调哪个因果片段。',
        reason: '审题口诀：先读材料抓主旨时限，再看选项是否“材料能支撑”。',
        difficulty: '基础',
      },
      {
        title: '唯物史观生产力与生产关系',
        stem: '战国时期铁犁牛耕推广后，井田制逐渐瓦解，各国纷纷变法确立土地私有制与新赋税制度。这深刻体现了唯物史观的哪一基本原理？',
        correct: '生产力的发展决定了生产关系与上层建筑的变革',
        d1: '统治者的个人爱好决定社会经济形态',
        d2: '上层建筑一成不变，不受经济基础影响',
        d3: '土地制度变革完全先于生产工具革新发生',
        analysis: '铁农具和牛耕属于“生产力”跃升，由此催生私田开垦与商鞅变法“废井田、开阡陌”（生产关系与上层建筑调整）。',
        problemType: '生产力与生产关系因果顺序颠倒',
        errorPoint: '把变法法令当成起因，忽略了铁犁牛耕才是引发社会大变革的根本动力。',
        reason: '政治经济史大跨度分析优先抓根本原因：生产力决定生产关系，经济基础决定上层建筑。',
        difficulty: '进阶',
      },
    ],
    [
      '【高中历史核心素养】',
      '【史料实证与唯物史观】',
      '【二重证据与史论】',
      '【全球史观精练】',
      '【高考历史素养练】',
    ]
  );

  // 16. sen_his_econ (162 题)
  emitConceptBank(
    'sen_his_econ',
    'his_ecn',
    162,
    [
      {
        title: '两次工业革命主导能源与组织形式',
        stem: '下列关于第一次工业革命与第二次工业革命差异的表述，科学准确的是？',
        correct: '第一次以蒸汽机和煤炭为主、工厂制兴起；第二次以电力、内燃机和石油为主、科学与技术紧密结合并产生垄断组织',
        d1: '第一次工业革命由德国和美国率先引领，科学与技术完美结合',
        d2: '第二次工业革命仍完全依靠工匠经验摸索，与科学理论无关',
        d3: '两次工业革命都导致了人类全面进入信息网络时代',
        analysis: '一工(18世纪60年代始于英国)：蒸汽动力、纺织煤炭、工匠经验、轻工业、工厂制。二工(19世纪70年代多国并进以美德领先)：电力内燃机、重化工业、科学理论指导技术突破、垄断组织。',
        problemType: '两次工业革命关键特征混淆',
        errorPoint: '将“科学与技术紧密结合”“重化工业”“垄断组织”误安到第一次工业革命身上。',
        reason: '对照两张表：动力(蒸汽 vs 电/内燃)、领先国(英一枝独秀 vs 美德多点开花)、组织(工厂 vs 垄断大企业)。',
        difficulty: '基础',
        judgeTrue: '第二次工业革命中，电磁学、化学等基础科学理论直接转化为电机、内燃机与合成材料等工业突破，显著区别于第一次工业革命主要依靠工匠实践经验的特点。',
        judgeFalse: '第一次工业革命期间，内燃机、飞机和汽车就已经在欧美城市大批量投入日常使用。',
      },
      {
        title: '罗斯福新政本质与历史借鉴',
        stem: '1933年美国实施罗斯福新政，通过《全国工业复兴法》《社会保障法》及以工代赈等措施成功缓解危机。其核心实质在于？',
        correct: '在维护资本主义私有制前提下，加强国家对经济的全面干预，调整生产关系',
        d1: '彻底废除美国资本主义私有制，建立高度集中的计划经济',
        d2: '延续传统自由放任政策，完全不让政府插手市场事务',
        d3: '通过对外发动世界大战转移全部国内经济危机',
        analysis: '罗斯福新政开创了国家干预经济（国家垄断资本主义）新模式，但其根本目的和制度边界仍是维护资本主义制度与资产阶级利益，并未改变私有制本质。',
        problemType: '误将罗斯福新政等同于实行社会主义公有制',
        errorPoint: '看到《工业复兴法》调节生产与社会保障，误以为改变了资本主义根本制度。',
        reason: '所有改革辨析先问：改变的是“具体政策运行机制”，还是“根本社会制度”？',
        difficulty: '进阶',
        blankStem: '1921年苏俄开始实施利用市场和商品货币关系恢复经济的______经济政策；1933年美国推行加强国家干预的罗斯福新政。（填单个汉字）',
        blankAnswers: ['新'],
        blankPlaceholder: '输入单个汉字',
      },
      {
        title: '苏俄新经济政策 vs 斯大林模式',
        stem: '1921年列宁推行新经济政策，用固定粮食税取代战时共产主义的余粮收集制，并允许部分私人小企业存在。这说明新经济政策的特点是？',
        correct: '利用商品、市场与货币关系调节生产，探索向社会主义过渡的正确道路',
        d1: '用行政指令彻底取缔自由贸易和货币流通',
        d2: '全面实行农业全盘集体化并优先高速发展重工业',
        d3: '放弃无产阶级国家对命脉经济的领导权',
        analysis: '新经济政策最大亮点是在无产阶级掌握经济命脉前提下，借用市场与商品规律发展经济；而高度集中排斥市场的计划体制是后来的苏联(斯大林)模式。',
        problemType: '战时共产主义、新经济政策与苏联模式混为一谈',
        errorPoint: '把“余粮收集制/排斥市场”误记成新经济政策内容。',
        reason: '区分苏俄三阶段：战时共产(集权配给战时应急) → 新经济政策(粮食税+利用市场) → 斯大林模式(高度集中计划+优先重工业+集体农庄)。',
        difficulty: '进阶',
      },
      {
        title: '鸦片战争后中国自然经济解体程度',
        stem: '史学界认为鸦片战争后中国传统自然经济“开始解体”，其最直接的表现和准确程度是？',
        correct: '洋纱洋布冲击导致“纺”与“织”分离、“耕”与“织”分离，但自然经济在广大农村仍长期占主导地位',
        d1: '到19世纪60年代，中国农村已经彻底消失了男耕女织的自给经济',
        d2: '中国民族资本主义迅速取代农业成为国民经济第一大支柱',
        d3: '清政府主动下令废除小农经济转而全力发展海上贸易',
        analysis: '注意程度词：“开始解体”不等于“彻底瓦解”！直到新中国土地改革与社会主义改造前，自然经济在广袤农村一直保有极强惯性。',
        problemType: '将“开始解体”绝对化为“彻底瓦解”',
        errorPoint: '忽略程度词，选了“传统小农经济彻底退出历史舞台”的过头表述。',
        reason: '史实程度核查：区分“萌芽/开始出现”与“占据主导/彻底消失”。',
        difficulty: '进阶',
      },
      {
        title: '“计划与市场都是经济手段”的宏观认识',
        stem: '纵观20世纪苏俄新经济政策、美国罗斯福新政与中国建立社会主义市场经济体制，三次重大改革共同印证了？',
        correct: '计划与市场不是区分社会制度的本质标志，各国应根据国情动态协调“有形之手”与“无形之手”',
        d1: '市场经济只适用于资本主义，社会主义绝对不能有市场',
        d2: '只要实行完全自由放任不加监管，经济危机永远不会爆发',
        d3: '经济发展模式一经确立就应当僵化不变、永不调整',
        analysis: '邓小平1992年南方谈话深刻指出“计划多一点还是市场多一点，不是社会主义与资本主义的本质区别”，三次大调整均验证了制度创新与工具协同的重要性。',
        problemType: '把经济调节手段与社会根本性质绑定死',
        errorPoint: '用教条思维割裂市场机制与宏观调控。',
        reason: '跨史观打通政治经济：手段可互鉴，国情定配合。',
        difficulty: '基础',
      },
    ],
    [
      '【中外经济史专题】',
      '【工业化与体制创新】',
      '【经济政策对比】',
      '【高二历史进阶】',
      '【现代经济演进】',
    ]
  );

  // ======================== 地理 4 节点 (649 题) ========================
  // 17. jun_geo_coord (163 题) — 含真实地方时计算、等高线陡崖公式计算、气候特征判断
  const geoClimates = [
    {
      name: '地中海气候',
      feat: '夏季炎热干燥、冬季温和多雨（雨热不同期）',
      loc: '南北纬 30°—40° 大陆西岸',
      wrong: '热带雨林气候',
    },
    {
      name: '温带海洋性气候',
      feat: '全年温和湿润，各月降水均匀且气温年较差小',
      loc: '南北纬 40°—60° 大陆西岸',
      wrong: '温带季风气候',
    },
    {
      name: '热带季风气候',
      feat: '全年高温，分明显的旱雨两季（夏季盛行西南风降水集中）',
      loc: '亚洲中南半岛与印度半岛',
      wrong: '温带大陆性气候',
    },
    {
      name: '亚热带季风气候',
      feat: '夏季高温多雨、冬季温和少雨（最冷月均温在 0℃ 以上）',
      loc: '南北纬 25°—35° 大陆东岸（如我国南方地区）',
      wrong: '地中海气候',
    },
    {
      name: '温带季风气候',
      feat: '夏季高温多雨、冬季寒冷干燥（最冷月均温在 0℃ 以下）',
      loc: '我国秦岭—淮河以北的北方地区',
      wrong: '热带草原气候',
    },
  ];

  for (let i = 0; i < 163; i++) {
    const mode = i % 4;
    if (mode === 0) {
      // 真算地方时 / 时差：经度差 15°*k (k = 1..6), 东加西减
      const baseHour = 7 + (i % 6); // 7..12
      const diffHours = 1 + (i % 5); // 1..5
      const goEast = i % 2 === 0;
      const baseLon = 90 + (i % 4) * 5; // 90..105°E
      const targetLon = goEast ? baseLon + diffHours * 15 : baseLon - diffHours * 15;
      const targetHour = goEast ? baseHour + diffHours : baseHour - diffHours;
      const ansStr = `${String(targetHour).padStart(2, '0')}:00`;
      const wrongDirHour = goEast ? baseHour - diffHours : baseHour + diffHours;
      const wrongDirStr = `${String(wrongDirHour).padStart(2, '0')}:00`;
      const stem = `当 ${baseLon}°E 的地方时为 ${String(baseHour).padStart(2, '0')}:00 时，位于 ${targetLon}°E 的城市地方时是多少？（按 HH:MM 格式填写，如 ${ansStr}）`;

      if (i % 8 === 0) {
        out.push(
          buildBlank(
            nextId('geo_coord'),
            'jun_geo_coord',
            `经度时差计算填空（#${i + 1}）`,
            stem,
            [ansStr, `${targetHour}:00`, `${targetHour}点`, `${targetHour}`],
            `输入时间，如 ${ansStr}`,
            '基础',
            `经度每隔 15° 地方时相差 1 小时，遵循“东加西减”。两地经度差 |${targetLon}° - ${baseLon}°| = ${diffHours * 15}°，即相差 ${diffHours} 小时；${targetLon}°E 位于 ${baseLon}°E 以${goEast ? '东（加）' : '西（减）'}，故地方时为 ${baseHour}:00 ${goEast ? '+' : '-'} ${diffHours}h = ${ansStr}。`,
            '东加西减方向记反或每度4分钟换算失误',
            `易把方向加减写反得到 ${wrongDirStr}，或误把 15° 当成 15 分钟。`,
            '地球自西向东自转，东边时刻永远比西边早（数值更大），牢记 15°=1 小时、1°=4 分钟。'
          )
        );
      } else {
        const { options, correctIndex } = uniq4Options(
          ansStr,
          wrongDirStr,
          `${String(targetHour + 1).padStart(2, '0')}:00`,
          `${String(baseHour).padStart(2, '0')}:${String(diffHours * 15).padStart(2, '0')}`,
          i
        );
        out.push(
          buildChoice(
            nextId('geo_coord'),
            'jun_geo_coord',
            `经度差与地方时换算（#${i + 1}）`,
            `已知 ${baseLon}°E 此时地方时为 ${String(baseHour).padStart(2, '0')}:00，则 ${targetLon}°E 的地方时为？`,
            options,
            correctIndex,
            '基础',
            `两地经度差 ${diffHours * 15}° ⇒ 时差 ${diffHours} 小时；${targetLon}°E 在${goEast ? '东' : '西'}侧，按“东加西减”得 ${ansStr}。`,
            '地方时东加西减方向错误',
            `容易错算为反方向 ${wrongDirStr} 或将经度数直接当作分钟。`,
            '记住东边先见日出，数值越大表示时刻越早（东加西减）。'
          )
        );
      }
    } else if (mode === 1) {
      // 真算陡崖相对高度 (n-1)d <= ΔH < (n+1)d
      const n = 2 + (i % 3); // 2, 3, 4 条重合
      const d = [20, 50, 100][i % 3];
      const low = (n - 1) * d;
      const high = (n + 1) * d;
      const validVal = low + d / 2;
      const ansRange = `${low} 米 ≤ ΔH < ${high} 米`;
      const { options, correctIndex } = uniq4Options(
        ansRange,
        `${low - d} 米 ≤ ΔH < ${high} 米`,
        `${low} 米 ≤ ΔH < ${high - d} 米`,
        `ΔH 一定等于 ${n * d} 米`,
        i
      );
      out.push(
        buildChoice(
          nextId('geo_coord'),
          'jun_geo_coord',
          `等高线陡崖相对高度公式（#${i + 1}）`,
          `在等高距为 ${d} 米的等高线地形图上，某处陡崖有 ${n} 条等高线重合，该陡崖相对高度 ΔH 的取值范围（或可能值 ${validVal}m 所在区间）是？`,
          options,
          correctIndex,
          '进阶',
          `陡崖相对高度公式为 (n - 1)d ≤ ΔH < (n + 1)d。代入 n = ${n}, d = ${d}，得 (${n}-1)×${d} ≤ ΔH < (${n}+1)×${d}，即 ${ansRange}。`,
          '陡崖高度公式界限或等号错记',
          `容易把 (n-1)d 误记成 n·d，或把右侧严格小于号写成固定值。`,
          '掌握不等式推导模型：崖顶最大逼近上条线，崖底最小逼近下条线，故范围是 (n-1)d 到 (n+1)d。'
        )
      );
    } else if (mode === 2) {
      // 气候特征与分布辨析
      const cl = geoClimates[i % geoClimates.length];
      const { options, correctIndex } = uniq4Options(
        cl.name,
        cl.wrong,
        geoClimates[(i + 1) % geoClimates.length].name,
        geoClimates[(i + 2) % geoClimates.length].name,
        i
      );
      out.push(
        buildChoice(
          nextId('geo_coord'),
          'jun_geo_coord',
          `世界气候类型特征判定（#${i + 1}）`,
          `某地位于${cl.loc}，气候监测资料显示其“${cl.feat}”。该地所属气候类型是？`,
          options,
          correctIndex,
          '基础',
          `依据“以温定带，以水定型”及典型分布区特征，“${cl.feat}”正是${cl.name}的典型名片。`,
          '气候气温降水柱状特征对应混淆',
          `忽略最冷月 0℃/15℃ 界限及冬雨型/年雨型/夏雨型降水差异。`,
          '先看最冷月均温定温度带，再看降水季节分配定雨型（地中海唯一冬雨型）。'
        )
      );
    } else {
      // 东西半球与等高线凸向判断
      const lon = 15 + (i % 15) * 10; // 15..155
      const isEastHemi = i % 2 === 0;
      if (isEastHemi) {
        const testLon = 15 + (i % 4) * 1; // 15°W..18°W 仍属东半球！
        out.push(
          buildJudge(
            nextId('geo_coord'),
            'jun_geo_coord',
            `东西半球分界线辨析（#${i + 1}）`,
            `判断题：位于西经 ${testLon}°W 的地理点，虽然标着西经“W”，但按国际划分标准依然属于“东半球”。`,
            true,
            '进阶',
            `该说法正确！东西半球的分界线是 20°W 和 160°E，而不是 0° 和 180°。20°W 向东到 0° 再到 160°E 均属东半球，因此 ${testLon}°W（< 20°W）位于东半球！`,
            '把 0° 经线误当作东西半球分界线',
            `看到西经“W”便立刻判成西半球，忘记西经 0°~20° 落在东半球范围内。`,
            '东半球口诀：“大大西、小小东”（西经小于20°W、东经小于160°E在东半球）。'
          )
        );
      } else {
        out.push(
          buildJudge(
            nextId('geo_coord'),
            'jun_geo_coord',
            `等高线山谷与河流流向判断（#${i + 1}）`,
            `判断题：在等高线地形图中，等高线向海拔“低处”凸出的部位（海拔约 ${lon * 5} 米段）是山谷，容易发育成常年河流。`,
            false,
            '基础',
            `该说法错误！等高线遵循“凸高为谷，凸低为脊”。向低处凸出是山脊（分水岭），无法汇水成河；只有向高处凸出才是山谷（集水线），才能发育河流！`,
            '“凸高为谷、凸低为脊”记反',
            `把向低处凸出误记成山谷。`,
            '记住：中间海拔比两侧低才能聚水（谷），画出水平切线比较中间点与两侧点海拔高度最稳妥。'
          )
        );
      }
    }
  }

  // 18. jun_geo_china (162 题)
  emitConceptBank(
    'jun_geo_china',
    'geo_chn',
    162,
    [
      {
        title: '秦岭—淮河一线多重地理分界意义',
        stem: '下列关于我国“秦岭—淮河”重要地理分界线的描述，不准确的是哪一项？',
        correct: '是我国半干旱区与干旱区的分界线，也是季风区与非季风区分界线',
        d1: '大致与我国 1 月 0℃ 等温线吻合（冬季河流有无结冰期分界）',
        d2: '大致与 800 毫米年等降水量线吻合（湿润区与半湿润区分界）',
        d3: '是我国南方水田农业与北方旱地农业的重要分界',
        analysis: '秦岭—淮河是湿润与半湿润区（800mm）、1月0℃、暖温带与亚热带分界；半干旱与干旱区分界大致为200mm线，季风区与非季风区分界大致是大兴安岭—阴山—贺兰山—巴颜喀拉山—冈底斯山。',
        problemType: '把 400mm/季风区分界线混入秦岭—淮河意义',
        errorPoint: '未准确记住 800mm、400mm、200mm 三条重要等降水量线地理坐标。',
        reason: '背熟三线：800mm(秦淮/湿润半湿润)；400mm(半湿润半干旱/农耕畜牧)；200mm(半干旱干旱)。',
        difficulty: '基础',
        judgeTrue: '秦岭—淮河一线以北地区冬季 1 月平均气温通常低于 0℃，河流普遍有结冰期，耕地以旱地为主。',
        judgeFalse: '秦岭—淮河一线是我国地势第一、二级阶梯的分界线。',
        blankStem: '我国秦岭—淮河一线大致与______毫米年等降水量线吻合。（填整数数字）',
        blankAnswers: ['800', '800mm', '800毫米'],
        blankPlaceholder: '输入毫米数值',
      },
      {
        title: '黄河“地上河”成因与根本治理',
        stem: '黄河下游开封一带形成举世闻名的“地上河”，容易决口泛滥。治黄的**根本**措施在于？',
        correct: '在中游黄土高原大力开展植树造林、打坝淤地等水土保持工作',
        d1: '只在下游不断加高加厚堤坝即可一劳永逸',
        d2: '在上游源头青藏高原全部截断水流',
        d3: '把黄河下游改道流向塔里木盆地',
        analysis: '下游地上河的泥沙 90% 源自中游黄土高原水土流失，因此“治黄的关键在治沙，根本在中游黄土高原水土保持”，下游加固堤防属于治标辅佐。',
        problemType: '治标措施（下游筑堤）与治本措施（中游治沙）混淆',
        errorPoint: '只看到隐患在下游便认为根本办法只在下游修大坝。',
        reason: '分析河流问题分三段找病因：上游(水能/凌汛/荒漠化)、中游(水土流失泥沙)、下游(地上河/洪涝航运)。',
        difficulty: '基础',
      },
      {
        title: '我国水资源时空分布与工程措施',
        stem: '为解决我国水资源“南丰北缺”空间分布不均和“夏秋多、冬春少”时间分配不均的问题，对应的工程措施分别是？',
        correct: '跨流域调水（如南水北调）；修建水库（丰水期蓄水、枯水期放水）',
        d1: '均靠修建水库；均靠跨流域调水',
        d2: '全部抽取深层地下水；在南方大面积铺设防水布',
        d3: '人工降雨解决空间不均；南水北调解决季节不均',
        analysis: '空间调剂靠“跨流域调水”（调水路），时间季节调剂靠“修建水库”（蓄洪补枯），两者对应绝不能弄反！',
        problemType: '修建水库与跨流域调水解决对象混淆',
        errorPoint: '将“空间分布不均”与“修水库”错配，或将“时间不均”与“南水北调”错配。',
        reason: '口诀：时间不均修水库（蓄夏补冬），空间不均跨调水（调南补北）。',
        difficulty: '基础',
      },
      {
        title: '地势三级阶梯界线山脉记忆',
        stem: '我国地势西高东低、呈三级阶梯状分布。第二级阶梯与第三级阶梯的分界线山脉自北向南依次是？',
        correct: '大兴安岭—太行山—巫山—雪峰山',
        d1: '昆仑山—祁连山—横断山脉',
        d2: '天山—阴山—燕山—南岭',
        d3: '秦岭—大别山—武夷山',
        analysis: '一二阶梯界线：昆仑山—祁连山—横断山脉；二三阶梯界线：大兴安岭—太行山—巫山—雪峰山。阶梯交界处落差大，水能资源极其丰富（如三峡）。',
        problemType: '一二阶与二三阶界线山脉混淆',
        errorPoint: '将“昆仑—祁连—横断”选成了二三阶梯界线。',
        reason: '一二阶梯围绕青藏高原（昆祁横），二三阶梯东接三大平原（大太巫雪）。',
        difficulty: '基础',
      },
      {
        title: '华北平原春旱的气候与农业叠加原因',
        stem: '华北平原在每年春季（3—5月）往往出现严重的“春旱”，而夏初（6月）华南江淮却出现梅雨。华北春旱除降水量少外，还叠加了什么重要人文与自然原因？',
        correct: '春季气温回升快、大风多蒸发旺盛，且正值冬小麦返青生长需水量极大',
        d1: '春季华北平原河流全面结冰无法取水',
        d2: '春季台风频繁登陆华北吹干了土壤',
        d3: '当地居民冬季将全部河水都用来发电消耗了',
        analysis: '3—5月夏季风尚停留在华南，华北雨季未到；同时春温剧升蒸发大，冬小麦返青需灌溉，工农业人口用水高度集中。',
        problemType: '分析区域气象灾害时只看降水不看蒸发与农事需水',
        errorPoint: '忽略“气温回升蒸发旺”及“冬小麦返青期农业用水高峰”。',
        reason: '分析干旱缺水通用两维框架：来水少（降水/径流） + 去水/用水多（蒸发+工农业人口）。',
        difficulty: '进阶',
      },
    ],
    [
      '【中国地理精练】',
      '【河流水文与阶梯】',
      '【区域分界线巩固】',
      '【八年级地理诊断】',
      '【中国资源与气候】',
    ]
  );

  // 19. sen_geo_earth (162 题) — 真实太阳高度角公式 H = 90° - |φ - δ| 与日出日落时间计算
  for (let i = 0; i < 162; i++) {
    const mode = i % 3;
    if (mode === 0) {
      // 真算正午太阳高度角 H = 90 - |phi - delta|
      const phi = 20 + (i % 9) * 5; // 北纬 20°N ~ 60°N
      const subsolarCases = [
        { season: '春分日或秋分日', delta: 0, label: '赤道（0°）' },
        { season: '夏至日', delta: 23.5, label: '北回归线（23.5°N）' },
        { season: '冬至日', delta: -23.5, label: '南回归线（23.5°S）' },
      ];
      const sc = subsolarCases[i % 3];
      const H = 90 - Math.abs(phi - sc.delta);
      const wrongSameAdd = 90 - Math.abs(phi + sc.delta);
      const ansStr = `${H}°`;
      const wrongStr1 = `${wrongSameAdd}°`;
      const wrongStr2 = `${Math.abs(phi - sc.delta)}°`;
      const wrongStr3 = `${90 - phi}°`;

      if (i % 6 === 0) {
        out.push(
          buildBlank(
            nextId('geo_earth'),
            'sen_geo_earth',
            `正午太阳高度角定量计算（#${i + 1}）`,
            `${sc.season}时太阳直射${sc.label}。位于北纬 ${phi}°N 某城市此日的正午太阳高度角 H 是多少度？（只填数值，有小数保留 .5）`,
            [`${H}`, `${H}°`],
            `输入度数，如 ${H}`,
            '进阶',
            `正午太阳高度公式：H = 90° - |φ - δ|（同半球纬度相减，异半球纬度相加）。本题 φ = ${phi}°N，δ = ${sc.delta >= 0 ? `${sc.delta}°N` : `${-sc.delta}°S`}，纬度差为 |${phi} - (${sc.delta})| = ${Math.abs(phi - sc.delta)}°，故 H = 90° - ${Math.abs(phi - sc.delta)}° = ${H}°。`,
            '南北半球直射点纬度差加减弄反',
            `容易在异半球（如冬至日南回归线）时把“相加”错算成“相减”，或忘记用 90° 去减。`,
            '°',
            'sen_math_trig'
          )
        );
      } else {
        const { options, correctIndex } = uniq4Options(
          ansStr,
          wrongStr1 === ansStr ? `${H + 10}°` : wrongStr1,
          wrongStr2,
          wrongStr3 === ansStr ? `${H - 10}°` : wrongStr3,
          i
        );
        out.push(
          buildChoice(
            nextId('geo_earth'),
            'sen_geo_earth',
            `正午太阳高度角计算（#${i + 1}）`,
            `${sc.season}太阳直射${sc.label}，则 ${phi}°N 处的正午太阳高度角为？`,
            options,
            correctIndex,
            '进阶',
            `由 H = 90° - 纬度差得：H = 90° - |${phi}° - (${sc.delta}°)| = ${H}°。`,
            '太阳高度角公式“同减异加”应用失误',
            `在异半球冬至日易错用 ${phi} - 23.5，或在余角中把纬度差直接当太阳高度。`,
            '画地球侧视简图：正午太阳高度是当地地平面与直射光线夹角，永远是 90° 减去当地与直射点的球面纬度差。'
          )
        );
      }
    } else if (mode === 1) {
      // 真算昼长与日出日落：日出 = 12 - 昼长/2，日落 = 12 + 昼长/2
      const halfDay = 4 + (i % 5); // 4..8 小时（对应昼长 8..16 小时）
      const dayLen = halfDay * 2;
      const sunrise = 12 - halfDay;
      const sunset = 12 + halfDay;
      const sunriseStr = `${String(sunrise).padStart(2, '0')}:00`;
      const sunsetStr = `${String(sunset).padStart(2, '0')}:00`;
      if (i % 2 === 0) {
        const { options, correctIndex } = uniq4Options(
          sunriseStr,
          sunsetStr,
          `${String(12 - dayLen > 0 ? 12 - dayLen : 2).padStart(2, '0')}:00`,
          `${String(sunrise + 1).padStart(2, '0')}:00`,
          i
        );
        out.push(
          buildChoice(
            nextId('geo_earth'),
            'sen_geo_earth',
            `昼长与日出地方时推算（#${i + 1}）`,
            `若某地该日昼长为 ${dayLen} 小时，则该地当天的日出地方时与日落地方时中的“日出时刻”应为？`,
            options,
            correctIndex,
            '基础',
            `当地正午太阳最高为地方时 12:00（白昼中点），因此日出地方时 = 12 - 昼长/2 = 12 - ${halfDay} = ${sunriseStr}（日落为 ${sunsetStr}）。`,
            '忘记将昼长除以 2 再加减 12:00',
            `直接用 12 减整段昼长，或日出日落互换。`,
            '正午 12:00 永远平分白昼，上午下午对称相等。'
          )
        );
      } else {
        out.push(
          buildBlank(
            nextId('geo_earth'),
            'sen_geo_earth',
            `日出时间反推昼长（#${i + 1}）`,
            `测得某地今日地方时 ${sunriseStr} 日出（忽略大气折射），则该地今天的白昼总时长为多少小时？`,
            [`${dayLen}`, `${dayLen}小时`, `${dayLen}h`],
            `输入小时整数，如 ${dayLen}`,
            '基础',
            `上午时长为 12 - ${sunrise} = ${halfDay} 小时，上下午对称，故昼长 = 2 × (12 - ${sunrise}) = ${dayLen} 小时。`,
            '漏乘 2 只算了上午半天时长',
            `直接填了 ${halfDay} 小时，忘记日落还有同样长的下午。`,
            '小时'
          )
        );
      }
    } else {
      // 太阳视运动、晨昏线、两条日界线规则
      const earthRuleSeeds: ConceptRuleSeed[] = [
        {
          title: '北半球夏半年太阳日出日落方位',
          stem: '在夏至日（太阳直射北回归线），我国北京（40°N）的日出与日落方位分别是？',
          correct: '东北升起，西北落下',
          d1: '正东升起，正西落下',
          d2: '东南升起，西南落下',
          d3: '正北升起，正南落下',
          analysis: '规律（除极昼极夜区外全球适用）：太阳直射北半球(夏半年)，全球均“东北升、西北落”；直射南半球(冬半年)均“东南升、西南落”；春秋分正东升、正西落！',
          problemType: '混淆夏半年与冬半年日出方位',
          errorPoint: '受“太阳从东方升起”习惯影响误选正东正西，或与南半球冬至日方位搞反。',
          reason: '记住“太阳直射点在北就偏北（东北升西北落），在南就偏南（东南升西南落）”。',
          difficulty: '进阶',
        },
        {
          title: '两条日界线日期占比计算',
          stem: '当 0° 经线（中时区中央经线）地方时恰好为 0:00 时，全球处于“新的一天（今日）”的经度范围占全球总面积的几分之几？',
          correct: '1/2（即 180° / 360°）',
          d1: '1/4',
          d2: '2/3',
          d3: '全部（100%）',
          analysis: '今日范围是从自然日界线（0:00 经线）向东到人为日界线（180° 经线）。当 0° 经线为 0:00 时，向东到 180°E 跨 180°，恰占全球 180/360 = 1/2！',
          problemType: '日期分界线方向搞反（向西数而非向东数）',
          errorPoint: '分不清 0:00 经线向东到 180° 是今天，向西到 180° 是昨天。',
          reason: '公式：今日占比 = 180° 经线的地方时 / 24h（当 0° 为 0:00 时，180° 为 12:00，占比 12/24 = 1/2）。',
          difficulty: '压轴',
        },
        {
          title: '楼间距与正午太阳高度角三角应用',
          stem: '为保证我国北方住宅区一楼南窗在全年都能获得阳光照射，规划最小楼间距 L 时应依据哪一天的正午太阳高度角 H 来计算（L ≥ h / tanH）？',
          correct: '冬至日（该日正午太阳高度角全年最小，影长最长）',
          d1: '夏至日（该日太阳高度角最大）',
          d2: '春分日（全球昼夜平分）',
          d3: '秋分日（正午影长中等）',
          analysis: '北回归线以北地区，冬至日太阳直射南回归线，正午太阳高度 H 全年最小，楼影最长，只要冬至日不遮挡，全年都不会被遮挡！',
          problemType: '极值规划误选影长最短的夏至日',
          errorPoint: '审题不清，把楼影最短与最长场景搞反。',
          reason: '极值安全设计必须按最不利情况（H 最小 ⇒ 影长 L = h·cotH 最大）取值。',
          difficulty: '进阶',
          rootCauseNodeId: 'sen_math_trig',
        },
      ];
      const s = earthRuleSeeds[i % earthRuleSeeds.length];
      const { options, correctIndex } = uniq4Options(s.correct, s.d1, s.d2, s.d3, i);
      out.push(
        buildChoice(
          nextId('geo_earth'),
          'sen_geo_earth',
          `${s.title}（#${i + 1}）`,
          s.stem,
          options,
          correctIndex,
          s.difficulty,
          s.analysis,
          s.problemType,
          s.errorPoint,
          s.reason,
          s.rootCauseNodeId
        )
      );
    }
  }

  // 20. sen_geo_atmo (162 题)
  emitConceptBank(
    'sen_geo_atmo',
    'geo_atm',
    162,
    [
      {
        title: '热力环流高空与近地面气压对比',
        stem: '关于热力环流中垂直方向与水平方向气压大小的比较，完全正确的科学规律是？',
        correct: '垂直方向上，无论何处永远是近地面气压高于高空气压；“高低压”仅指同一水平面比较',
        d1: '近地面热处形成低压，所以它比正上方高空气压还要低',
        d2: '同一水平面上，空气由低压流向高压',
        d3: '近地面冷处气流上升形成低压，多阴雨天气',
        analysis: '近地面空气密度远大于高空，所以近地面任何点的气压一定高于高空！“热低压、冷高压”是在同一高度水平面比较而言的。',
        problemType: '垂直气压随海拔变化与水平高低压混为一谈',
        errorPoint: '以为“热低压”的数值真的小于正上方 3000 米高空的气压。',
        reason: '四点排序规律：近地面高压 > 近地面低压 > 高空高压 > 高空低压。',
        difficulty: '进阶',
        judgeTrue: '海陆风成因中，白天陆地升温快气流上升形成近地面低压，海洋相对凉爽形成高压，故白天近地面吹海风。',
        judgeFalse: '城市热岛效应会使近地面风从温度高的市中心吹向温度低的郊区。',
      },
      {
        title: '背斜与向斜岩层新老判断及地形倒置',
        stem: '地质勘探发现某地岩层“中心岩层年代老、两翼岩层年代新”，而地表形态却呈现出山谷地貌。该地质构造和地貌成因分别是？',
        correct: '背斜成谷；背斜顶部因受张力产生裂隙，易被外力风化侵蚀成谷地',
        d1: '向斜成谷；向斜槽部受挤压容易塌陷成谷',
        d2: '背斜成山；地壳褶皱隆起尚未受到外力侵蚀',
        d3: '断层地垒；两侧岩体相对下降形成谷地',
        analysis: '判断背斜向斜最可靠的依据不是看地表是山还是谷，而是看“岩层新老关系”：中心老两翼新必为背斜！背斜顶部受张力易侵蚀成谷，向斜槽部受挤压坚硬反而成山（地形倒置）。',
        problemType: '仅凭地表山峰山谷外观机械判定背斜向斜',
        errorPoint: '看到地表是“山谷”就错判为“向斜”，忽略了地形倒置现象。',
        reason: '口诀：背斜“老中间”、储油气建隧道；向斜“新中间”、储水，切忌只看地面起伏！',
        difficulty: '进阶',
        blankStem: '在地下开挖大型穿山交通隧道，为保证工程结构稳定且避免透水事故，应优先选择穿过______构造。（填“背斜”或“向斜”）',
        blankAnswers: ['背斜'],
        blankPlaceholder: '填写 背斜 或 向斜',
      },
      {
        title: '冷锋与暖锋过境天气特征',
        stem: '我国北方冬季寒潮爆发及夏秋季节常出现的狂风暴雨天气，大多是由哪类锋面系统过境引起的？雨区主要集中在锋前还是锋后？',
        correct: '冷锋；降水主要集中在锋后，过境后气温下降、气压升高、天气转晴',
        d1: '暖锋；降水主要集中在锋后，过境后气温大幅降低',
        d2: '冷锋；降水主要集中在锋前，过境后气温升高气压降低',
        d3: '反气旋（高压中心）；中心盛行强上升气流形成暴雨',
        analysis: '冷空气主动前进推动暖空气剧烈抬升形成冷锋，水汽在冷空气一侧（锋后）凝结；过境后受单一冷气团控制，气温降、气压升、转晴。',
        problemType: '冷锋与暖锋雨区位置及过境后气压变化记反',
        errorPoint: '将锋前（暖锋）与锋后（冷锋）位置弄颠倒。',
        reason: '不管冷锋还是暖锋，降水总是落在“冷气团那一侧”：冷锋冷气团在后→锋后雨；暖锋冷气团在前→锋前雨。',
        difficulty: '基础',
      },
      {
        title: '河流凹岸侵蚀与凸岸堆积工程选址',
        stem: '在弯曲河道（河曲）处规划建设“深水货运码头”和“安全农业聚落”，科学的选址对应分别是？',
        correct: '码头建在凹岸（水流冲刷侵蚀、水深不易淤积）；聚落建在凸岸（泥沙沉积、地形平坦）',
        d1: '码头建在凸岸，聚落建在凹岸',
        d2: '码头和聚落都应建在最容易泥沙淤积的凸岸水浅处',
        d3: '弯道处两岸水流速度完全一致，选址没有区别',
        analysis: '河流弯道受离心力影响，凹岸流速快、侵蚀为主、岸陡水深（适合建港）；凸岸流速慢、泥沙堆积、土地肥沃开阔（适合农耕与聚落）。',
        problemType: '凸岸与凹岸形状及水文效应搞反',
        errorPoint: '分不清河岸“凸”和“凹”的视角（应站在陆地看河水，向河心凸出为凸岸）。',
        reason: '凹岸侵蚀水深建港口，凸岸堆积浅滩种庄稼。',
        difficulty: '进阶',
      },
      {
        title: '世界洋流分布与寒暖流气候影响',
        stem: '秘鲁寒流和澳大利亚西海岸的西澳大利亚寒流，对其流经沿岸地区气候与渔业的主要影响是？',
        correct: '寒流对沿岸气候起降温减湿作用（促成沿海荒漠）；秘鲁上升补偿流带来营养盐形成大渔场',
        d1: '寒流使沿岸变得高温多雨，普遍形成热带雨林',
        d2: '暖流降温减湿，寒流增温增湿',
        d3: '中低纬大洋环流在北半球和南半球均呈顺时针方向流动',
        analysis: '暖流增温增湿，寒流降温减湿；中低纬洋流呈“北顺南逆”模式；秘鲁渔场得益于东南信风吹拂形成的离岸冷水上泛（并非寒暖流交汇）。',
        problemType: '秘鲁渔场成因与北海道/纽芬兰渔场混同',
        errorPoint: '把秘鲁渔场说成“寒暖流交汇”而非“上升补偿流”。',
        reason: '渔场两大成因：寒暖流交汇（北海道、纽芬兰、北海） vs 上升流（秘鲁渔场）。',
        difficulty: '进阶',
      },
    ],
    [
      '【高中自然地理】',
      '【大气与地质地貌】',
      '【天气系统诊疗】',
      '【洋流与环流专练】',
      '【高一地理进阶】',
    ]
  );

  // ======================== 道法 / 政治 4 节点 (649 题) ========================
  // 21. pri_pol_rule (163 题)
  emitConceptBank(
    'pri_pol_rule',
    'pol_pri',
    163,
    [
      {
        title: '规则与自由的辩证关系',
        stem: '班级制定了《图书馆安静公约》和《实验室安全操作守则》，有的同学觉得“有了规则就被束缚了自由”。对此最正确的理解是？',
        correct: '社会规则划定了自由的边界，也是人们享有自由和安全秩序的重要保障',
        d1: '自由就是想干什么就干什么，不受任何规则约束',
        d2: '制定规则只是为了处罚犯错的同学，没有任何积极意义',
        d3: '只要规则看起来麻烦，就可以随意撕毁不予遵守',
        analysis: '没有秩序就没有真正的自由。图书馆保持安静的规则，正是保障每一位同学专心阅读自由的前提。',
        problemType: '将规则与自由绝对对立',
        errorPoint: '只看到规则对行为的限制，忽视了规则对多数人权益的保护。',
        reason: '法治启蒙基石：规则界定自由的边界，规则保护正当的自由。',
        difficulty: '基础',
        judgeTrue: '无论是体育比赛、网络冲浪还是实验室做实验，共同遵守公平规则才能让每一个人安全顺畅地参与。',
        judgeFalse: '在网络世界里因为没有人认识自己，所以可以不用遵守现实生活中的道德与法律规则。',
        blankStem: '在我国公民权利与义务的关系中，任何公民既享有宪法和法律规定的权利，同时必须履行相应的______。（填两字）',
        blankAnswers: ['义务'],
        blankPlaceholder: '输入两字名词',
      },
      {
        title: '国家象征常识（国旗国歌首都）',
        stem: '每逢国家重大庆典与校园升旗仪式，都要奏唱中华人民共和国国歌。我国国歌的名称和作曲、作词者分别是？',
        correct: '《义勇军进行曲》，田汉作词、聂耳作曲',
        d1: '《歌唱祖国》，王莘作词作曲',
        d2: '《东方红》，集体作词作曲',
        d3: '《我和我的祖国》，张藜作词',
        analysis: '《义勇军进行曲》诞生于抗日救亡烽火中，田汉作词、聂耳作曲，激励了一代代中华儿女。',
        problemType: '国家象征歌名与作者混记',
        errorPoint: '混淆《义勇军进行曲》与《歌唱祖国》。',
        reason: '准确识记国家四大象征：国旗(五星红旗)、国歌(义勇军进行曲)、国徽、首都(北京)。',
        difficulty: '基础',
      },
      {
        title: '未成年人自我保护与网络素养',
        stem: '在日常上网查阅学习资料时，遇到陌生弹窗要求输入家庭住址、身份证号和父母银行卡密码以领取“免费学习大礼包”，正确做法是？',
        correct: '立即关闭页面并向家长或老师核实报告，坚决不泄露个人隐私与敏感信息',
        d1: '反正不用花钱，按要求填完试试看',
        d2: '只填身份证号和家庭住址，不填密码就绝对安全',
        d3: '转发给全班同学一起填写领礼包',
        analysis: '网络诈骗常以“免费福利/中奖”诱导未成年人填报敏感隐私，应树立高度个人信息保护意识。',
        problemType: '网络隐私安全防范意识薄弱',
        errorPoint: '认为泄露家庭住址、身份证号无关紧要。',
        reason: '隐私保护底线：姓名、住址、证件号、验证码绝不向陌生页面随意提供。',
        difficulty: '基础',
      },
      {
        title: '集体责任与个人成长',
        stem: '在科学实验小组合作中，有同学只挑最轻松的记录工作，不愿承担实验器材清洗与数据复核。要建设优秀集体，大家应当？',
        correct: '各尽其能、分工协作，把集体共同目标放在重要位置，主动分担公共责任',
        d1: '自己干完自己的部分就好，组员遇到困难绝对不帮忙',
        d2: '全部推给学习成绩最好的组长一个人完成',
        d3: '只要没人监督就干脆胡乱填一组假数据交差',
        analysis: '美好集体需要共同的愿景与负责任的分工担当，个体在主动承担责任的过程中才能获得真正成长。',
        problemType: '缺乏公共责任与实事求是科学精神',
        errorPoint: '认为分内工作之外的集体配合与自己无关。',
        reason: '个人与集体互相成就，诚信与协作是核心素养。',
        difficulty: '基础',
      },
      {
        title: '权利与义务相统一的公民观念',
        stem: '小明认为：“受教育是我的权利，我想上学就上，不想写作业是我自己的自由。”这一观点错在？',
        correct: '割裂了权利与义务的统一性——受教育既是公民的基本权利，也是公民的基本义务',
        d1: '受教育完全只是义务，并不是公民权利',
        d2: '小学生只要每天玩得开心就等于履行了学习义务',
        d3: '权利和义务之间没有任何联系，可以只享受权利不尽义务',
        analysis: '宪法规定“中华人民共和国公民有受教育的权利和义务”，权利与义务相辅相成，没有无义务的权利，也没有无权利的义务。',
        problemType: '只认权利不认义务，割裂二者统一性',
        errorPoint: '误以为“权利”就可以随时随意放弃或拒绝履行学业责任。',
        reason: '受教育、劳动既是公民权利也是公民义务，二位一体。',
        difficulty: '基础',
      },
    ],
    [
      '【小学道德与法治】',
      '【公民规则与责任】',
      '【法治启蒙练习】',
      '【集体与网络素养】',
      '【品德规范辨析】',
    ]
  );

  // 22. jun_pol_law (162 题)
  emitConceptBank(
    'jun_pol_law',
    'pol_jun',
    162,
    [
      {
        title: '宪法作为“母法”的最高法律效力',
        stem: '《中华人民共和国民法典》《未成年人保护法》第一条均明确写明“根据宪法，制定本法”。这最直接体现了宪法的哪一核心特征？',
        correct: '宪法具有最高的法律效力，是其他普通法律的立法基础和立法依据（母法与子法关系）',
        d1: '宪法规定了社会生活中的所有具体违法惩罚细则',
        d2: '宪法的修改程序比普通法律更加简单快捷',
        d3: '普通法律内容与宪法冲突时，应当按照普通法律执行',
        analysis: '宪法规定国家最根本、最重要的问题，是一切普通法律的立法依据；其他法律不得同宪法相抵触，否则无效；宪法修改程序也比普通法律更严格。',
        problemType: '把宪法与普通法律职责、效力等级混同',
        errorPoint: '误以为具体犯罪量刑细则写在宪法里。',
        reason: '抓三点：内容最根本、效力最高(立法基础)、制定修改程序最严格。',
        difficulty: '基础',
        judgeTrue: '全国人民代表大会行使修改宪法和监督宪法实施的职权，普通法律不得与宪法精神和条文相抵触。',
        judgeFalse: '只要全国人大常委会半数以上委员同意，就可以直接修改宪法正文。',
      },
      {
        title: '一般违法与犯罪（刑事违法）的本质区别',
        stem: '初中生理解违法行为分类时，下列关于“犯罪（刑事违法行为）”本质特征与法律后果的表述，完全准确的是？',
        correct: '犯罪具有严重社会危害性（最本质特征）、刑事违法性和应受刑罚处罚性',
        d1: '只要违反交通规则闯红灯一次，就构成了刑事犯罪并判处有期徒刑',
        d2: '民事违约欠款不还由公安机关直接处以无期徒刑',
        d3: '未成年人因为年龄小，无论实施什么严重危害行为都不构成违法',
        analysis: '违法按危害程度与违反法律分为民事违法(承担民事责任)、行政违法(行政拘留/罚款)、刑事违法即犯罪(严重社会危害性、触犯刑法、受刑罚处罚)。',
        problemType: '行政处罚（拘留/罚款）与刑罚（拘役/罚金/有期徒刑）混淆',
        errorPoint: '分不清“行政拘留”与“刑事拘役”、“罚款(行政)”与“罚金(刑罚)”。',
        reason: '看两字差别：治安管理“罚款/拘留”=行政违法；法院判处“罚金/拘役/有期徒刑”=犯罪！',
        difficulty: '进阶',
        blankStem: '根据违法性质，违法行为可分为民事违法、行政违法和______违法（即犯罪）。（填两字）',
        blankAnswers: ['刑事'],
        blankPlaceholder: '输入两字类型名',
      },
      {
        title: '国家机构职权精准匹配',
        stem: '在我国国家机构体系中，依法独立行使“审判权”、依法行使“检察权（法律监督）”以及国家最高“行政机关”分别是？',
        correct: '人民法院（审判权）、人民检察院（检察权）、国务院（最高行政机关）',
        d1: '公安机关、监察委员会、全国人大',
        d2: '人民检察院、人民法院、居委会',
        d3: '全国人大、法院、人民政协',
        analysis: '区分五大性质：人大(权力机关)、政府/国务院(行政机关)、监委(监察机关)、法院(审判机关)、检察院(检察/法律监督机关)。居委会/村委会是基层群众自治组织，不是国家机关！',
        problemType: '将居委会/政协误作国家行政或权力机关，或混淆法院检察院职责',
        errorPoint: '把“检察院”和“监察委”职责混为一谈，或误认村委会是国家政权机关。',
        reason: '精准对应：法院管审案、检察院管公诉法律监督、监委管公职人员监督调查、政府管行政管理。',
        difficulty: '进阶',
      },
      {
        title: '根本政治制度 vs 基本政治制度',
        stem: '下列制度中，属于我国“根本政治制度”而非“基本政治制度”的是哪一项？',
        correct: '人民代表大会制度',
        d1: '中国共产党领导的多党合作和政治协商制度',
        d2: '民族区域自治制度',
        d3: '基层群众自治制度',
        analysis: '“根本政治制度”只有一项：人民代表大会制度！另外三项（政党协商、民族区域自治、基层群众自治）属于“基本政治制度”。',
        problemType: '混淆“根本政治制度”与“基本政治制度”',
        errorPoint: '将民族区域自治或政协制度当成根本政治制度。',
        reason: '口诀：“根本”只有一个（人大制度），“基本”有三个（多党合作、民族自治、基层自治）。',
        difficulty: '基础',
      },
      {
        title: '全面依法治国新十六字方针',
        stem: '全面推进依法治国，在立法、执法、司法、守法四个环节对应的科学要求依次是？',
        correct: '科学立法、严格执法、公正司法、全民守法',
        d1: '公正立法、全民执法、科学司法、严格守法',
        d2: '严格立法、科学司法、全民执法、公正守法',
        d3: '随意立法、宽松执法、内部司法、选择守法',
        analysis: '立法机关→科学立法；行政机关→严格执法；司法机关(法检)→公正司法；全体公民→全民守法。四主体各自对应不能错位！',
        problemType: '四环节定语搭配主客体错位',
        errorPoint: '把“公正司法”写成“严格司法”或错配给行政机关。',
        reason: '主体与定语绑定：人大(科学)、政府(严格)、法检(公正)、公民(全民)。',
        difficulty: '基础',
      },
    ],
    [
      '【初中道法核心】',
      '【宪法与法治思维】',
      '【国家机构与制度】',
      '【中考道德与法治】',
      '【违法与犯罪辨析】',
    ]
  );

  // 23. sen_pol_econ (162 题)
  emitConceptBank(
    'sen_pol_econ',
    'pol_ecn',
    162,
    [
      {
        title: '财政政策与货币政策工具区分',
        stem: '为应对经济下行压力、提振实体企业投资与居民消费信心，以下政策组合中正确区分并搭配了“积极财政政策”与“宽松货币政策”的是？',
        correct: '财政部与政府实施减税降费、增发国债（财政政策）；中国人民银行下调存款准备金率与贷款利率（货币政策）',
        d1: '央行下调利率属于财政政策；财政部减税降费属于货币政策',
        d2: '大幅提高企业所得税税率的同时提高银行存贷款利率',
        d3: '完全取消国家宏观调控，只允许民间私自印发货币',
        analysis: '区分两把宏观尺子：凡是“税收、国债、财政补贴/支出”由财政部/政府主导→财政政策；凡是“利率、存款准备金率、信贷投放”由央行主导→货币政策！',
        problemType: '把“降息/降准”错归为财政政策，或逆周期方向弄反',
        errorPoint: '分不清财政部与中国人民银行各自的政策工具箱。',
        reason: '面对经济过冷(需求不足)→扩张性政策(减税+增支+降息+降准)；过热(通胀)→紧缩政策(增税+减支+加息+提准)。',
        difficulty: '进阶',
        judgeTrue: '中国人民银行宣布下调金融机构存款准备金率 0.5 个百分点以释放长期流动性，这属于货币政策。',
        judgeFalse: '政府向科研型中小企业提供财政研发补助资金并减免增值税，这属于货币政策。',
        blankStem: '当经济面临需求不足、通缩压力增大时，国家通常会实施“增发国债、减税降费”的扩张性______政策以刺激总需求。（填两字）',
        blankAnswers: ['财政'],
        blankPlaceholder: '输入 财政 或 货币',
      },
      {
        title: '市场调节三大固有弊病区分',
        stem: '某年由于大蒜价格暴涨，农户一哄而上盲目扩种，结果次年丰收时却遭遇严重滞销赔本。这主要暴露了市场调节的哪两种固有弊病？',
        correct: '盲目性（一哄而上信息不全）与滞后性（从价格信号到产出存在时间差）',
        d1: '完全由国家计划指令失误导致，与市场无关',
        d2: '仅仅体现了自发性造假售假问题',
        d3: '说明市场在资源配置中完全不起任何作用',
        analysis: '区分三弊病：①自发性：为了利益不择手段（假冒伪劣、污染排污）；②盲目性：个体不了解全局信息一哄而上/退；③滞后性：事后调节产生时间差导致剧烈波动赔本。',
        problemType: '自发性、盲目性、滞后性三大弊病场景错配',
        errorPoint: '见到市场乱象就一律选“自发性”，未看清材料讲“一哄而上/跟风赔本”。',
        reason: '关键词定位：违法造假逐利→自发；一哄而上信息盲→盲目；价格跌后才发现赔钱→滞后。',
        difficulty: '基础',
      },
      {
        title: '初次分配、再分配与第三次分配',
        stem: '我国致力于构建初次分配、再分配、第三次分配协调配套的分配制度体系。下列措施中属于“再分配”环节的是？',
        correct: '政府提高最低生活保障标准、完善个人所得税专项附加扣除与社会保险转移支付',
        d1: '某科技公司提高一线研发工程师的基本月薪和绩效奖金',
        d2: '企业家自愿发起公益基金向偏远地区捐建乡村图书馆',
        d3: '股民在证券市场买卖上市公司股票获得的分红收益',
        analysis: '初次分配在企业/市场内部完成（工资、奖金、利润、股权分红）；再分配以政府为主体通过税收、社保、转移支付实施调节；第三次分配依托慈善捐赠等志愿公益。',
        problemType: '混淆企业提薪（初次）与政府税收社保（再分配）',
        errorPoint: '把“提高企业最低工资标准/涨工资”错当成再分配。',
        reason: '看执行主体与渠道：企业发工资奖金分红=初次；政府税收社保低保转移支付=再分配；公益慈善捐助=第三次。',
        difficulty: '进阶',
      },
      {
        title: '新发展理念核心对应主旨',
        stem: '我国贯彻“创新、协调、绿色、开放、共享”新发展理念。其中注重解决“发展不平衡问题”（如城乡区域差距）与“社会公平正义问题”（如教育医疗兜底）的理念分别是？',
        correct: '协调发展；共享发展',
        d1: '创新发展；绿色发展',
        d2: '绿色发展；开放发展',
        d3: '开放发展；创新发展',
        analysis: '五大理念各自靶向：创新(发展动力)、协调(发展不平衡)、绿色(人与自然和谐)、开放(内外联动)、共享(社会公平正义/民生福祉)。',
        problemType: '“协调”与“共享”解决的核心问题对调',
        errorPoint: '把区域城乡平衡错答成共享，或把民生普惠错答成协调。',
        reason: '空间结构不平衡→协调；人民生活共同富裕→共享。',
        difficulty: '基础',
      },
      {
        title: '有效市场与有为政府协同机制',
        stem: '我国社会主义市场经济体制坚持“充分发挥市场在资源配置中的决定性作用，更好发挥政府作用”。对二者关系理解准确的是？',
        correct: '市场通过价格、供求、竞争引导资源优化配置，政府通过规划、监管和宏观调控弥补市场失灵',
        d1: '市场起决定作用，意味着政府应该彻底退出所有经济监管领域',
        d2: '政府调控可以直接用行政命令代替企业自主定价与生产决策',
        d3: '只有国营企业才能参与市场竞争，民营企业不享受平等地位',
        analysis: '“有效市场”与“有为政府”并非互相取代而是相辅相成：市场决定的领域放活，市场失灵（公共物品、垄断、外部性、分配差距）由政府补位监管。',
        problemType: '割裂“市场决定性作用”与“政府宏观调控”关系',
        errorPoint: '把“决定性作用”曲解为政府完全不管，或把“宏观调控”曲解为计划统包统配。',
        reason: '现代经济治理的核心是“有效市场 + 有为政府”协同发力。',
        difficulty: '基础',
      },
    ],
    [
      '【高中经济与社会】',
      '【宏观调控与分配】',
      '【市场机制诊断】',
      '【高一政治进阶】',
      '【新发展理念专题】',
    ]
  );

  // 24. sen_pol_dialectic (162 题)
  emitConceptBank(
    'sen_pol_dialectic',
    'pol_phi',
    162,
    [
      {
        title: '主要矛盾 vs 矛盾的主要方面精准辨析',
        stem: '材料：“在数字经济治理中，既要抓好算力基础设施建设这一**重中之重（关键突破口）**，带动全局跃升；同时评价人工智能应用时要看清其提升生产效率是**主流**，风险是支流。”这两句话分别体现的哲学原理是？',
        correct: '前者体现“主要矛盾（办事情抓关键中心）”；后者体现“矛盾的主要方面（看问题分清主流支流）”',
        d1: '前者体现矛盾主要方面；后者体现主要矛盾',
        d2: '两者都只体现了矛盾的普遍性，没有主次之分',
        d3: '前者体现质变规律，后者体现绝对静止观点',
        analysis: '区分口诀：做事情找重点、关键、突破口、中心工作(“牵牛鼻子”) → 主要矛盾；评价一件事的利弊、主流与支流、性质好坏 → 矛盾的主要方面！',
        problemType: '主次矛盾与矛盾主次方面长期混用',
        errorPoint: '看到“主要”二字就乱选一气，未分清是“做事情（找关键）”还是“作评价（看主流）”。',
        reason: '“办事情”用主次矛盾，“看问题/定性质”用矛盾主次方面，两把钥匙绝不混插！',
        difficulty: '压轴',
        judgeTrue: '“牵牛要牵牛鼻子”“好钢用在刀刃上”体现的是集中力量解决主要矛盾；“九个指头与一个指头”“瑕不掩瑜”体现的是分清矛盾的主要方面。',
        judgeFalse: '评价一部改革政策“利大于弊、总体成效是主流”时，主要体现了主要矛盾决定事物发展的方向。',
        blankStem: '成语“射人先射马，擒贼先擒王”在唯物辩证法中强调的是办事情要善于抓住______矛盾。（填两字）',
        blankAnswers: ['主要'],
        blankPlaceholder: '输入两字答案',
      },
      {
        title: '辩证否定观“扬弃”内涵',
        stem: '推进中华优秀传统文化创造性转化和创新性发展，不能搞简单复古，也不能搞全盘西化历史虚无主义。这体现的唯物辩证法否定观原理是？',
        correct: '辩证的否定是事物自身的否定，实质是“扬弃”（既克服又保留），是联系和发展的环节',
        d1: '辩证的否定就是外力强加的全盘抛弃、一刀两断',
        d2: '辩证的否定意味着保留旧事物中的一切糟粕成分原封不动',
        d3: '新事物与旧事物之间没有任何历史继承联系',
        analysis: '形而上学否定观是“要么肯定一切，要么否定一切”；马克思主义辩证否定观的实质是“扬弃”——克服消极过时因素，保留吸收积极合理因素并加以改造升华。',
        problemType: '误把“否定”理解成日常口语中的“全盘否认”',
        errorPoint: '选择“彻底抛弃传统重新来过”的形而上学错误选项。',
        reason: '见到“继承中创新、批判吸收、取其精华去其糟粕”必指向“辩证否定观（扬弃）”。',
        difficulty: '进阶',
      },
      {
        title: '量变与质变的辩证关系',
        stem: '“九层之台，起于累土；千里之行，始于足下”与“防微杜渐”共同揭示的唯物辩证法原理是？',
        correct: '量变是质变的必要准备，质变是量变的必然结果；要注重量的积累并在适当时机抓住质变',
        d1: '只要有数量的简单增加，就一定随时随地发生飞跃质变',
        d2: '质变比量变重要得多，因此平时不需要积累',
        d3: '事物只存在量变，永远不会发生根本性质的改变',
        analysis: '量变达到一定程度才会引起质变（不是只要加 1 就立刻质变！）；想成事须注重积累，想防坏事须在量变阶段“防微杜渐”。',
        problemType: '把量变质变理解成“任何一点积累都能立刻引起质变”',
        errorPoint: '忽略“量变必须达到一定程度”的阈值前提。',
        reason: '结构改变也可引起质变（如田忌赛马、金刚石与石墨碳原子排列不同），不止数量增减。',
        difficulty: '基础',
      },
      {
        title: '矛盾的普遍性与特殊性（共性与个性）',
        stem: '国家推进重大改革常采取“先在少数地区试点总结经验，再面向全国因地制宜推广”的做法。这最直接运用的哲学方法是？',
        correct: '坚持矛盾普遍性与特殊性（共性与个性）具体的历史的统一，从特殊中概括普遍并指导特殊',
        d1: '完全抹杀各地特殊差异，机械照搬试点全部条文',
        d2: '认为个别经验没有任何普遍规律可循',
        d3: '用主观想象代替实地试点检验',
        analysis: '试点地区（特殊性/个性）里蕴含着普遍规律（普遍性/共性）；总结出共性规律后再结合各地实际（特殊性）落地，即“解剖麻雀”的工作方法。',
        problemType: '混淆“普遍性寓于特殊性之中”的包含方向',
        errorPoint: '误把关系说成“特殊性寓于普遍性之中”（说反了！共性存在于个性之中）。',
        reason: '铁律：普遍性（共性）寓于特殊性（个性）之中，并通过特殊性表现出来（如“水果”的概念存在于苹果香蕉梨之中）。',
        difficulty: '压轴',
      },
      {
        title: '实践是检验真理的唯一标准',
        stem: '面对科学探索中相互竞争的两种理论假说，最终决定哪一种理论符合客观规律的最高检验标准是？',
        correct: '客观的社会实践（实践是检验认识真理性的唯一标准）',
        d1: '权威专家个人名气大小与头衔高低',
        d2: '多数人投票赞成的数量多少',
        d3: '理论表述文字是否优美对称',
        analysis: '检验认识是否与客观实际相符，既不能靠主观自以为是，也不能仅靠多数人意见或古人权威，只有把主观与客观联系起来的“实践”才是唯一标准。',
        problemType: '错把权威或多数人观点当作真理标准',
        errorPoint: '迷信权威结论或投票人数，忽视实践的客观物质检验属性。',
        reason: '认识论核心：实践是认识的来源、动力、目的及检验真理的唯一标准。',
        difficulty: '基础',
      },
    ],
    [
      '【高中哲学与文化】',
      '【唯物辩证法专项】',
      '【矛盾分析法精练】',
      '【高二政治哲学练】',
      '【认识论与辩证法】',
    ]
  );

  // 额外补齐 multi_choice 多选题示例注入（替换末尾或额外保证总题量精确）
  // 校验本函数返回总数：5*163 + 19*162 = 815 + 3078 = 3893。
  // 为进一步丰富多选题，将每百题的特定题升级为严谨多选题：
  for (let idx = 0; idx < out.length; idx++) {
    if (idx % 120 === 59 && out[idx].knowledgeNodeId === 'sen_pol_dialectic') {
      out[idx] = buildMultiChoice(
        out[idx].id,
        'sen_pol_dialectic',
        `唯物辩证法综合辨析（多选 #${idx + 1}）`,
        '【多选题】下列古语或做法中，体现“具体问题具体分析（矛盾特殊性）”这一重要方法论的有？',
        [
          '一把钥匙开一把锁',
          '因材施教，针对学生知识薄弱点精准补漏',
          '不加区分，所有病症一律开同一张药方',
          '因地制宜，山区发展林果业、平原发展粮食种植',
        ],
        [0, 1, 3],
        '进阶',
        'A、B、D 均根据不同事物的特殊矛盾采取针对性方法，体现具体问题具体分析；C 项“一刀切”违背了矛盾特殊性。',
        '矛盾特殊性与形式主义“一刀切”辨识不清',
        '误选或漏选了因地制宜/因材施教等具体方法论。',
        '矛盾特殊性对应方法论即是“具体问题具体分析”。'
      );
    }
  }

  return out;
}
