import { Platform } from 'react-native';

export const colors = {
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F4F9',
  border: '#E6EAF0',
  borderLight: '#EEF1F5',

  primary: '#2563EB',
  primaryPressed: '#1D4ED8',
  primarySoft: '#EEF4FF',
  primaryBorder: '#C7D7FE',

  text: '#0B1220',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  white: '#FFFFFF',

  info: '#2563EB',
  infoSoft: '#EEF4FF',
  success: '#15803D',
  successSoft: '#EAF7EE',
  warning: '#B45309',
  warningSoft: '#FEF5E7',
  danger: '#C81E1E',
  dangerSoft: '#FDECEC',
  dangerBorder: '#F8C9CB',
  neutral: '#6B7280',
  neutralSoft: '#F1F3F6',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radii = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export const shadow = Platform.select({
  ios: {
    shadowColor: '#0B1220',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  default: { elevation: 2 },
});
