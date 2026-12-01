import { Question } from '../types/curriculum';

/**
 * 真实考题库（真人真题 / 官方样题 / 授权题库）。
 *
 * 这里是唯一允许存放"真题"的容器：
 *  - 只放来源可追溯的题目：来源机构、年份、地区、试卷名、题号必须能核对；
 *  - 不放任何由模板、程序批量拼接生成的题；
 *  - 每道题请填写 source 字段（见下方示例注释），便于合规追溯与后续下线删除。
 *
 * 模板生成题已于 2026-12-01 全部下线，见 k12Questions.ts 中的说明。
 */
export const REAL_QUESTIONS: Question[] = [
  // 示例（取消注释并替换为真实内容后才会进入题库）：
  // {
  //   id: 'q_real_sh_2024_math_12',
  //   type: 'single_choice',
  //   stage: 'junior',
  //   gradeLabel: '九年级',
  //   subject: 'math',
  //   knowledgeNodeId: 'jun_math_func',
  //   title: '2024 上海中考数学 第 12 题',
  //   stem: '（题干原文）',
  //   options: ['A 选项', 'B 选项', 'C 选项', 'D 选项'],
  //   correctIndex: 0,
  //   difficulty: '进阶',
  //   analysis: '（官方答案与解析，或你自己写的解析）',
  //   source: '2024 年上海市初中毕业统一学业考试·数学·第 12 题',
  // },
];

export default REAL_QUESTIONS;
