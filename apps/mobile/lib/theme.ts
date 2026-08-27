/**
 * ExamPilot's notebook-inspired palette, converted 1:1 from the web app's
 * design tokens (src/styles.css, :root block — OKLCH converted to sRGB hex
 * since React Native's style engine doesn't support oklch()). Keep this file
 * as the single place mobile screens pull colour from; don't hardcode hex
 * values in components.
 *
 * This is a light-mode-only starting point for the milestone's placeholder
 * screens — no dark theme, no redesign.
 */
export const colors = {
  paper: "#F9F7F2", // warm cream background
  card: "#FFFFFF",
  ink: "#2D2A26", // primary text
  soft: "#7C7569", // secondary/muted text
  line: "#E8E2D4", // borders, dividers
  muted: "#EFEBE1", // subtle fill (chips, pressed states)
  accent: "#C05A4C", // muted terracotta
  success: "#4A7A5D", // muted sage
  warning: "#D59B2B", // muted mustard
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  label: {
    fontSize: 11,
    fontWeight: "700" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
    color: colors.soft,
  },
  title: {
    fontSize: 22,
    fontWeight: "700" as const,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 15,
    color: colors.ink,
  },
  hint: {
    fontSize: 14,
    color: colors.soft,
  },
};
