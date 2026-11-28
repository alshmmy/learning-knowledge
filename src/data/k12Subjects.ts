import { StageId, SubjectId } from '../types/curriculum';

export const STAGES: {
  id: StageId;
  label: string;
  grades: string;
  description: string;
}[] = [
  {
    id: 'primary',
    label: '小学阶段',
    grades: '1-6 年级',
    description: '具象认知、数感语言与科学启蒙',
  },
  {
    id: 'junior',
    label: '初中阶段',
    grades: '7-9 年级',
    description: '抽象建模、逻辑推理与分科奠基',
  },
  {
    id: 'senior',
    label: '高中阶段',
    grades: '10-12 年级',
    description: '系统综合、跨科迁移与高阶思辨',
  },
];

export const SUBJECTS: {
  id: SubjectId;
  label: string;
  shortLabel: string;
  stages: StageId[];
  colorHex: string;
  softBg: string;
  textHex: string;
}[] = [
  {
    id: 'math',
    label: '数学',
    shortLabel: '数',
    stages: ['primary', 'junior', 'senior'],
    colorHex: '#2563EB',
    softBg: '#EFF6FF',
    textHex: '#1D4ED8',
  },
  {
    id: 'chinese',
    label: '语文',
    shortLabel: '语',
    stages: ['primary', 'junior', 'senior'],
    colorHex: '#B45309',
    softBg: '#FFFBEB',
    textHex: '#92400E',
  },
  {
    id: 'english',
    label: '英语',
    shortLabel: '英',
    stages: ['primary', 'junior', 'senior'],
    colorHex: '#0F766E',
    softBg: '#F0FDFA',
    textHex: '#115E59',
  },
  {
    id: 'science',
    label: '科学',
    shortLabel: '科',
    stages: ['primary'],
    colorHex: '#0284C7',
    softBg: '#F0F9FF',
    textHex: '#0369A1',
  },
  {
    id: 'physics',
    label: '物理',
    shortLabel: '物',
    stages: ['junior', 'senior'],
    colorHex: '#4F46E5',
    softBg: '#EEF2FF',
    textHex: '#4338CA',
  },
  {
    id: 'chemistry',
    label: '化学',
    shortLabel: '化',
    stages: ['junior', 'senior'],
    colorHex: '#059669',
    softBg: '#ECFDF5',
    textHex: '#047857',
  },
  {
    id: 'biology',
    label: '生物',
    shortLabel: '生',
    stages: ['junior', 'senior'],
    colorHex: '#16A34A',
    softBg: '#F0FDF4',
    textHex: '#15803D',
  },
  {
    id: 'history',
    label: '历史',
    shortLabel: '史',
    stages: ['junior', 'senior'],
    colorHex: '#9333EA',
    softBg: '#FAF5FF',
    textHex: '#7E22CE',
  },
  {
    id: 'geography',
    label: '地理',
    shortLabel: '地',
    stages: ['junior', 'senior'],
    colorHex: '#0891B2',
    softBg: '#ECFEFF',
    textHex: '#0E7490',
  },
  {
    id: 'politics',
    label: '道法/政治',
    shortLabel: '政',
    stages: ['primary', 'junior', 'senior'],
    colorHex: '#DC2626',
    softBg: '#FEF2F2',
    textHex: '#B91C1C',
  },
];

export const SUBJECT_MAP = Object.fromEntries(
  SUBJECTS.map((s) => [s.id, s])
) as Record<SubjectId, (typeof SUBJECTS)[number]>;

export const STAGE_MAP = Object.fromEntries(
  STAGES.map((s) => [s.id, s])
) as Record<StageId, (typeof STAGES)[number]>;
