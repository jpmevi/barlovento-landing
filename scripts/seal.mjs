/**
 * Runs after `next build`. Static pages cannot carry a per-request nonce, so
 * every inline script is hashed and listed in a policy written into the page.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = new URL("../out/", import.meta.url).pathname;

const pages = readdirSync(out, { recursive: true }).filter((f) => String(f).endsWith(".html"));
for (const page of pages) {
  const path = join(out, String(page));
  const html = readFileSync(path, "utf8");
  const hashes = new Set();
  for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=/.test(attrs) || !body) continue;
    hashes.add(`'sha256-${createHash("sha256").update(body).digest("base64")}'`);
  }
  const policy = [
    "default-src 'none'",
    `script-src 'self' ${[...hashes].join(" ")}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
  // After the charset, which has to stay in the first kilobyte, and before any script.
  const charset = /<meta charset="utf-8"\s*\/?>/i;
  if (!charset.test(html)) throw new Error(`No charset in ${page}`);
  writeFileSync(path, html.replace(charset, (m) => m + meta));
  console.log(`sealed ${page}: ${hashes.size} inline scripts`);
}
