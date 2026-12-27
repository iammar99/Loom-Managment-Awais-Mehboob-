/** @type {import('tailwindcss').Config} */

const color = (name) => `rgb(var(--color-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: color('primary'),
          dark: color('primary-dark'),
        },
        secondary: color('secondary'),
        accent: color('accent'),
        background: color('background'),
        surface: color('surface'),
        content: {
          DEFAULT: color('text'),
          muted: color('text-muted'),
        },
        line: color('border'),
        success: color('success'),
        error: color('error'),
      },
    },
  },
  plugins: [],
}