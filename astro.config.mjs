import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // الدومين لم يُحدَّد بعد (docs/08): بدون SITE_URL لا رمز QR ولا دومين على البطاقة.
  site: process.env.SITE_URL || undefined,
  output: 'static',
  // الصفحة تُجلب عند المرور على رابطها أو لمسه فقط، لا كل الصفحات مقدمًا
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: { plugins: [tailwindcss()] },
});
