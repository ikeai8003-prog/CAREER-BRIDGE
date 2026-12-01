/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        'widescreen': '1800px',
        '3xl': '1920px',
      },
      maxWidth: {
        'widescreen': '1840px',
        '1920': '1920px',
      },
      colors: {
        // Approved Brand Color Palette
        navy: {
          DEFAULT: '#243B5A',
          50: '#F4F7FA',
          100: '#E8F0F8',
          200: '#C7D7E8',
          300: '#9FB8D3',
          400: '#5C82A6',
          500: '#345277',
          600: '#243B5A', // Primary Deep Navy
          700: '#1B2E46', // Hover Deep Navy
          800: '#152438',
          900: '#0F1A28',
        },
        dusty: {
          DEFAULT: '#D58AA0',
          50: '#FAF2F5',
          100: '#F8E8ED', // Blush Pink
          200: '#F2D1DC',
          300: '#E5AABF',
          400: '#D58AA0', // Dusty Rose
          500: '#C4748D',
          600: '#A84F70', // Rose Berry
          700: '#8E3E5C',
          800: '#712F47',
          900: '#562135',
        },
        berry: {
          DEFAULT: '#A84F70',
          50: '#FAF0F4',
          100: '#F6E2EC',
          200: '#ECC8DA',
          300: '#DFA6C2',
          400: '#CE7CA3',
          500: '#BE5E86',
          600: '#A84F70', // Rose Berry
          700: '#8B3C5B',
          800: '#6F2D47',
          900: '#551F35',
        },
        blush: {
          DEFAULT: '#F8E8ED',
          50: '#FDF8FA',
          100: '#F8E8ED',
          200: '#F2D5DE',
          300: '#EABFCF',
          400: '#DDA1B6',
          500: '#D58AA0',
        },
        powder: {
          DEFAULT: '#E8F0F8',
          50: '#F7FAFD',
          100: '#E8F0F8',
          200: '#D1E2F2',
          300: '#B4CEE8',
          400: '#92B6DC',
          500: '#7696B8',
        },
        steel: {
          DEFAULT: '#7696B8',
          50: '#F4F7FA',
          100: '#E8F0F8',
          200: '#C8D9E9',
          300: '#A2C0D9',
          400: '#87A9C7',
          500: '#7696B8', // Steel Blue
          600: '#5B7B9E',
          700: '#46617E',
          800: '#34485E',
          900: '#243B5A',
        },
        paper: '#FFFCFA', // Main Background
        surface: '#FFFFFF', // Elevated Card Background
        charcoal: '#292D35', // Primary Text
        heading: '#243B5A', // Primary Heading
        subtext: '#525666', // Secondary Text (WCAG AA Compliant 7.28:1)
        muted: '#525666', // Muted Text (WCAG AA Compliant 7.28:1)
        placeholder: '#5E6475', // Input Placeholder (WCAG AA Compliant 5.9:1)
        line: '#E9E4E5', // Border
        'focus-ring': '#0F766E', // Accessible Focus Ring

        // Seamless Brand Palette Aliases
        brand: {
          50: '#F4F7FA',
          100: '#E8F0F8',
          200: '#C7D7E8',
          300: '#9FB8D3',
          400: '#5C82A6',
          500: '#345277',
          600: '#243B5A', // Deep Navy
          700: '#1B2E46', // Darker Navy
          800: '#152438',
          900: '#0F1A28',
        },
        rosebud: {
          50: '#FAF2F5',
          100: '#F8E8ED', // Blush Pink
          200: '#F2D1DC',
          300: '#E5AABF',
          400: '#D58AA0', // Dusty Rose
          500: '#D58AA0', // Dusty Rose
          600: '#A84F70', // Rose Berry
          700: '#8E3E5C',
          800: '#712F47',
        },
        skysoft: {
          50: '#F7FAFD',
          100: '#E8F0F8', // Powder Blue
          200: '#D1E2F2',
          300: '#B4CEE8',
          400: '#92B6DC',
          500: '#7696B8', // Steel Blue
          600: '#5B7B9E',
          700: '#46617E',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        heading: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(36, 59, 90, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.03)',
        'card': '0 8px 24px -4px rgba(36, 59, 90, 0.06), 0 2px 8px -2px rgba(0, 0, 0, 0.03)',
        'glow': '0 0 20px rgba(213, 138, 160, 0.25)',
        'navy-glow': '0 0 20px rgba(36, 59, 90, 0.18)',
      }
    },
  },
  plugins: [],
}
