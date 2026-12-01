/**
 * 沪教版小学数学 1~6 年级教材结构（四大领域）
 *
 * 数据来源：用户提供的《沪教版小学数学 1-6 年级知识结构图（四大领域）》思维导图，
 * 逐条转录，册次与单元的对应关系以该图为准。该图有几处重复单元（原图标注
 * “重复单元按原文呈现”），这里按原文保留，不做去重，避免与教材页码对不上。
 *
 * 结构：领域 → 年级册 → 单元
 * 与知识图谱的连接通过 nodeIds 完成；没有对应节点的单元 nodeIds 为空数组，
 * 表示“教材有这一单元，但系统里还没有建对应知识点”，这是待补清单，不是遗漏。
 */

import { Question } from '../types/curriculum';

export type MathDomain = '数与代数' | '图形与几何' | '统计与概率' | '综合与实践';

export interface SyllabusUnit {
  /** 单元唯一键，形如 sh_math_1a_01 */
  id: string;
  domain: MathDomain;
  /** 年级册，如「一年级上册」 */
  gradeBook: string;
  /** 年级序号 1~6 */
  grade: number;
  term: '上' | '下';
  /** 册内顺序 */
  order: number;
  title: string;
  /** 对应知识图谱节点 id；空数组表示尚未建节点 */
  nodeIds: string[];
  /** 原图备注（例如重复单元说明） */
  note?: string;
}

export const MATH_DOMAINS: MathDomain[] = ['数与代数', '图形与几何', '统计与概率', '综合与实践'];

const GB: Record<string, [number, '上' | '下']> = {
  一年级上册: [1, '上'],
  一年级下册: [1, '下'],
  二年级上册: [2, '上'],
  二年级下册: [2, '下'],
  三年级上册: [3, '上'],
  三年级下册: [3, '下'],
  四年级上册: [4, '上'],
  四年级下册: [4, '下'],
  五年级上册: [5, '上'],
  五年级下册: [5, '下'],
  六年级上册: [6, '上'],
};

/** 数与代数 → 计算类节点 / 比例类节点 */
const ALG = ['pri_math_arith'];
const RATIO = ['pri_math_ratio'];
const GEOM = ['pri_math_geom'];
const STAT = ['pri_math_stat'];
const WORD = ['pri_math_word'];

type Raw = [gradeBook: string, titles: string[], id: string, nodeIds: string[]];

