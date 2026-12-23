/** Serves ./out the way production does: same headers, clean URLs, compression and 404. */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const root = new URL("../out/", import.meta.url).pathname;
const rules = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).headers;
const port = Number(process.env.PORT ?? 3000);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".json": "application/json",
};
const cache = new Map();

function find(path) {
  const clean = normalize(path).replace(/^(\.\.[/\\])+/, "");
  for (const c of [clean, `${clean}.html`, join(clean, "index.html")]) {
    const full = join(root, c);
    if (full.startsWith(root) && existsSync(full) && statSync(full).isFile()) return full;
  }
  return null;
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://x");
  const hit = find(decodeURIComponent(pathname));
  const file = hit ?? join(root, "404.html");
  const type = types[extname(file)] ?? "application/octet-stream";
  for (const { source, headers } of rules)
    if (new RegExp(`^${source}$`).test(pathname))
      for (const { key, value } of headers) res.setHeader(key, value.replace("; upgrade-insecure-requests", ""));
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", pathname.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate");
  const accept = String(req.headers["accept-encoding"] ?? "");
  const enc = /text|javascript|json|xml|svg/.test(type) ? (accept.includes("br") ? "br" : accept.includes("gzip") ? "gzip" : "") : "";
  const key = `${enc}:${file}`;
  let body = cache.get(key);
  if (!body) {
    const raw = readFileSync(file);
    body = enc === "br" ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }) : enc ? gzipSync(raw) : raw;
    cache.set(key, body);
  }
  if (enc) res.setHeader("Content-Encoding", enc);
  res.setHeader("Vary", "Accept-Encoding");
  res.writeHead(hit ? 200 : 404).end(req.method === "HEAD" ? undefined : body);
}).listen(port, () => console.log(`http://localhost:${port}`));
