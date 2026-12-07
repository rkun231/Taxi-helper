/* 시험용 작은 서버. 이 PC 안(127.0.0.1)에서만 앱 파일을 보여 준다.
   쓰는 법: node e2e/serve.mjs [포트]
   APP_DIR 을 주면 그 폴더의 index.html 을 보여 준다(옛 판에서 시험이 실패하는지 볼 때 씀). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(process.env.APP_DIR || fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.argv[2] || 8766);
const TYPES = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css" };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  /* 앱을 열기 전에 머무는 빈 쪽. '뒤로'로 여기까지 오면 앱이 닫힌 것으로 본다 */
  if (path === "/__before") {
    res.writeHead(200, { "content-type": TYPES[".html"] });
    return res.end("<!doctype html><title>앱 밖</title><p>앱 밖</p>");
  }
  const file = normalize(join(root, path === "/" ? "index.html" : path));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch (e) {
    res.writeHead(404); res.end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