const RAW: Record<MathDomain, Raw[]> = {
  数与代数: [
    ['一年级上册', ['10以内的数'], 'sh_math_1a_01', ALG],
    ['一年级上册', ['10以内数的加减法'], 'sh_math_1a_02', ALG],
    ['一年级上册', ['20以内的数及其加减法'], 'sh_math_1a_03', ALG],
    ['一年级下册', ['20以内的数及其加减法（重复单元按原文呈现）'], 'sh_math_1b_01', ALG],
    ['一年级下册', ['20以内数的加减法'], 'sh_math_1b_02', ALG],
    ['一年级下册', ['100以内数的认识'], 'sh_math_1b_03', ALG],
    ['一年级下册', ['时间的初步认识（一）'], 'sh_math_1b_04', ['pri_math_time_in1']],
    ['一年级下册', ['100以内数的加减法（一）'], 'sh_math_1b_05', ALG],
    ['二年级上册', ['100以内数的加减法（二）'], 'sh_math_2a_01', ALG],
    ['二年级上册', ['表内乘法'], 'sh_math_2a_02', ALG],
    ['二年级上册', ['千以内数的认识和表达'], 'sh_math_2a_03', ALG],
    ['二年级下册', ['时间的初步认识（二）'], 'sh_math_2b_01', ['pri_math_time_in2']],
    ['二年级下册', ['三位数的加减法'], 'sh_math_2b_02', ALG],
    ['二年级下册', ['质量（重量）的初步认识'], 'sh_math_2b_03', ['pri_math_mass']],
    ['二年级下册', ['两步四则运算与应用题'], 'sh_math_2b_04', [...ALG, ...WORD]],
    ['三年级上册', ['用一位数乘'], 'sh_math_3a_01', ALG],
    ['三年级上册', ['用一位数除'], 'sh_math_3a_02', ALG],
    ['三年级上册', ['年月日的秘密'], 'sh_math_3a_03', ['pri_math_calendar']],
    ['三年级下册', ['用两位数乘除'], 'sh_math_3b_01', ALG],
    ['三年级下册', ['分数的初步认识（一）'], 'sh_math_3b_02', ALG],
    ['三年级下册', ['计算器'], 'sh_math_3b_03', ['pri_math_calculator']],
    ['四年级上册', ['数与量'], 'sh_math_4a_01', ['pri_math_quantity']],
    ['四年级上册', ['分数的初步认识（二）'], 'sh_math_4a_02', ALG],
    ['四年级上册', ['整数的四则运算'], 'sh_math_4a_03', ALG],
    ['四年级下册', ['小数的认识与加减法'], 'sh_math_4b_01', ALG],
    ['五年级上册', ['小数乘除法'], 'sh_math_5a_01', ALG],
    ['五年级上册', ['简易方程（一）'], 'sh_math_5a_02', ['pri_math_eq1']],
    ['五年级下册', ['正数和负数的初步认识'], 'sh_math_5b_01', ['pri_math_negative']],
    ['五年级下册', ['简易方程（二）'], 'sh_math_5b_02', ['pri_math_eq2']],
    ['六年级上册', ['数的整除'], 'sh_math_6a_01', ['pri_math_divisibility']],
    ['六年级上册', ['分数'], 'sh_math_6a_02', RATIO],
    ['六年级上册', ['比和比例'], 'sh_math_6a_03', RATIO],
  ],
  图形与几何: [
    ['一年级上册', ['识别图形'], 'sh_math_1a_g01', GEOM],
    ['一年级下册', ['长度的比较与测量'], 'sh_math_1b_g01', GEOM],
    ['一年级下册', ['身体上的尺子'], 'sh_math_1b_g02', ['pri_math_measure_len']],
    ['二年级下册', ['几何小实践'], 'sh_math_2b_g01', GEOM],
    ['三年级上册', ['三角形与四边形'], 'sh_math_3a_g01', GEOM],
    ['三年级上册', ['周长'], 'sh_math_3a_g02', GEOM],
    ['三年级下册', ['几何小实践'], 'sh_math_3b_g01', GEOM],
    ['四年级上册', ['几何小实践'], 'sh_math_4a_g01', GEOM],
    ['四年级下册', ['几何小实践'], 'sh_math_4b_g01', GEOM],
    ['五年级上册', ['几何小实践'], 'sh_math_5a_g01', GEOM],
    ['五年级下册', ['几何小实践'], 'sh_math_5b_g01', GEOM],
    ['六年级上册', ['圆和扇形'], 'sh_math_6a_g01', GEOM],
  ],
  统计与概率: [
    ['二年级上册', ['分类'], 'sh_math_2a_s01', STAT],
    ['三年级下册', ['条形统计图（二）'], 'sh_math_3b_s01', STAT],
    ['四年级下册', ['统计'], 'sh_math_4b_s01', STAT],
    ['五年级上册', ['统计'], 'sh_math_5a_s01', STAT],
    ['五年级下册', ['可能性'], 'sh_math_5b_s01', STAT],
  ],
  综合与实践: [
    ['一年级上册', ['我是小学生'], 'sh_math_1a_p01', ['pri_math_proj_school_life']],
    ['一年级下册', ['数学广场'], 'sh_math_1b_p01', ['pri_math_proj_mathplaza_1']],
    ['二年级上册', ['欢乐购物街'], 'sh_math_2a_p01', [...WORD, 'pri_math_proj_shopping']],
    ['二年级上册', ['我的学校我的家'], 'sh_math_2a_p02', ['pri_math_proj_campus']],
    ['二年级上册', ['数学广场'], 'sh_math_2a_p03', ['pri_math_proj_mathplaza_2']],
    ['三年级上册', ['马拉松的线路设计'], 'sh_math_3a_p01', ['pri_math_proj_marathon']],
    ['三年级上册', ['数学广场'], 'sh_math_3a_p02', ['pri_math_proj_mathplaza_3']],
  ],
};

function build(): SyllabusUnit[] {
  const out: SyllabusUnit[] = [];
  for (const domain of MATH_DOMAINS) {
    const counter: Record<string, number> = {};
    RAW[domain].forEach(([gradeBook, _titles, id, nodeIds], i) => {
      counter[gradeBook] = (counter[gradeBook] ?? 0) + 1;
      const [grade, term] = GB[gradeBook];
      out.push({
        id,
        domain,
        gradeBook,
        grade,
        term,
        order: counter[gradeBook] ?? i + 1,
        title: _titles[0],
        nodeIds,
      });
    });
  }
  return out;
}

export const PRIMARY_MATH_UNITS: SyllabusUnit[] = build();

/** 按册聚合，供目录页展示 */
export interface GradeBookGroup {
  gradeBook: string;
  grade: number;
  term: '上' | '下';
  units: SyllabusUnit[];
}

export const PRIMARY_MATH_GRADE_BOOKS: GradeBookGroup[] = Object.keys(GB).map((gradeBook) => ({
  gradeBook,
  grade: GB[gradeBook][0],
  term: GB[gradeBook][1],
  units: PRIMARY_MATH_UNITS.filter((u) => u.gradeBook === gradeBook).sort(
    (a, b) => MATH_DOMAINS.indexOf(a.domain) - MATH_DOMAINS.indexOf(b.domain) || a.order - b.order
  ),
}));

/** 某单元当前可练的题量 */
export function unitQuestionCount(unit: SyllabusUnit, bank: Question[]): number {
  if (unit.nodeIds.length === 0) return 0;
  return bank.filter((q) => unit.nodeIds.includes(q.knowledgeNodeId)).length;
}

export const SYLLABUS_SOURCE_NOTE =
  '单元与册次转录自《沪教版小学数学 1-6 年级知识结构图（四大领域）》；原图中的重复单元按原文保留。';
