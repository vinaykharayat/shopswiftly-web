// Turns art/pictures.html into the picture files in static/. Run `npm run art` after changing a drawing.
// It uses the Chrome installed on this PC.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const ART = dirname(fileURLToPath(import.meta.url)), STATIC = join(ART, "../static");
const POSTS = ["cheapest-grocery-app-bengaluru", "compare-grocery-prices-different-pack-sizes"]; // each named like its post's file

// The social previews are PNG at exactly 1200 x 630, which every app can show. The ones in the post are WebP, which is smaller.
const files = [["home", "share", "og.png", 1], ...POSTS.flatMap((p) => [[p, "share", `img/blog/${p}.png`, 1], [p, "wide", `img/blog/${p}.webp`, 1.6], [p, "phone", `img/blog/${p}-phone.webp`, 1.6]])];

mkdirSync(join(STATIC, "img/blog"), { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [id, v, file, scale] of files) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
    await page.goto(`${pathToFileURL(join(ART, "pictures.html"))}?id=${id}&v=${v}`);
    await page.evaluate(() => document.fonts.ready);
    const { width, height } = await page.locator(`[id="${id}"]`).boundingBox();
    await page.setViewportSize({ width, height });
    const cdp = await page.context().newCDPSession(page);
    const clip = { x: 0, y: 0, width, height, scale };
    const { data } = await cdp.send("Page.captureScreenshot", file.endsWith(".webp") ? { format: "webp", quality: 88, clip } : { format: "png", clip });
    writeFileSync(join(STATIC, file), Buffer.from(data, "base64"));
    console.log(`${file}  ${Math.round(width * scale)} x ${Math.round(height * scale)}  ${Math.round(statSync(join(STATIC, file)).size / 1024)} KB`);
    await page.close();
  }
} finally {
  await browser.close();
}
