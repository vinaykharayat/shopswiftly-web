// Local preview. The site is rebuilt on every page load, so after editing a post just refresh the browser.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./build.mjs";

const DIST = join(dirname(fileURLToPath(import.meta.url)), ".preview");
const PORT = Number(process.env.PORT || 4321);
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };

build({ drafts: true, into: ".preview" });
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  try {
    if (!extname(path)) build({ drafts: true, into: ".preview" });
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    return res.end(`The site could not be built:\n\n${e.message}`);
  }
  let file = normalize(join(DIST, path));
  if (!file.startsWith(DIST)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = existsSync(file);
  if (!found) file = join(DIST, "404.html");
  res.writeHead(found ? 200 : 404, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(file));
}).listen(PORT, "127.0.0.1", () => console.log(`Preview: http://localhost:${PORT}  (Ctrl+C stops it)`));
