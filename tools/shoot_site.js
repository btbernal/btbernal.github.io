/*
  Takes the pictures, and the short highlight reel, of a live website that show on a room's screen.

    node tools/shoot_site.js visionlive

  reads the site's entry in tools/sites.json and writes, into assets/sites/:
    visionlive-wide.webp     the home page, for the screen on a computer
    visionlive-narrow.webp   the same for phones, where the screen is small, so the page is
                             shot narrower and its words come out bigger
    visionlive-reel.mp4      a scroll through the page that stops at each "stop" in sites.json
                             (y = how far down the page, hold = how long to stay, move = how
                             long the scroll there takes, all in pixels and milliseconds)

  Run it again whenever the site changes. Needs Playwright (node), Pillow (python3) and ffmpeg.
*/
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const path = require("path"), os = require("os"), fs = require("fs");

const name = process.argv[2];
const site = name && JSON.parse(fs.readFileSync(path.join(__dirname, "sites.json"), "utf8"))[name];
if (!site) { console.error("usage: node tools/shoot_site.js <a name from tools/sites.json>"); process.exit(1); }

// the window each picture is taken in. The screen crops the bottom to fit, so these run a little tall.
const STILLS = [["wide", 1040, 560], ["narrow", 780, 420]];
// the reel is recorded in a window the shape of the screen, at one and a half times the size so it stays sharp
const REEL = { width: 1040, height: 520, scale: 1.5, crf: 30 };
const out = path.join(__dirname, "..", "assets", "sites");
const kb = f => Math.round(fs.statSync(f).size / 1024) + " KB";

const via = process.env.HTTPS_PROXY || process.env.https_proxy, u = via && new URL(via);
const launch = args => chromium.launch({ args, ...(u ? { proxy: { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) } } : {}) });

async function stills() {
  const browser = await launch([]);
  for (const [kind, width, height] of STILLS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto(site.url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(2500);   // let the page's own entrance finish
    const png = path.join(os.tmpdir(), `${name}-${kind}.png`), webp = path.join(out, `${name}-${kind}.webp`);
    await page.screenshot({ path: png });
    execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=82, method=6)", png, webp]);
    fs.unlinkSync(png);
    console.log(path.relative(process.cwd(), webp), kb(webp));
    await page.close();
  }
  await browser.close();
}

// The browser hands over a frame each time the page changes, with the moment it was drawn.
// ffmpeg then lays the frames out on an even 30 a second.
async function reel() {
  const { width, height, scale, crf } = REEL;
  const browser = await launch([`--force-device-scale-factor=${scale}`]);
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  const { windowId } = await cdp.send("Browser.getWindowForTarget");
  await cdp.send("Browser.setWindowBounds", { windowId, bounds: { width, height } });
  await page.goto(site.url, { waitUntil: "networkidle", timeout: 60000 });
  // a first pass over every stop, so pictures further down are already fetched when the camera rolls
  for (const s of site.reel) { await page.evaluate(y => scrollTo(0, y), s.y); await page.waitForTimeout(500); }
  await page.evaluate(() => scrollTo(0, 0));
  await page.reload({ waitUntil: "networkidle" });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-reel-`)), frames = [];
  cdp.on("Page.screencastFrame", f => {
    const file = path.join(dir, `f${String(frames.length).padStart(5, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push([file, f.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  for (const s of site.reel) {
    if (s.move) await page.evaluate(([y, ms]) => new Promise(done => {
      const from = scrollY, t = performance.now();
      const ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
      (function tick(now) { const k = Math.min(1, (now - t) / ms); scrollTo(0, from + (y - from) * ease(k)); k < 1 ? requestAnimationFrame(tick) : done(); })(t);
    }), [s.y, s.move]);
    await page.waitForTimeout(s.hold);
  }
  const end = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await browser.close();

  const list = path.join(dir, "list.txt"), last = frames[frames.length - 1], total = end - frames[0][1];
  fs.writeFileSync(list, frames.map(([file, t], i) => `file '${file}'\nduration ${((i + 1 < frames.length ? frames[i + 1][1] : end) - t).toFixed(4)}\n`).join("") + `file '${last[0]}'\n`);
  const mp4 = path.join(out, `${name}-reel.mp4`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", "fps=30,format=yuv420p",
    "-c:v", "libx264", "-preset", "veryslow", "-crf", String(crf), "-movflags", "+faststart", "-an", mp4]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(path.relative(process.cwd(), mp4), kb(mp4), total.toFixed(1) + " s");
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await stills();
  if (site.reel) await reel();
})();
