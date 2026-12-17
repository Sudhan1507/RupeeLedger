export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  income: string;
  incomeBg: string;
  expense: string;
  expenseBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  tabBar: string;
  tabBarBorder: string;
}

export const LightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#10B981',
  primaryText: '#FFFFFF',
  income: '#059669',
  incomeBg: '#ECFDF5',
  expense: '#E11D48',
  expenseBg: '#FFF1F2',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
};

export const DarkColors: ThemeColors = {
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#334155',
  border: '#334155',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#64748B',
  primary: '#10B981',
  primaryText: '#0F172A',
  income: '#34D399',
  incomeBg: '#064E3B',
  expense: '#FB7185',
  expenseBg: '#881337',
  warning: '#FBBF24',
  warningBg: '#78350F',
  danger: '#F87171',
  dangerBg: '#7F1D1D',
  tabBar: '#1E293B',
  tabBarBorder: '#334155',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;
