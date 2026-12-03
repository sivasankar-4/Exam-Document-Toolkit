/** @type {import('tailwindcss').Config} */
// Design tokens live as CSS variables in src/index.css (UI spec §2.2).
// This config only maps token names to utilities — no scattered literals
// in components. The `brand` and `slate` scales are retained as aliases
// onto the token palette so existing class names resolve to the new tokens.
const grayScale = {
  50: 'var(--color-bg-subtle)',
  100: '#F2F4F7',
  200: 'var(--color-border)',
  300: 'var(--color-border-strong)',
  400: 'var(--color-text-muted)',
  500: 'var(--color-text-secondary)',
  600: '#475467',
  700: '#344054',
  800: '#1D2939',
  900: 'var(--color-text)',
  950: '#101828',
};

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          subtle: 'var(--color-primary-subtle)',
        },
        navy: 'var(--color-navy)',
        ink: 'var(--color-text)',
        secondary: 'var(--color-text-secondary)',
        muted: 'var(--color-text-muted)',
        subtle: 'var(--color-bg-subtle)',
        surface: 'var(--color-surface)',
        line: {
          DEFAULT: 'var(--color-border)',
          strong: 'var(--color-border-strong)',
        },
        success: {
          DEFAULT: 'var(--color-success)',
          subtle: 'var(--color-success-subtle)',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          subtle: 'var(--color-warning-subtle)',
          text: 'var(--color-warning-text)',
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          subtle: 'var(--color-danger-subtle)',
        },
        info: {
          DEFAULT: 'var(--color-info)',
          subtle: 'var(--color-info-subtle)',
        },
        // Backwards-compatible aliases onto the token palette.
        brand: {
          50: 'var(--color-primary-subtle)',
          100: '#DCE9F8',
          200: '#B9D2F0',
          300: '#8FB2E2',
          400: '#5B87C6',
          500: '#35619F',
          600: '#1F4E96',
          700: 'var(--color-primary)',
          800: 'var(--color-primary-hover)',
          900: 'var(--color-navy)',
          950: '#101E33',
        },
        slate: grayScale,
        gray: grayScale,
      },
      fontFamily: {
        sans: [
          '"Inter Variable"',
          'Inter',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        md: '10px',
        lg: '14px',
        card: '14px',
        xl: '18px',
      },
      boxShadow: {
        sm: '0 1px 2px rgb(23 32 51 / 0.05)',
        DEFAULT: '0 1px 3px rgb(23 32 51 / 0.06)',
        lg: '0 12px 32px -12px rgb(23 32 51 / 0.18)',
      },
      maxWidth: {
        content: '1200px',
        reading: '820px',
      },
    },
  },
  plugins: [],
};
