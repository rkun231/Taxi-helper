/* '연락처에서 가져오기' 단추 시험 ('번호 추가' 화면과 '가족 번호 설정' 화면).
   진짜 연락처 창은 시험에서 열 수 없어서, 폰의 연락처 고르기(navigator.contacts.select)를 가짜로 바꿔 끼운다.
   가짜를 끼우지 않으면 시험 브라우저는 연락처 고르기를 지원하지 않는 폰(아이폰 사파리 등)과 같다.
   돌리는 법: npx playwright test e2e/contacts.spec.mjs
   아래 이름·번호는 모두 지어낸 것이다. 전화 단추(tel:)는 누르지 않는다. */
import { test, expect } from "@playwright/test";

const APP = "/index.html?test";   // ?test: 버튼 사용 기록을 보내지 않음
const KEY = "taxi-helper-family-v2";

/* 연락처 고르기를 지원하는 폰 흉내. 고른 결과는 answer() 로 정한다("reject" 면 연락처 창이 열리지 않은 것) */
async function fakeContacts(page) {
  await page.addInitScript(() => {
    window.__calls = [];
    window.__answer = [];
    Object.defineProperty(navigator, "contacts", {
      configurable: true,
      value: {
        getProperties: async () => ["name", "tel"],
        select: async (props, opts) => {
          window.__calls.push({ props, opts });
          if (window.__answer === "reject") throw new DOMException("열 수 없음", "InvalidStateError");
          return window.__answer;
        },
      },
    });
  });
}
const answer = (page, a) => page.evaluate(v => { window.__answer = v; }, a);
const calls = page => page.evaluate(() => window.__calls);
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

