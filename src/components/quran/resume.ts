// عنصر <quran-resume>: يملأ المدخلين من التخزين. رابط الآية يفتحه قارئ السورة نفسه.
import { read } from '@/lib/storage';

class QuranResume extends HTMLElement {
  connectedCallback() {
    for (const entry of this.querySelectorAll<HTMLAnchorElement>('[data-resume]')) {
      const saved = read(entry.dataset.resume as 'lastRead' | 'bookmark');
      // اسم السورة وعدد آياتها من قائمة السور في الصفحة نفسها
      const row = saved && document.querySelector<HTMLElement>(`[data-surah-row="${saved.surah}"]`);
      if (!row || !saved || !Number.isInteger(saved.ayah) || saved.ayah < 1 || saved.ayah > Number(row.dataset.count)) continue;
      entry.href = `/quran/${saved.surah}#ayah-${saved.ayah}`;
      entry.querySelector('[data-name]')!.textContent = row.dataset.name!;
      entry.querySelector('[data-ayah-label]')!.textContent = `الآية ${saved.ayah}`;
      entry.hidden = false;
    }
  }
}

if (!customElements.get('quran-resume')) customElements.define('quran-resume', QuranResume);
