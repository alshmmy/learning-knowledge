import React from 'react';
import { ArrowDown, Database, GitBranch, Layers, Server } from 'lucide-react';

const TECH_STACK_ROWS = [
  {
    layer: '前端与图谱可视化',
    choice: 'React 19 + TypeScript + Tailwind CSS + AntV G6 / Cytoscape.js',
    rationale: '支持大规模 K12 有向无环图(DAG)力导向与学段分层混合布局，配合 KaTeX 精准渲染数理化公式。',
  },
  {
    layer: '知识图谱存储引擎',
    choice: 'Neo4j 或 NebulaGraph（图数据库）',
    rationale: '原生高效执行多跳图查询（例如：高中错题 → 2跳回溯初中前置公式 → 跨学科物理/地理关联节点），毫秒级返回溯源链路。',
  },
  {
    layer: '题库、学情与语义检索',
    choice: 'PostgreSQL + pgvector 向量扩展',
    rationale: '强一致性存储千万级试题、作答流水与错题本；借助 pgvector 实现基于题目语义相似度的“同类型拓展题”秒级召回。',
  },
  {
    layer: '认知诊断与知识追踪',
    choice: 'BKT（贝叶斯知识追踪）+ DKT / IRT 项目反应理论',
    rationale: '不仅统计做对率，更通过题目难度参数与作答序列动态估计每个知识点掌握概率，避免盲目刷题。',
  },
  {
    layer: 'AI 错因诊断与智能命题',
    choice: '大模型结构化推理（Gemini / 领域微调模型）+ RAG 校本题库',
    rationale: '结合 OCR 拍照识题，对学生错选/错解步骤进行精准归因；严格基于图谱约束与结构化 Schema 组卷，杜绝超纲与幻觉。',
  },
];

const ROADMAP_PHASES = [
  {
    phase: '阶段一：核心闭环与课标图谱成型（第 1–4 周）',
    goal: '跑通“学段-学科分类练题 → 错因自动归档 → 知识图谱溯源 → 错题重练组卷”最小可用闭环',
    deliverables: [
      '依据教育部义务教育及普通高中新课标，梳理全 10 科约 1,500–2,500 个原子知识点及前置依赖边',
      '建立每道题的“选项级错因标签映射表”（Option-Level Error Tagging），实现不依赖昂贵算力的毫秒级初筛诊断',
      '上线交互式分学段知识图谱、错题重练自动组卷与 14 天个人学习进步报告',
    ],
  },
  {
    phase: '阶段二：图谱与学情数据后端化（第 5–10 周）',
    goal: '引入图数据库与知识追踪算法，支持跨设备同步、真实校本/区域级海量题库检索',
    deliverables: [
      '将静态 JSON 图谱迁移至 Neo4j + PostgreSQL 双引擎，支持 3 跳以内跨学科关联实时推演',
      '接入 pgvector 向量索引，实现“错一题推三题”（1道前置基础补漏 + 1道同类变式 + 1道跨科融合拓展）',
      '部署 BKT 贝叶斯知识追踪定时任务，结合艾宾浩斯遗忘曲线自动生成每日错题重练提醒卷',
    ],
  },
  {
    phase: '阶段三：多模态批改与自适应教学平台（第 11 周起）',
    goal: '扩展手写主观题拍照批改、班级学情热力图及教师端精准讲评系统',
    deliverables: [
      '接入多模态视觉模型解析纸质试卷拍照上传（OCR + 公式识别），自动切割错题并挂载至图谱节点',
      '按班级/年级聚合高频薄弱链路，为教师提供“共性错因前置知识回溯讲义”一键生成',
      '引入 IRT 难度自适应出卷算法，随学生熟练度动态微调重练卷压轴题比例',
    ],
  },
];

