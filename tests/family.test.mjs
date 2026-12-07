/* 저장해 둔 가족 번호를 읽는 부분(readFamily)의 시험.
   돌리는 법: 저장소 폴더에서  node --test tests/   (따로 깔 것 없음, Node 20 이상)
   index.html 의 '[시험 구간 시작: family]' ~ '[시험 구간 끝: family]' 사이만 떼어 와서 돌린다.
   아래 번호는 모두 지어낸 번호다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const m = html.match(/\[시험 구간 시작: family\][\s\S]*?\*\/([\s\S]*?)\/\* \[시험 구간 끝: family\] \*\//);
if (!m) throw new Error("index.html 에서 '시험 구간: family' 표시를 찾지 못했습니다.");
const { readFamily, FAMILY_DEFAULT } = new Function(m[1] + "\nreturn { readFamily, FAMILY_DEFAULT };")();

const DEFAULT_LABELS = ["아들", "며느리", "큰딸", "둘째딸", "셋째딸", "막내딸"];
const labels = list => list.map(f => f.label);
const read = v => readFamily(typeof v === "string" ? v : JSON.stringify(v));

test("기본 호칭은 6줄이고 순서가 정해져 있다", () => {
  assert.deepEqual(labels(FAMILY_DEFAULT), DEFAULT_LABELS);
});

test("저장값이 없거나 망가졌으면 null (설정 화면이 기본 6줄을 보여 준다)", () => {
  const broken = [null, undefined, "", "{abc", "[{", '{"label":"아들"}', '"글자"', "5", "true", "null", "[]", "[null, 3, \"x\", [1]]"];
  for (const raw of broken) assert.equal(readFamily(raw), null, `저장값: ${raw}`);
});

test("정상 저장값(6줄)은 그대로, 번호는 숫자만 남긴다", () => {
  const saved = DEFAULT_LABELS.map((label, i) => ({ label, phone: i === 0 ? "010-0000-0001" : "" }));
  const got = read(saved);
  assert.deepEqual(labels(got), DEFAULT_LABELS);
  assert.equal(got[0].phone, "01000000001");
  assert.equal(got[5].phone, "");
});

test("6줄보다 길면 줄 수와 순서를 건드리지 않는다", () => {
  const saved = [...DEFAULT_LABELS, "외삼촌", "이웃집"].map(label => ({ label, phone: "" }));
  assert.deepEqual(labels(read(saved)), [...DEFAULT_LABELS, "외삼촌", "이웃집"]);
});

test("6줄보다 짧으면 기본 6줄을 원래 순서대로 세우고, 저장돼 있던 번호는 제자리에 넣는다", () => {
  const got = read([{ label: "큰딸", phone: "010-0000-0003" }, { label: "아들", phone: "010-0000-0001" }]);
  assert.deepEqual(labels(got), DEFAULT_LABELS);
  assert.equal(got[0].phone, "01000000001");
  assert.equal(got[2].phone, "01000000003");
  assert.equal(got[5].phone, "");
});

test("짧은 저장값에 '외삼촌'이 섞여 있어도 '막내딸' 줄이 빠지지 않는다 (v3 a537fa7 에서 빠졌던 일)", () => {
  /* 5줄: 기본 호칭 4개 + 외삼촌. 옛 코드는 6줄이 차면 멈춰서 '막내딸'을 넣지 못했다 */
  const got = read([
    { label: "아들", phone: "010-0000-0001" },
    { label: "며느리", phone: "" },
    { label: "큰딸", phone: "" },
    { label: "둘째딸", phone: "" },
    { label: "외삼촌", phone: "010-0000-0009" },
  ]);
  assert.deepEqual(labels(got), [...DEFAULT_LABELS, "외삼촌"]);
  assert.equal(got[6].phone, "01000000009");
});

test("기본에 없는 호칭만 저장돼 있으면 기본 6줄 아래에 붙인다", () => {
  const got = read([{ label: "외삼촌", phone: "0620000000" }]);
  assert.deepEqual(labels(got), [...DEFAULT_LABELS, "외삼촌"]);
  assert.equal(got[6].phone, "0620000000");
});

test("이상한 항목은 버리고, 호칭이 글자가 아니면 '가족'으로, 번호가 글자·숫자가 아니면 빈칸으로", () => {
  const got = read([null, 3, "x", [1], { label: {}, phone: {} }, { label: "  이웃집  ", phone: 1000000002 }]);
  assert.deepEqual(labels(got), [...DEFAULT_LABELS, "가족", "이웃집"]);
  assert.equal(got[6].phone, "");
  assert.equal(got[7].phone, "1000000002");
});

test("같은 호칭이 두 번 저장돼 있으면 하나는 제자리에, 하나는 아래에 남긴다 (번호를 잃지 않는다)", () => {
  const got = read([{ label: "아들", phone: "01000000001" }, { label: "아들", phone: "01000000002" }]);
  assert.deepEqual(labels(got), [...DEFAULT_LABELS, "아들"]);
  assert.equal(got[0].phone, "01000000001");
  assert.equal(got[6].phone, "01000000002");
});

test("읽은 목록을 고쳐도 기본 6줄은 바뀌지 않는다", () => {
  const got = read([{ label: "아들", phone: "" }]);
  got.forEach(f => { f.phone = "01000000001"; });
  assert.ok(FAMILY_DEFAULT.every(f => f.phone === ""));
  assert.ok(read([{ label: "큰딸", phone: "" }]).every(f => f.phone === ""));
});
