const zinc = {
  950: '#09090B',
  900: '#18181B',
  700: '#3F3F46',
  400: '#A1A1AA',
  50: '#FAFAFA',
} as const;

export const colors = {
  background: zinc[950],
  surface: zinc[900],
  ink: zinc[50],
  muted: zinc[400],
  line: zinc[700],
  primary: '#54208F',
  primarySoft: '#2A1B3D',
  primaryLight: '#9A6BE8',
  primaryDeep: '#2E0F5D',
  accent: '#E574ED',
  accentSoft: '#3F2149',
  warning: '#F2B1FA',
  warningSoft: '#36203F',
  warningInk: '#F1B8F8',
  white: '#FFFFFF',
  onPrimary: '#FAF6FF',
  onPrimaryMuted: '#D8C9EF',
  danger: '#FF7C9F',
} as const;
