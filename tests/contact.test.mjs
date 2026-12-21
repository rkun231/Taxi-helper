/* '연락처에서 가져오기'로 받은 이름·번호를 고치는 계산(contactName, contactNumber, contactNumbers)의 시험.
   돌리는 법: 저장소 폴더에서  node --test tests/   (따로 깔 것 없음, Node 20 이상)
   index.html 의 'family' 구간(digits 가 있음)과 'contact' 구간만 떼어 와서 돌린다.
   아래 번호는 모두 지어낸 번호다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const part = name => {
  const m = html.match(new RegExp(`\\[시험 구간 시작: ${name}\\][\\s\\S]*?\\*\\/([\\s\\S]*?)\\/\\* \\[시험 구간 끝: ${name}\\] \\*\\/`));
  if (!m) throw new Error(`index.html 에서 '시험 구간: ${name}' 표시를 찾지 못했습니다.`);
  return m[1];
};
const { contactName, contactNumber, contactNumbers } =
  new Function(part("family") + part("contact") + "\nreturn { contactName, contactNumber, contactNumbers };")();

test("이름은 목록의 첫 이름 하나, 앞뒤 빈칸은 지우고 가운데 빈칸은 하나로", () => {
  assert.equal(contactName(["  이웃집   아저씨 ", "다른 이름"]), "이웃집 아저씨");
  assert.equal(contactName(["", "   ", "둘째"]), "둘째");
  assert.equal(contactName("외삼촌"), "외삼촌");
});

test("이름이 없거나 글자가 아니면 빈칸", () => {
  for (const v of [undefined, null, [], [""], ["  "], [3], [{}], 5]) assert.equal(contactName(v), "", `이름: ${JSON.stringify(v)}`);
});

test("하이픈·빈칸·괄호가 붙은 국내 번호는 숫자만 남긴다", () => {
  assert.equal(contactNumber("010-0000-0001"), "01000000001");
  assert.equal(contactNumber(" 010 0000 0001 "), "01000000001");
  assert.equal(contactNumber("(062) 000-0000"), "0620000000");
  assert.equal(contactNumber("02-000-0000"), "020000000");
  assert.equal(contactNumber("119"), "119");
});

test("국가번호 +82·0082·00182 는 0으로 바꾼다", () => {
  assert.equal(contactNumber("+82 10-0000-0001"), "01000000001");
  assert.equal(contactNumber("+821000000001"), "01000000001");
  assert.equal(contactNumber("+82 (0)10-0000-0001"), "01000000001");
  assert.equal(contactNumber("+82-2-000-0000"), "020000000");
  assert.equal(contactNumber("0082-10-0000-0001"), "01000000001");
  assert.equal(contactNumber("00182 10 0000 0001"), "01000000001");
});

test("다른 나라 번호는 null (tel: 로 바로 걸 수 없음)", () => {
  assert.equal(contactNumber("+1 555-000-0000"), null);
  assert.equal(contactNumber("+81 90-0000-0000"), null);
  assert.equal(contactNumber("001 1 555 000 0000"), null);
});

test("번호가 없거나 글자가 아니면 빈칸", () => {
  for (const v of [undefined, null, "", "  ", "없음", {}, []]) assert.equal(contactNumber(v), "", `번호: ${JSON.stringify(v)}`);
});

test("번호가 여러 개면 겹치는 것은 하나로, 휴대폰(010)을 위로", () => {
  const got = contactNumbers(["062-000-0000", "010-0000-0002", "+82 10-0000-0002", "010 0000 0003"]);
  assert.deepEqual(got, { nums: ["01000000002", "01000000003", "0620000000"], foreign: false });
});

test("다른 나라 번호는 빼고, 빠졌다는 표시를 남긴다", () => {
  assert.deepEqual(contactNumbers(["+1 555-000-0000", "010-0000-0004"]), { nums: ["01000000004"], foreign: true });
  assert.deepEqual(contactNumbers(["+1 555-000-0000"]), { nums: [], foreign: true });
});

test("번호 목록이 비었거나 없으면 빈 목록", () => {
  for (const v of [undefined, null, [], [""], [null]]) assert.deepEqual(contactNumbers(v), { nums: [], foreign: false });
});

test("번호 하나를 목록이 아닌 글자로 줘도 받는다", () => {
  assert.deepEqual(contactNumbers("010-0000-0005"), { nums: ["01000000005"], foreign: false });
});
