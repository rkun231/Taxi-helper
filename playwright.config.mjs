/* 가짜 폰으로 앱을 열어 보는 시험의 설정.
   돌리는 법: npx playwright test   (처음 한 번은 npm install, npx playwright install chromium webkit)
   가짜 폰은 진짜 폰과 똑같지 않다. 아이폰은 같은 계열 엔진(WebKit)으로, 삼성 인터넷은 사촌뻘인 크롬에 이름표만 바꿔 흉내 낸다. */
import { defineConfig, devices } from "@playwright/test";

const PORT = 8766;
const SAMSUNG_UA = "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36";

export default defineConfig({
  testDir: "e2e",
  timeout: 30000,
  fullyParallel: true,
  reporter: [["list"]],
  /* 주소 끝의 ?test 는 버튼 사용 기록을 보내지 않게 하는 앱의 스위치다. 시험은 항상 ?test 로 연다 */
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: `node e2e/serve.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/__before`,
    reuseExistingServer: false,
  },
  projects: [
    { name: "갤럭시 크롬 흉내", use: { ...devices["Galaxy S9+"] } },
    /* 엔진이 위와 같아서 화면 크기 시험은 겹친다. '뒤로' 시험만 돌린다 */
    { name: "삼성 인터넷 흉내", testMatch: /back\.spec\.mjs/, use: { ...devices["Galaxy S9+"], userAgent: SAMSUNG_UA } },
    { name: "아이폰 흉내", use: { ...devices["iPhone 13"] } },
  ],
});
