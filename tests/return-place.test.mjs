// الرجوع أو reload في منتصف صفحة طويلة يعيد الزائر إلى نفس السطر (draw-later لا يغيّر الارتفاعات عندها).
import { browser, close, ok, open, wait } from './lib.mjs';

const place = () => {
  const article = [...document.querySelectorAll('main article')].find((a) => a.checkVisibility() && a.getBoundingClientRect().bottom > 200);
  return `${article.textContent.trim().slice(0, 30)} ${Math.round(article.getBoundingClientRect().top)}`;
};

for (const url of ['/duas', '/adhkar/evening']) {
  for (const how of ['reload', 'back']) {
    const page = await open(390, { url });
    for (let y = 0; y <= 3600; y += 400) {
      await page.evaluate((top) => scrollTo(0, top), y);
      await wait(60);
    }
    await wait(400);
    const before = await page.evaluate(place);
    if (how === 'reload') await page.reload({ waitUntil: 'networkidle0' });
    else {
      await page.evaluate(() => document.querySelector('footer a[href="/sources"]').click());
      await page.waitForFunction(() => location.pathname.startsWith('/sources'));
      await wait(600);
      await page.evaluate(() => history.back());
    }
    await wait(1200);
    const after = await page.evaluate(place);
    ok(`${url} ${how}: same line on screen`, before === after, `${before} | ${after}`);
    await close(page);
  }
}
await browser.close();
