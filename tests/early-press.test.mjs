// ضغطة أثناء حركة الانتقال بين الصفحات تصل إلى الصفحة الجديدة مرة واحدة، بالماوس وباللمس.
import { browser, close, ok, open, wait } from './lib.mjs';

for (const touch of [false, true]) {
  for (const delay of [0, 150, 700]) {
    const page = await open(390, { url: '/adhkar', touch });
    await page.evaluate(() => {
      window.arrived = new Promise((resolve) => document.addEventListener('astro:page-load', resolve, { once: true }));
      document.querySelector('a[href="/tasbeeh"]').click();
    });
    await page.evaluate(() => window.arrived);
    await page.waitForSelector('tasbeeh-board[data-ready]');
    const [x, y] = await page.$eval('[data-count]', (e) => {
      const box = e.getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    });
    await wait(delay);
    await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await wait(300);
    const count = await page.$eval('[data-count]', (e) => e.textContent);
    ok(`${touch ? 'touch' : 'mouse'} ${delay}ms after arriving: press counts once`, count === '1' && !page.errors.length, `${count} ${page.errors.join()}`);
    await close(page);
  }
}
await browser.close();
