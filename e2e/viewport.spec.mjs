/* 첫 화면이 폰 화면 한 장에 다 들어오는지 보는 시험.
   예전에 작은 화면용 높이 숫자를 손으로 세 번 바꿨다(34737ba, a537fa7, c84c757).
   돌리는 법: npx playwright test e2e/viewport.spec.mjs
   글꼴이 진짜 폰과 달라서 몇 픽셀 차이는 날 수 있다. */
import { test, expect } from "@playwright/test";

const APP = "/index.html?test";
/* [가로, 세로]. 541~547은 예전에 스크롤이 생겼던 높이, 561·601·761은 화면을 줄이는 경계(560·600·760) 바로 위 */
const SIZES = [
  [360, 541], [360, 544], [360, 547], [360, 560], [360, 561],
  [360, 600], [360, 601], [360, 640], [375, 667], [360, 740],
  [360, 760], [360, 761], [390, 844], [412, 915],
];

for (const [w, h] of SIZES) {
  test(`첫 화면이 ${w}×${h} 화면 한 장에 들어온다`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(APP);
    await expect(page.locator("#s-main.on")).toBeVisible();
    const r = await page.evaluate(() => {
      const se = document.scrollingElement;
      const items = [...document.querySelectorAll("#s-main .hello, #s-main .big, #s-main button")].map(el => {
        const b = el.getBoundingClientRect();
        return { name: el.textContent.trim().replace(/\s+/g, " ").slice(0, 14), top: b.top, bottom: b.bottom, left: b.left, right: b.right, height: b.height };
      });
      return { vh: window.innerHeight, vw: window.innerWidth, scrollH: se.scrollHeight, scrollW: se.scrollWidth, items };
    });
    expect(r.items.length, "첫 화면의 인사말·단추 개수").toBeGreaterThanOrEqual(5);
    expect(r.scrollH, "아래로 밀 것이 없어야 한다 (쪽 높이 ≤ 화면 높이)").toBeLessThanOrEqual(r.vh);
    expect(r.scrollW, "옆으로 밀 것이 없어야 한다").toBeLessThanOrEqual(r.vw);
    for (const it of r.items) {
      expect(it.height, `'${it.name}' 이(가) 보여야 한다`).toBeGreaterThan(0);
      expect(it.top, `'${it.name}' 위쪽이 화면 안`).toBeGreaterThanOrEqual(-0.5);
      expect(it.bottom, `'${it.name}' 아래쪽이 화면 안`).toBeLessThanOrEqual(r.vh + 0.5);
      expect(it.left, `'${it.name}' 왼쪽이 화면 안`).toBeGreaterThanOrEqual(-0.5);
      expect(it.right, `'${it.name}' 오른쪽이 화면 안`).toBeLessThanOrEqual(r.vw + 0.5);
    }
  });
}
