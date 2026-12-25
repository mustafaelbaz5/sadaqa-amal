import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // لم يُحدَّد الدومين بعد، لذلك لا توجد قيمة site.
  output: 'static',
  vite: { plugins: [tailwindcss()] },
});
