/* 폰의 '뒤로' 단추 시험.
   예전에 네 번 고장 난 곳이다: 기록이 쌓임(8810f6d) → 고침(77e5f86) → 갤럭시에서 안 됨(b23f17f) → 아이폰에서 안내가 끝없이 반복(9fc9441).
   돌리는 법: npx playwright test e2e/back.spec.mjs
   전화 단추(tel:)는 누르지 않는다. */
import { test, expect } from "@playwright/test";

const APP = "/index.html?test";   // ?test: 버튼 사용 기록을 보내지 않음
const isIOS = page => page.evaluate(() => /iP(hone|ad|od)/.test(navigator.userAgent));
const state = page => page.evaluate(() => history.state);
const screen = id => `#${id}.on`;
const toast = page => page.locator("#exit-toast");

/* 앱 밖(빈 쪽)에 있다가 앱을 연다. '뒤로'로 빈 쪽까지 가면 앱이 닫힌 것으로 본다 */
async function open(page) {
  await page.goto("/__before");
  await page.goto(APP);
  await expect(page.locator(screen("s-main"))).toBeVisible();
}
/* 화면 빈 곳(인사말)을 한 번 누른다: 할머니가 화면을 처음 만지는 순간 */
const touch = page => page.locator("#s-main .hello").click();
/* 폰의 '뒤로' 단추 */
const back = page => page.goBack({ waitUntil: "commit" });
const closed = page => expect(page).toHaveURL(/\/__before$/);

test("화면을 누르기 전에는 '뒤로' 칸을 만들지 않는다 (안드로이드는 누르지 않고 만든 칸을 건너뛴다)", async ({ page }) => {
  await open(page);
  expect(await state(page)).toBeNull();
  await page.waitForTimeout(500);
  expect(await state(page)).toBeNull();
});

test("다른 화면에서 '뒤로'를 누르면 첫 화면으로 온다", async ({ page }) => {
  await open(page);
  await touch(page);
  await page.locator("#s-main .fix").click();
  await expect(page.locator(screen("s-setup"))).toBeVisible();
  await back(page);
  await expect(page.locator(screen("s-main"))).toBeVisible();
  await expect(toast(page)).toBeHidden();

  /* 가족 고르기 → 번호 추가로 두 화면을 거쳐도 '뒤로' 한 번이면 첫 화면 */
  await page.locator("#s-main .family").click();
  await expect(page.locator(screen("s-family"))).toBeVisible();
  await page.locator("#s-family .add").click();
  await expect(page.locator(screen("s-add"))).toBeVisible();
  await back(page);
  await expect(page.locator(screen("s-main"))).toBeVisible();
  await expect(toast(page)).toBeHidden();
});

test("화면을 여러 번 오가도 '뒤로' 기록이 쌓이지 않는다", async ({ page }) => {
  await open(page);
  await touch(page);
  const before = await page.evaluate(() => history.length);
  for (let i = 0; i < 4; i++) {
    await page.locator("#s-main .fix").click();
    await expect(page.locator(screen("s-setup"))).toBeVisible();
    await page.locator("#f-cancel").click();
    await expect(page.locator(screen("s-main"))).toBeVisible();
  }
  const grown = (await page.evaluate(() => history.length)) - before;
  expect(grown, "네 번 오갔는데 늘어난 기록 칸 수").toBeLessThanOrEqual(1);

  /* 그래서 첫 화면에서 닫을 때까지 누르는 횟수가 늘지 않는다: 안드로이드 2번, 아이폰 1번 */
  if (!(await isIOS(page))) {
    await back(page);
    await expect(page.locator(screen("s-main"))).toBeVisible();
    await expect(toast(page)).toBeVisible();
  }
  await back(page);
  await closed(page);
});

test("다른 화면에서 새로 고쳐도 첫 화면이 나오고, '뒤로'가 그 화면으로 되돌아가지 않는다", async ({ page }) => {
  await open(page);
  await touch(page);
  await page.locator("#s-main .family").click();
  await expect(page.locator(screen("s-family"))).toBeVisible();
  await page.reload();
  await expect(page.locator(screen("s-main"))).toBeVisible();
  await back(page);
  await expect(page.locator(screen("s-family"))).toBeHidden();
});

test.describe("안드로이드(갤럭시)", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    test.skip(await isIOS(page), "아이폰은 아래 '아이폰' 시험으로 본다");
  });

  test("화면을 한 번 누르면 '첫 화면' 칸이 생긴다", async ({ page }) => {
    await touch(page);
    expect(await state(page)).toEqual({ main: true });
  });

  test("첫 화면에서 '뒤로' 한 번은 안내, 한 번 더는 닫힘", async ({ page }) => {
    await touch(page);
    await back(page);
    await expect(page.locator(screen("s-main"))).toBeVisible();
    await expect(toast(page)).toBeVisible();
    await expect(toast(page)).toContainText("한 번 더 누르면");
    await back(page);
    await closed(page);
  });

  test("가족 화면에서 '뒤로'는 첫 화면(안내 없음), 그다음 '뒤로'에 안내가 뜬다", async ({ page }) => {
    await touch(page);
    await page.locator("#s-main .family").click();
    await expect(page.locator(screen("s-family"))).toBeVisible();
    await back(page);
    await expect(page.locator(screen("s-main"))).toBeVisible();
    await expect(toast(page)).toBeHidden();
    await back(page);
    await expect(toast(page)).toBeVisible();
  });

  test("안내는 3초쯤 뒤 사라지고, 화면을 다시 누른 뒤의 '뒤로'에는 안내가 다시 뜬다", async ({ page }) => {
    await touch(page);
    await back(page);
    await expect(toast(page)).toBeVisible();
    await expect(toast(page)).toBeHidden({ timeout: 5000 });
    await touch(page);
    await back(page);
    await expect(page.locator(screen("s-main"))).toBeVisible();
    await expect(toast(page)).toBeVisible();
  });
});

test.describe("아이폰", () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    test.skip(!(await isIOS(page)), "아이폰 흉내에서만 본다");
  });

  test("화면을 눌러도 '첫 화면' 칸을 만들지 않는다 (밀기 동작이 누르기로도 들어와 안내가 끝없이 반복됐던 일)", async ({ page }) => {
    const before = await page.evaluate(() => history.length);
    for (let i = 0; i < 3; i++) await touch(page);
    expect(await state(page)).toBeNull();
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("가족 화면에서 '뒤로'는 첫 화면, 닫힘 안내는 뜨지 않는다", async ({ page }) => {
    await touch(page);
    await page.locator("#s-main .family").click();
    await expect(page.locator(screen("s-family"))).toBeVisible();
    await back(page);
    await expect(page.locator(screen("s-main"))).toBeVisible();
    await expect(toast(page)).toBeHidden();
    await touch(page);                       // 밀기 동작 끝에 들어오는 누르기 흉내
    await expect(toast(page)).toBeHidden();
    expect(await state(page)).toBeNull();
    await back(page);
    await closed(page);
  });
});
