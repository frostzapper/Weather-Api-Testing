/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,js}'],
  theme: {
    extend: {
      colors: {
        // Strictly monochrome neutrals + muted dark blue / pale blue accents
        'ink-dark': '#111315',
        'ink-dark-muted': '#42474E',
        'ink-light': '#F5F7FA',
        'ink-light-muted': '#C7CDD6',
        'accent-dark': '#2C4A6E',
        'accent-light': '#A9C6E8',
        'surface-light': '#F4F5F7',
        'surface-dark': '#0F1216',
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        section: '48px',
        'page-margin': '32px',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        headline: ['"Space Grotesk"', 'sans-serif'],
        mono: ['"Space Mono"', 'monospace'],
        title: ['"Instrument Sans"', 'sans-serif'],
        body: ['"Instrument Sans"', 'sans-serif'],
        label: ['"Instrument Sans"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['64px', { lineHeight: '72px', letterSpacing: '-1.5px', fontWeight: '500' }],
        'display-lg-mobile': ['32px', { lineHeight: '40px', letterSpacing: '-0.75px', fontWeight: '500' }],
        'headline-lg': ['40px', { lineHeight: '48px', letterSpacing: '-0.75px', fontWeight: '500' }],
        'headline-lg-mobile': ['28px', { lineHeight: '36px', letterSpacing: '-0.5px', fontWeight: '500' }],
        'mono-lg': ['36px', { lineHeight: '44px', letterSpacing: '-0.5px', fontWeight: '400' }],
        'mono-lg-mobile': ['24px', { lineHeight: '32px', letterSpacing: '-0.25px', fontWeight: '400' }],
        'title-md': ['18px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '500' }],
        'body-md': ['15px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '150ms',
        'theme-shift': '600ms',
        'weather-enter': '1200ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'theme-shift': 'cubic-bezier(0.2, 0, 0, 1)',
        'weather-enter': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [],
};
