/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/renderer/**/*.{html,js}', './app/renderer/js/**/*.js'],
  theme: {
    extend: {
      colors: {
        'neon-green': '#4a9c5d',
        'neon-cyan': '#5a9ca8',
        'neon-pink': '#9c5a8c',
        'neon-yellow': '#9c9c5a',
        'neon-orange': '#9c7a4a',
        'terminal-bg': '#0a0f0a',
        'terminal-dim': '#121212',
        'terminal-bright': '#1a1a1a',
        'warning-amber': '#b8a030',
        'alert-red': '#a03030',
      },
      fontFamily: {
        'terminal': ['"Courier New"', 'Courier', 'monospace'],
        'retro': ['"Arial Black"', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        'neon-green': '0 0 5px #4a9c5d, 0 0 10px #4a9c5d, 0 0 20px #4a9c5d',
        'neon-cyan': '0 0 5px #5a9ca8, 0 0 10px #5a9ca8, 0 0 20px #5a9ca8',
        'neon-pink': '0 0 5px #9c5a8c, 0 0 10px #9c5a8c, 0 0 20px #9c5a8c',
        'glow': '0 0 10px rgba(74, 156, 93, 0.5)',
      },
      animation: {
        'glitch': 'glitch 0.3s infinite',
        'scanline': 'scanline 8s linear infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        glitch: {
          '0%, 100%': { transform: 'translate(0)' },
          '20%': { transform: 'translate(-2px, 2px)' },
          '40%': { transform: 'translate(-2px, -2px)' },
          '60%': { transform: 'translate(2px, 2px)' },
          '80%': { transform: 'translate(2px, -2px)' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
      },
    },
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: [
      {
        marathon: {
          "primary": "#5a7a6a",
          "secondary": "#6a6a6a",
          "accent": "#7a7a7a",
          "neutral": "#1a1a1a",
          "base-100": "#0a0a0a",
          "base-200": "#121212",
          "base-300": "#1a1a1a",
          "info": "#6a6a6a",
          "success": "#5a7a6a",
          "warning": "#7a6a3a",
          "error": "#7a3a3a",
        },
      },
    ],
    darkTheme: 'marathon',
  },
};