export const ArchitectureBlueprintView: React.FC = () => {
  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
          系统架构设计建议与工程实现路径
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          针对“中国小学到高中全科知识关联 + 错因溯源 + 错题重练组卷 + 个性化进步报告”的业务特征，推荐采用「图数据库存脉络 + 向量库推拓展 + 知识追踪控节奏 + 大模型做深度归因」的四位一体混合架构。
        </p>
      </div>

      {/* Layered Architecture Diagram */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          推荐生产级分层架构拓扑
        </h2>

        <div className="grid grid-cols-1 gap-3">
          {/* Layer 1 */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
              <Layers className="w-4 h-4" />
              1. 接入与交互表现层（Web / 小程序 / 平板端）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs text-slate-700">
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">K12 知识图谱画布</div>
                <div className="text-slate-500 mt-0.5">AntV G6 / SVG 分层力导向</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">沉浸式做题与公式排版</div>
                <div className="text-slate-500 mt-0.5">KaTeX + OCR 拍照录题</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">错题重练组卷考场</div>
                <div className="text-slate-500 mt-0.5">计时答题卡 + 错题状态机</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">学情可视化报告</div>
                <div className="text-slate-500 mt-0.5">雷达图 / 14天清零趋势</div>
              </div>
            </div>
          </div>

          <div className="flex justify-center text-slate-400">
            <ArrowDown className="w-4 h-4" />
          </div>

          {/* Layer 2 */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 mb-2">
              <Server className="w-4 h-4" />
              2. 智能诊断、组卷与图谱推理服务层（API Gateway + 微服务）
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700">
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">图谱溯源引擎</div>
                <div className="text-slate-500 mt-0.5">沿前置边逆向定位初中/小学薄弱基石，输出跨科桥梁</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">双引擎错因诊断</div>
                <div className="text-slate-500 mt-0.5">选项规则标签秒级响应 + 大模型 JSON Schema 深度解析</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">自适应组卷调度器</div>
                <div className="text-slate-500 mt-0.5">遗忘曲线权重 + 原题/前置补漏/变式拓展配比约束</div>
              </div>
            </div>
          </div>

          <div className="flex justify-center text-slate-400">
            <ArrowDown className="w-4 h-4" />
          </div>

          {/* Layer 3 */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
              <Database className="w-4 h-4" />
              3. 多模数据存储与认知计算层
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700">
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">Neo4j / NebulaGraph</div>
                <div className="text-slate-500 mt-0.5">存《知识点—前置—跨科》三元组与权重</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">PostgreSQL + pgvector</div>
                <div className="text-slate-500 mt-0.5">存题库、作答日志、错题本及题干语义向量</div>
              </div>
              <div className="bg-white border border-slate-200 rounded p-2.5">
                <div className="font-semibold text-slate-900">BKT / IRT 认知模型</div>
                <div className="text-slate-500 mt-0.5">实时更新学生各节点隐藏掌握概率 P(L)</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Stack Selection Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">
            关键技术选型建议对比
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                <th className="py-3 px-6 font-semibold w-48">技术层级</th>
                <th className="py-3 px-6 font-semibold w-72">推荐选型</th>
                <th className="py-3 px-6 font-semibold">核心选型理由与教研价值</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {TECH_STACK_ROWS.map((row) => (
                <tr key={row.layer} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-6 font-semibold text-slate-900 align-top">
                    {row.layer}
                  </td>
                  <td className="py-3.5 px-6 font-mono text-xs text-blue-800 align-top">
                    {row.choice}
                  </td>
                  <td className="py-3.5 px-6 text-slate-600 leading-relaxed align-top">
                    {row.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3-Phase Implementation Roadmap */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-blue-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            分阶段工程落地路径
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {ROADMAP_PHASES.map((item) => (
            <div
              key={item.phase}
              className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg space-y-2.5"
            >
              <div className="text-sm font-semibold text-slate-900">{item.phase}</div>
              <p className="text-xs text-blue-800 font-medium leading-relaxed">
                目标：{item.goal}
              </p>
              <ul className="space-y-1.5 pt-1 text-xs text-slate-600 list-disc pl-4 leading-relaxed">
                {item.deliverables.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
