/**
 * TypeScript mirror of the tokens that JavaScript needs (charts, media queries).
 * The source of truth is src/styles/tokens.css; keep the two in step.
 */

export const breakpoints = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const

export const chartPalette = [
  '#4f46e5', // indigo
  '#0ea5e9', // sky
  '#14b8a6', // teal
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#f43f5e', // rose
  '#64748b', // slate
  '#84cc16', // lime
] as const

/** Fixed colours for statuses so the same status looks the same in every chart. */
export const statusColors = {
  draft: '#98a2b3',
  submitted: '#0ea5e9',
  shortlisted: '#6366f1',
  evaluation: '#f59e0b',
  approved: '#12b76a',
  implemented: '#027a48',
  parked: '#64748b',
  rejected: '#f04438',
} as const

export const chartTheme = {
  grid: '#eef1f6',
  axis: '#98a2b3',
  axisLabel: '#667085',
  tick: 11,
  tooltipBg: '#0f1a3d',
  tooltipFg: '#ffffff',
  fontFamily: '"Inter Variable", Inter, ui-sans-serif, system-ui, sans-serif',
} as const

export const colors = {
  primary600: '#4f46e5',
  ai600: '#7c3aed',
  navy900: '#0f1a3d',
  fgMuted: '#667085',
  border: '#e4e8f0',
} as const
