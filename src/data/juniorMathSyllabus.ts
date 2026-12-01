/**
 * 沪教版初中数学章节结构（新教材 33 章 / 旧教材 28 章）
 *
 * 数据来源：用户提供的《沪教版初中数学 新旧教材章节对照表》截图，逐条转录。
 * 新教材按 33 章连续编号；旧教材按 28 章连续编号，两者并非一一对应，
 * 因此这里按「年级册」分别列出新旧两栏，不做逐行强行配对。
 * 标 added 的是新教材新增章节（原图黄色），标 legacyOnly 的是旧教材有、新教材已不再单列的内容（原图灰色）。
 */

export interface JuniorChapter {
  no: number;
  title: string;
  /** 新教材新增章节 */
  added?: boolean;
  /** 对应知识图谱节点 id；空数组表示尚未建节点 */
  nodeIds: string[];
}

export interface LegacyChapter {
  no: number;
  title: string;
  /** 旧教材独有、新教材不再单列 */
  legacyOnly?: boolean;
}

export interface JuniorBook {
  gradeBook: string;
  grade: number;
  term: '上' | '下';
  chapters: JuniorChapter[];
  legacyChapters: LegacyChapter[];
}

const EQ = ['jun_math_eq'];
const RAT = ['jun_math_rational'];
const FUNC = ['jun_math_func'];
const TRI = ['jun_math_tri'];
const TRIG = ['jun_math_trig'];
const CIRC = ['jun_math_circle'];
const LINE = ['jun_math_line_angle'];
const QUAD = ['jun_math_quad'];
const TRANS = ['jun_math_transform'];
const STAT = ['jun_math_stat'];

export const JUNIOR_MATH_BOOKS: JuniorBook[] = [
  {
    gradeBook: '六年级上册',
    grade: 6,
    term: '上',
    chapters: [
      { no: 1, title: '有理数', nodeIds: RAT },
      { no: 2, title: '简单的代数式', nodeIds: EQ },
      { no: 3, title: '一元一次方程', nodeIds: EQ },
      { no: 4, title: '线段与角', nodeIds: ['jun_math_segment_angle'] },
    ],
    legacyChapters: [
      { no: 1, title: '数的整除' },
      { no: 2, title: '分数' },
      { no: 3, title: '比和比例' },
      { no: 4, title: '圆和扇形' },
      { no: 5, title: '有理数' },
      { no: 6, title: '一次方程和一次不等式' },
      { no: 7, title: '线段与角的画法' },
      { no: 8, title: '长方体再认识', legacyOnly: true },
    ],
  },
  {
    gradeBook: '六年级下册',
    grade: 6,
    term: '下',
    chapters: [
      { no: 5, title: '比与比例', nodeIds: ['jun_math_ratio_proportion'] },
      { no: 6, title: '圆与扇形', nodeIds: CIRC },
      { no: 7, title: '可能性与统计图表', added: true, nodeIds: STAT },
      { no: 8, title: '圆柱与圆锥', added: true, nodeIds: ['jun_math_cylinder_cone'] },
      { no: 9, title: '二元一次方程组', nodeIds: EQ },
    ],
    legacyChapters: [],
  },
  {
    gradeBook: '七年级上册',
    grade: 7,
    term: '上',
    chapters: [
      { no: 10, title: '整式的加减', nodeIds: EQ },
      { no: 11, title: '整式的乘除', nodeIds: EQ },
      { no: 12, title: '因式分解', nodeIds: EQ },
      { no: 13, title: '分式', nodeIds: EQ },
      { no: 14, title: '图形的位置与运动', nodeIds: TRANS },
    ],
    legacyChapters: [
      { no: 9, title: '整式' },
      { no: 10, title: '分式' },
      { no: 11, title: '图形的运动' },
    ],
  },
  {
    gradeBook: '七年级下册',
    grade: 7,
    term: '下',
    chapters: [
      { no: 15, title: '一元一次不等式', nodeIds: EQ },
      { no: 16, title: '相交线与平行线', nodeIds: LINE },
      { no: 17, title: '三角形', nodeIds: TRI },
      { no: 18, title: '等腰三角形', nodeIds: TRI },
    ],
    legacyChapters: [
      { no: 12, title: '实数' },
      { no: 13, title: '相交线平行线' },
      { no: 14, title: '三角形' },
      { no: 15, title: '平面直角坐标系' },
    ],
  },
  {
    gradeBook: '八年级上册',
    grade: 8,
    term: '上',
    chapters: [
      { no: 19, title: '实数', nodeIds: RAT },
      { no: 20, title: '二次根式', nodeIds: RAT },
      { no: 21, title: '一元二次方程', nodeIds: EQ },
      { no: 22, title: '直角三角形', nodeIds: TRI },
    ],
    legacyChapters: [
      { no: 16, title: '二次根式' },
      { no: 17, title: '一元二次方程' },
      { no: 18, title: '函数和正反比例函数' },
      { no: 19, title: '几何证明', legacyOnly: true },
    ],
  },
  {
    gradeBook: '八年级下册',
    grade: 8,
    term: '下',
    chapters: [
      { no: 23, title: '四边形', nodeIds: QUAD },
      { no: 24, title: '平面直角坐标系', nodeIds: FUNC },
      { no: 25, title: '一次函数', nodeIds: FUNC },
      { no: 26, title: '二次函数', nodeIds: FUNC },
    ],
    legacyChapters: [
      { no: 20, title: '一次函数' },
      { no: 21, title: '代数方程', legacyOnly: true },
      { no: 22, title: '四边形(含向量)' },
      { no: 23, title: '概率初步' },
    ],
  },
  {
    gradeBook: '九年级上册',
    grade: 9,
    term: '上',
    chapters: [
      { no: 27, title: '反比例函数', nodeIds: FUNC },
      { no: 28, title: '相似三角形', nodeIds: TRI },
      { no: 29, title: '三角初步', nodeIds: TRIG },
      { no: 30, title: '投影与视图', added: true, nodeIds: ['jun_math_projection_view'] },
    ],
    legacyChapters: [
      { no: 24, title: '相似三角形' },
      { no: 25, title: '锐角的三角比' },
      { no: 26, title: '二次函数' },
    ],
  },
  {
    gradeBook: '九年级下册',
    grade: 9,
    term: '下',
    chapters: [
      { no: 31, title: '圆', nodeIds: CIRC },
      { no: 32, title: '抽样与数据分析', added: true, nodeIds: STAT },
      { no: 33, title: '概率初步', nodeIds: STAT },
    ],
    legacyChapters: [
      { no: 27, title: '圆与多边形' },
      { no: 28, title: '统计初步' },
    ],
  },
];

export const JUNIOR_MATH_CHAPTERS: JuniorChapter[] = JUNIOR_MATH_BOOKS.flatMap((b) => b.chapters);

export const JUNIOR_ADDED_CHAPTERS: JuniorChapter[] = JUNIOR_MATH_CHAPTERS.filter((c) => c.added);

export const JUNIOR_LEGACY_ONLY = JUNIOR_MATH_BOOKS.flatMap((b) =>
  b.legacyChapters.filter((c) => c.legacyOnly).map((c) => ({ ...c, gradeBook: b.gradeBook }))
);

export const JUNIOR_SOURCE_NOTE =
  '章节与册次转录自《沪教版初中数学 新旧教材章节对照表》；新教材 33 章、旧教材 28 章，两套编号体系并不一一对应，此处按册分列两栏。';