/* 앱 오류와 앱 밖으로 나가는 요청을 모은다. 연락처를 고른 뒤에도 둘 다 없어야 한다 */
function watch(page) {
  const w = { errors: [], outside: [] };
  page.on("pageerror", e => w.errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") w.errors.push(m.text()); });
  page.on("request", r => { if (!r.url().startsWith("http://127.0.0.1:")) w.outside.push(r.url()); });
  return w;
}
const clean = w => { expect(w.errors, "앱 오류").toEqual([]); expect(w.outside, "앱 밖으로 나간 요청").toEqual([]); };

async function openAdd(page) {
  await page.goto(APP);
  await page.locator("#s-main .family").click();
  await page.locator("#s-family .add").click();
  await expect(page.locator("#s-add.on")).toBeVisible();
}
async function openSetup(page) {
  await page.goto(APP);
  await page.locator("#s-main .fix").click();
  await expect(page.locator("#s-setup.on")).toBeVisible();
}
const pick = (page, where) => page.locator(`#pk-${where} .pick`);
const msg = (page, where) => page.locator(`#pk-${where} .pick-msg`);
const row = (page, n) => page.locator("#f-family .pair").nth(n - 1);

test.describe("연락처 고르기를 지원하지 않는 폰 (아이폰 사파리 등)", () => {
  test("두 화면 모두 단추 대신 '손으로 적어 주세요' 안내가 보이고, 오류가 없다", async ({ page }) => {
    const w = watch(page);
    await openAdd(page);
    await expect(pick(page, "add")).toBeHidden();
    await expect(page.locator("#pk-add .pick-off")).toBeVisible();
    await expect(page.locator("#pk-add .pick-off")).toContainText("손으로 적어 주세요");
    /* 손으로 넣는 원래 흐름은 그대로 */
    await page.locator("#a-label").fill("이웃집");
    await page.locator("#a-phone").fill("01000000007");
    await page.locator("#s-add .save").click();
    await expect(page.locator("#s-family.on .fam-btn")).toHaveText(/이웃집/);

    await openSetup(page);
    await expect(pick(page, "setup")).toBeHidden();
    await expect(page.locator("#pk-setup .pick-off")).toBeVisible();
    clean(w);
  });
});

test.describe("연락처 고르기를 지원하는 폰 (안드로이드 크롬 흉내)", () => {
  test.beforeEach(async ({ page }) => { await fakeContacts(page); });

  test("번호 추가: 한 사람을 고르면 이름·번호가 채워지고, '추가하기'로 저장된다", async ({ page }) => {
    const w = watch(page);
    await openAdd(page);
    await expect(page.locator("#pk-add .pick-off")).toBeHidden();
    await answer(page, [{ name: ["이웃집 아저씨"], tel: ["+82 10-0000-0001"] }]);
    await pick(page, "add").click();
    await expect(page.locator("#a-label")).toHaveValue("이웃집 아저씨");
    await expect(page.locator("#a-phone")).toHaveValue("010-0000-0001");
    await expect(msg(page, "add")).toContainText("추가하기");
    /* 이름과 번호만, 한 사람만 달라고 한다 */
    expect(await calls(page)).toEqual([{ props: ["name", "tel"], opts: { multiple: false } }]);
    /* 채우기만 하고 저장은 아직 안 됨 */
    expect(await saved(page)).toBeNull();

    await page.locator("#s-add .save").click();
    const btn = page.locator("#s-family.on .fam-btn", { hasText: "이웃집 아저씨" });
    await expect(btn).toHaveAttribute("href", "tel:01000000001");
    expect((await saved(page)).find(f => f.label === "이웃집 아저씨").phone).toBe("01000000001");
    clean(w);
  });

  test("번호 추가: 연락처 창을 그냥 닫으면(취소) 적어 둔 칸이 그대로다", async ({ page }) => {
    const w = watch(page);
    await openAdd(page);
    await page.locator("#a-label").fill("외삼촌");
    await page.locator("#a-phone").fill("01000000009");
    await answer(page, []);
    await pick(page, "add").click();
    await expect.poll(() => calls(page).then(c => c.length)).toBe(1);
    await expect(page.locator("#a-label")).toHaveValue("외삼촌");
    await expect(page.locator("#a-phone")).toHaveValue("010-0000-0009");
    await expect(msg(page, "add")).toBeHidden();
    await expect(page.locator("#a-err")).toBeHidden();
    clean(w);
  });

  test("번호 추가: 손으로 적은 호칭은 지우지 않고 번호만 채운다", async ({ page }) => {
    await openAdd(page);
    await page.locator("#a-label").fill("외삼촌");
    await answer(page, [{ name: ["가짜 이름"], tel: ["010-0000-0002"] }]);
    await pick(page, "add").click();
    await expect(page.locator("#a-phone")).toHaveValue("010-0000-0002");
    await expect(page.locator("#a-label")).toHaveValue("외삼촌");
  });

  test("번호 추가: 번호가 여러 개면 넣을 번호를 고른다 (겹치는 번호는 하나, 휴대폰이 위)", async ({ page }) => {
    await openAdd(page);
    await answer(page, [{ name: ["둘째"], tel: ["062-000-0000", "010-0000-0003", "+82 10-0000-0003"] }]);
    await pick(page, "add").click();
    const nums = page.locator("#pk-add .pick-num");
    await expect(nums).toHaveText(["010-0000-0003", "062-000-0000"]);
    await expect(msg(page, "add")).toContainText("2개");
    await expect(page.locator("#a-phone")).toHaveValue("");   // 고르기 전에는 채우지 않음
    await nums.nth(1).click();
    await expect(page.locator("#a-phone")).toHaveValue("062-000-0000");
    await expect(page.locator("#a-label")).toHaveValue("둘째");
    await expect(page.locator("#pk-add .pick-list")).toBeHidden();
  });

  test("번호 추가: 가져온 번호도 원래 번호 검사를 거친다 (010 자리 수가 틀리면 저장 안 됨)", async ({ page }) => {
    await openAdd(page);
    await answer(page, [{ name: ["가짜"], tel: ["010-000-001"] }]);
    await pick(page, "add").click();
    await expect(page.locator("#a-phone")).toHaveValue("010-000-001");
    await page.locator("#s-add .save").click();
    await expect(page.locator("#a-err")).toContainText("자리 수가 맞지 않아요");
    await expect(page.locator("#s-add.on")).toBeVisible();
    expect(await saved(page)).toBeNull();
  });

  test("연락처 창이 열리지 않거나 번호가 없거나 다른 나라 번호면, 칸은 그대로 두고 안내만 한다", async ({ page }) => {
    const w = watch(page);
    await openAdd(page);
    await page.locator("#a-label").fill("외삼촌");
    await answer(page, "reject");
    await pick(page, "add").click();
    await expect(msg(page, "add")).toContainText("열지 못했어요");
    await answer(page, [{ name: ["번호 없는 사람"], tel: [] }]);
    await pick(page, "add").click();
    await expect(msg(page, "add")).toContainText("전화번호가 없어요");
    await answer(page, [{ name: ["해외 친구"], tel: ["+1 555-000-0000"] }]);
    await pick(page, "add").click();
    await expect(msg(page, "add")).toContainText("다른 나라 번호");
    await expect(page.locator("#a-label")).toHaveValue("외삼촌");
    await expect(page.locator("#a-phone")).toHaveValue("");
    clean(w);
  });

  test("다시 '번호 추가'를 열면 지난 안내·번호 고르기 목록이 남아 있지 않다", async ({ page }) => {
    await openAdd(page);
    await answer(page, [{ name: ["둘째"], tel: ["010-0000-0003", "062-000-0000"] }]);
    await pick(page, "add").click();
    await expect(page.locator("#pk-add .pick-num")).toHaveCount(2);
    await page.locator("#s-add .back").click();
    await page.locator("#s-family .add").click();
    await expect(page.locator("#pk-add .pick-list")).toBeHidden();
    await expect(msg(page, "add")).toBeHidden();
  });

  test("가족 번호 설정: 같은 호칭의 빈 줄에 넣고, 없는 호칭은 새 줄에 넣은 뒤 '저장하기'로 저장된다", async ({ page }) => {
    const w = watch(page);
    await openSetup(page);
    await answer(page, [{ name: ["아들"], tel: ["010-0000-0001"] }]);
    await pick(page, "setup").click();
    await expect(row(page, 1).locator(".fp")).toHaveValue("010-0000-0001");
    await expect(msg(page, "setup")).toContainText("1번째 줄");

    await answer(page, [{ name: ["외삼촌"], tel: ["+82 10-0000-0009"] }]);
    await pick(page, "setup").click();
    await expect(page.locator("#f-family .pair")).toHaveCount(7);
    await expect(row(page, 7).locator(".fl")).toHaveValue("외삼촌");
    await expect(row(page, 7).locator(".fp")).toHaveValue("010-0000-0009");
    await expect(row(page, 7).locator(".fl")).toHaveAttribute("aria-label", "7번째 줄 호칭");
    expect(await saved(page)).toBeNull();     // 저장하기 전에는 저장 안 됨

    await page.locator("#s-setup .save").click();
    await expect(page.locator("#s-main.on")).toBeVisible();
    const got = await saved(page);
    expect(got.find(f => f.label === "아들").phone).toBe("01000000001");
    expect(got.find(f => f.label === "외삼촌").phone).toBe("01000000009");
    clean(w);
  });

  test("가족 번호 설정: 이미 번호가 있는 호칭을 또 고르면 새 줄에 넣고, 저장할 때 '같은 이름' 검사에 걸린다", async ({ page }) => {
    await openSetup(page);
    await answer(page, [{ name: ["아들"], tel: ["010-0000-0001"] }]);
    await pick(page, "setup").click();
    await answer(page, [{ name: ["아들"], tel: ["010-0000-0002"] }]);
    await pick(page, "setup").click();
    await expect(row(page, 1).locator(".fp")).toHaveValue("010-0000-0001");   // 먼저 넣은 번호는 그대로
    await expect(row(page, 7).locator(".fp")).toHaveValue("010-0000-0002");
    await page.locator("#s-setup .save").click();
    await expect(page.locator("#f-err")).toContainText("같은 이름이 두 번");
    expect(await saved(page)).toBeNull();
  });

  test("가족 번호 설정: 연락처 창을 그냥 닫으면(취소) 줄이 늘지도 바뀌지도 않는다", async ({ page }) => {
    await openSetup(page);
    await row(page, 2).locator(".fp").fill("01000000002");
    await answer(page, []);
    await pick(page, "setup").click();
    await expect.poll(() => calls(page).then(c => c.length)).toBe(1);
    await expect(page.locator("#f-family .pair")).toHaveCount(6);
    await expect(row(page, 2).locator(".fp")).toHaveValue("010-0000-0002");
    await expect(msg(page, "setup")).toBeHidden();
  });

  test("한글 단추는 한 줄로, 화면 밖으로 넘치지 않는다 (360px 폰)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const [open, where] of [[openAdd, "add"], [openSetup, "setup"]]) {
      await open(page);
      const r = await pick(page, where).evaluate(b => {
        const box = b.getBoundingClientRect();
        return { sw: b.scrollWidth, cw: b.clientWidth, h: box.height, right: box.right, vw: innerWidth };
      });
      expect(r.sw, `${where} 단추 글자가 단추 안에`).toBeLessThanOrEqual(r.cw);
      expect(r.h, `${where} 단추 높이(픽셀 예산 56)`).toBeLessThanOrEqual(60);
      expect(r.right, `${where} 단추가 화면 안에`).toBeLessThanOrEqual(r.vw);
    }
  });
});
