import { defineConfig } from 'vite'

export default defineConfig({
  // Relative Pfade, damit der Build auch in einem Unterordner läuft (z. B. GitHub Pages).
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'huepfer.html', 'klangwunder.html'] } },
})
