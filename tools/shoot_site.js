/*
  Takes the pictures of a live website that show on a room's screen.

    node tools/shoot_site.js https://visionlive.app visionlive

  writes assets/sites/visionlive-wide.webp (for the screen on a computer) and
  assets/sites/visionlive-narrow.webp (for phones, where the screen is small, so the
  page is shot narrower and its words come out bigger). Run it again whenever the
  site changes. Needs Playwright (node) and Pillow (python3).
*/
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const path = require("path"), os = require("os"), fs = require("fs");

const [url, name] = process.argv.slice(2);
if (!url || !name) { console.error("usage: node tools/shoot_site.js <url> <name>"); process.exit(1); }

// the window each picture is taken in. The screen crops the bottom to fit, so these run a little tall.
const SHOTS = [["wide", 1040, 560], ["narrow", 780, 420]];
const out = path.join(__dirname, "..", "assets", "sites");

(async () => {
  const via = process.env.HTTPS_PROXY || process.env.https_proxy;
  const u = via && new URL(via);
  const browser = await chromium.launch(u ? { proxy: { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) } } : {});
  fs.mkdirSync(out, { recursive: true });
  for (const [kind, width, height] of SHOTS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2500);   // let the page's own entrance finish
    const png = path.join(os.tmpdir(), `${name}-${kind}.png`), webp = path.join(out, `${name}-${kind}.webp`);
    await page.screenshot({ path: png });
    execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=82, method=6)", png, webp]);
    fs.unlinkSync(png);
    console.log(path.relative(process.cwd(), webp), Math.round(fs.statSync(webp).size / 1024) + " KB");
    await page.close();
  }
  await browser.close();
})();
