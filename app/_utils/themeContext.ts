/**
 * themeContext.ts
 * Brand colors: Primary #0B3D26, Secondary #70DBA9
 *
 * Tailwind classes this enables:
 *   bg-primary, text-primary, border-primary, ring-primary
 *   bg-primary-50 ... bg-primary-900
 *   bg-secondary, bg-secondary-100, text-secondary-700, etc.
 */

export const colors = {
  primary: {
    DEFAULT: "#0B3D26",
    50: "#E6F8EF",
    100: "#C2EFD8",
    200: "#8FE2B9",
    300: "#52D193",
    400: "#1DBE77",
    500: "#04A75B", // base
    600: "#038A4A",
    700: "#036D3B",
    800: "#03512D",
    900: "#023820",
  },
  secondary: {
    DEFAULT: "#70DBA9",
    50: "#F0FBF6",
    100: "#DDF6EA",
    200: "#BBEDD5",
    300: "#96E4C0",
    400: "#70DBA9", // base
    500: "#4CC98E",
    600: "#35AA72",
    700: "#2B8859",
    800: "#256B48",
    900: "#1F583C",
  },
  surface: {
    DEFAULT: "#FFFFFF",
    muted: "#ECF9F3",
  },
  ink: {
    DEFAULT: "#0B3D26",
    muted: "#4B6B5A",
  },
} as const;

export const theme = {
  extend: {
    colors,
    fontFamily: {
      sans: ["var(--font-google-sans-flex)", "ui-sans-serif", "system-ui", "sans-serif"],
      body: ["var(--font-google-sans-flex)", "ui-sans-serif", "system-ui", "sans-serif"],
      title: ["var(--font-geist)", "ui-sans-serif", "system-ui", "sans-serif"],
      mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
    },
    borderRadius: {
      card: "0.75rem",
    },
    boxShadow: {
      card: "0 1px 3px rgba(4, 167, 91, 0.12), 0 1px 2px rgba(0, 0, 0, 0.06)",
    },
  },
} as const;

export default theme;