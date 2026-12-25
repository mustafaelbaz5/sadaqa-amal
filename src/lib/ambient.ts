// الحركة الدائمة (loop): تعمل فقط والعنصر ظاهر على الشاشة، ويوقفها الزائر من أسفل الصفحة.
// أي عنصر عليه data-ambient تتوقف حركات CSS داخله خارج الشاشة (القاعدة في global.css).
const KEY = 'sa:still';
const root = document.documentElement;
let observer: IntersectionObserver | undefined;

function storedStill(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function setStill(still: boolean): void {
  root.toggleAttribute('data-still', still);
  document.querySelectorAll('[data-motion-toggle]').forEach((button) => {
    button.textContent = still ? 'تشغيل الحركة' : 'إيقاف الحركة';
  });
}

function toggle(): void {
  const still = !root.hasAttribute('data-still');
  setStill(still);
  try {
    if (still) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // التخزين مقفول: يسري الاختيار حتى إعادة التحميل
  }
}

function start(): void {
  observer?.disconnect();
  observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) target.toggleAttribute('data-visible', isIntersecting);
  });
  document.querySelectorAll('[data-ambient]').forEach((element) => observer!.observe(element));
  document.querySelectorAll('[data-motion-toggle]').forEach((button) => button.addEventListener('click', toggle));
  setStill(root.hasAttribute('data-still') || storedStill());
}

// يعمل عند أول فتح وبعد كل تنقل بـClientRouter
document.addEventListener('astro:page-load', start);
