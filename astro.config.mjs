import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // الدومين لم يُحدَّد بعد (docs/08): بدون SITE_URL لا رمز QR ولا دومين على البطاقة.
  site: process.env.SITE_URL || undefined,
  output: 'static',
  vite: { plugins: [tailwindcss()] },
});
