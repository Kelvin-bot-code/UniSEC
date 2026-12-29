/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        campus: {
          dark: '#0B0F17',
          surface: '#121826',
          card: '#182234',
          border: '#24324D',
          muted: '#8B9BB4',
          accent: '#6366F1', // Indigo / Cyber Anime
          accentGlow: '#818CF8',
          emerald: '#10B981', // Trust verified
          gold: '#F59E0B',    // Coins / Stakes
          rose: '#F43F5E',    // Alerts & Ghosting penalty
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        anime: ['Outfit', 'sans-serif'],
        display: ['MangoGrotesque', 'Outfit', 'sans-serif'],
      },
      boxShadow: {
        'glow-indigo': '0 0 25px -5px rgba(99, 102, 241, 0.4)',
        'glow-gold': '0 0 25px -5px rgba(245, 158, 11, 0.35)',
        'glow-emerald': '0 0 25px -5px rgba(16, 185, 129, 0.35)',
      }
    },
  },
  plugins: [],
}
