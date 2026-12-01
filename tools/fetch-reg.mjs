// Reads the registered players of the next RTSL edition from its tournament page on twilight-struggle.com.
// The page is rendered in the browser, so it is opened in headless Chromium (Playwright) and only read.
// Usage: node tools/fetch-reg.mjs <out reg.json> [tournament url]
// Player links look like /profile?id=1234 (since late Nov 2026; earlier /userprofile/1234 — both accepted).
import fs from "fs";
import { chromium } from "playwright";
const [out, url = "https://www.twilight-struggle.com/tournament?id=368"] = process.argv.slice(2);
const SEL = 'main a[href*="profile?id="], main a[href*="/userprofile/"]';
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForSelector(SEL, { timeout: 30000 });
  await page.waitForTimeout(2000);
  const r = await page.evaluate(SEL => {
    const seen = new Set(), players = [];
    document.querySelectorAll(SEL).forEach(a => {
      const m = (a.getAttribute("href") || "").match(/(?:[?&]id=|\/userprofile\/)(\d+)/);
      const n = (a.innerText || "").trim().split("\n")[0].trim();
      if (m && n && !seen.has(m[1])) { seen.add(m[1]); players.push([n, m[1]]); }
    });
    const t = (document.querySelector("main") || document.body).innerText || "";
    const m = t.match(/(\d+)\s+total/);
    return { total: m ? +m[1] : null, players };
  }, SEL);
  if (!r.players.length || (r.total != null && Math.abs(r.players.length - r.total) > 1))
    throw new Error(`list looks wrong: ${r.players.length} players, page says ${r.total}`);
  fs.writeFileSync(out, JSON.stringify(r.players));
  console.log(`registered: ${r.players.length}`);
} finally { await browser.close(); }
