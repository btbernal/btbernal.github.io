/*
  Takes the pictures, and the short highlight reel, of a live website that show on a room's screen.

    node tools/shoot_site.js visionlive

  reads the site's entry in tools/sites.json and writes, into assets/sites/:
    visionlive-wide.webp     the home page, for the screen on a computer
    visionlive-narrow.webp   the same for phones, where the screen is small, so the page is
                             shot narrower and its words come out bigger
    visionlive-reel.mp4      the highlight reel

  The reel is a list of scenes, and each scene is a page and the stops to make on it:
    url     the page (the site's own address if left out)
    stops   y = how far down the page to scroll, move = how long the scroll takes,
            click = the words on a button, link or tab to press (a pointer glides there first),
            say = a short caption to show from this stop on ("" hides it),
            hold = how long to stay (pixels and milliseconds)
  One scene dissolves into the next. The first scene should open at the top of the home
  page, because the reel starts from, and ends back on, the wide picture.

  With "sound": true on the site, the reel gets a sound track composed to its moments
  (tools/sound.py), from the clicks, captions and scrolls logged in tools/sites/name-events.json.

  Two more things a site's entry can say:
    "local": true     the site is this one. Its pages are read from this folder, not from the web,
                      so the reel shows the work as it stands here, before it goes live.
    "clock": "..."    the date and time the page should think it is (this site lights itself by the hour)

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
const REEL = { width: 1040, height: 520, scale: 1.5, crf: 30, dissolve: 0.45 };
const out = path.join(__dirname, "..", "assets", "sites");
const kb = f => Math.round(fs.statSync(f).size / 1024) + " KB";
const ffmpeg = args => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);

// "local": hand out this folder's own files on a port of this machine, and shoot that
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", json: "application/json", woff2: "font/woff2", avif: "image/avif", webp: "image/webp", jpg: "image/jpeg", png: "image/png", mp4: "video/mp4", mp3: "audio/mpeg" };
function serve() {
  const root = path.join(__dirname, "..");
  const server = require("http").createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname), file = path.join(root, rel.endsWith("/") ? rel + "index.html" : rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(file).size, type = TYPES[path.extname(file).slice(1)] || "application/octet-stream";
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");   // films and songs are asked for in pieces
    if (!m) { res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" }); return fs.createReadStream(file).pipe(res); }
    const a = m[1] ? +m[1] : size - +m[2], b = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Length": b - a + 1, "Content-Range": `bytes ${a}-${b}/${size}`, "Accept-Ranges": "bytes" });
    fs.createReadStream(file, { start: a, end: b }).pipe(res);
  });
  return new Promise(done => server.listen(0, "127.0.0.1", () => { site.url = `http://127.0.0.1:${server.address().port}/`; done(server); }));
}
// "clock": the page reads this as the time, while its own timers and motion keep running
const clock = page => site.clock ? page.clock.setFixedTime(new Date(site.clock)) : null;

const via = process.env.HTTPS_PROXY || process.env.https_proxy, u = via && new URL(via);
const launch = args => chromium.launch({ args, ...(u ? { proxy: { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password), bypass: "127.0.0.1" } } : {}) });   // bypass: a "local" site is on this machine

async function stills() {
  const browser = await launch([]);
  for (const [kind, width, height] of STILLS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await clock(page);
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

// One scene. The browser hands over a frame each time the page changes, with the moment it was
// drawn, and ffmpeg lays the frames out on an even 30 a second. Returns the clip and its length.
async function scene(browser, sc, n, dir) {
  const { width, height } = REEL;
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  const { windowId } = await cdp.send("Browser.getWindowForTarget");
  await cdp.send("Browser.setWindowBounds", { windowId, bounds: { width, height } });
  await clock(page);
  await page.goto(sc.url || site.url, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});   // a page that keeps talking to its server never goes idle
  // a first pass over every stop, so pictures further down are already fetched when the camera rolls
  for (const s of sc.stops) if (s.y != null) { await page.evaluate(y => scrollTo(0, y), s.y); await page.waitForTimeout(500); }
  await page.evaluate(() => scrollTo(0, 0));
  await page.reload({ waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(sc.settle || 0);
  await overlay(page);

  const frames = [];
  cdp.on("Page.screencastFrame", f => {
    const file = path.join(dir, `s${n}-${String(frames.length).padStart(5, "0")}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push([file, f.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  const events = [], now = () => Date.now() / 1000;   // what happened when, for the sound (tools/sound.py)
  for (const s of sc.stops) {
    if (s.say != null) { events.push({ kind: "say", t: now(), words: s.say }); await say(page, s.say); }
    if (s.click) {
      // a visible pointer glides to the control and presses it, so the viewer sees what caused what
      const target = await find(page, s.click);
      const box = await target.boundingBox();
      await pointer(page, box.x + box.width / 2, box.y + box.height / 2);
      events.push({ kind: "click", t: now() });
      await target.click({ force: true });   // force: don't wait for it to hold still (this site's rooms sway)
      await page.waitForTimeout(150);
      await overlay(page);   // a click that loads a new page loses the pointer and caption: put them back
    }
    if (s.y != null && s.move) events.push({ kind: "scroll", t: now(), ms: s.move });
    if (s.y != null) await page.evaluate(([y, ms]) => new Promise(done => {
      const from = scrollY, t = performance.now(), ease = window.__ease;
      (function tick(now) { const k = ms ? Math.min(1, (now - t) / ms) : 1; scrollTo(0, from + (y - from) * ease(k)); k < 1 ? requestAnimationFrame(tick) : done(); })(t);
    }), [s.y, s.move || 0]);
    await page.waitForTimeout(s.hold || 0);
  }
  const end = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await ctx.close();

  const list = path.join(dir, `s${n}.txt`), clip = path.join(dir, `s${n}.mp4`), last = frames[frames.length - 1];
  fs.writeFileSync(list, frames.map(([file, t], i) => `file '${file}'\nduration ${((i + 1 < frames.length ? frames[i + 1][1] : end) - t).toFixed(4)}\n`).join("") + `file '${last[0]}'\n`);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", "-an", clip]);
  return { clip, secs: end - frames[0][1], events: events.map(e => ({ ...e, t: e.t - frames[0][1] })) };
}

// What the reel lays over a page while it records: a pointer for clicks, and a short caption.
// Easing is Emil Kowalski's: a strong ease-in-out for things moving across the screen, a strong ease-out for things arriving.
async function overlay(page) {
  await page.evaluate(() => {
    const bez = (x1, y1, x2, y2) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, m = .5;
      const X = s => 3 * x1 * s * (1 - s) ** 2 + 3 * x2 * s * s * (1 - s) + s ** 3, Y = s => 3 * y1 * s * (1 - s) ** 2 + 3 * y2 * s * s * (1 - s) + s ** 3;
      for (let i = 0; i < 22; i++) { m = (lo + hi) / 2; X(m) < x ? lo = m : hi = m; } return Y(m); };
    window.__ease = bez(.77, 0, .175, 1);
    if (document.getElementById("__cap")) return;
    const st = document.createElement("style");
    st.textContent = `#__cur{position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .3s;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))}
      #__cur svg{display:block;transform-origin:2px 2px;transition:transform .12s cubic-bezier(.23,1,.32,1)}#__cur.down svg{transform:scale(.82)}
      #__cap{position:fixed;left:50%;bottom:84px;z-index:2147483647;pointer-events:none;background:rgba(20,25,23,.94);color:#eef6f4;font:500 15px/1 "Host Grotesk",system-ui,sans-serif;letter-spacing:-.005em;padding:11px 18px;border-radius:999px;white-space:nowrap;box-shadow:0 8px 30px rgba(0,0,0,.25);opacity:0;transform:translate(-50%,8px);filter:blur(4px);transition:opacity .45s cubic-bezier(.23,1,.32,1),transform .45s cubic-bezier(.23,1,.32,1),filter .45s cubic-bezier(.23,1,.32,1)}
      #__cap.on{opacity:1;transform:translate(-50%,0);filter:none}`;
    document.head.appendChild(st);
    const cur = document.createElement("div"); cur.id = "__cur";
    cur.innerHTML = `<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2v16l4.6-4.3 3.1 6.8 2.7-1.2-3.1-6.6 6-.3z" fill="#fff" stroke="#141917" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    const cap = document.createElement("div"); cap.id = "__cap";
    document.body.append(cur, cap);
    const at = window.__at || [innerWidth * .62, innerHeight * .8];
    cur.style.transform = `translate(${at[0]}px,${at[1]}px)`;
    if (window.__said) { cap.textContent = window.__said; cap.classList.add("on"); }
  });
}
async function say(page, words) {
  await page.evaluate(words => new Promise(done => {
    const cap = document.getElementById("__cap"); window.__said = words;
    if (!words) { cap.classList.remove("on"); return setTimeout(done, 300); }
    const show = () => { cap.textContent = words; cap.classList.add("on"); setTimeout(done, 250); };
    if (cap.classList.contains("on")) { cap.classList.remove("on"); setTimeout(show, 280); } else show();
  }), words);
}
async function pointer(page, x, y) {
  await page.evaluate(([x, y]) => new Promise(done => {
    const cur = document.getElementById("__cur"), from = window.__at || [innerWidth * .62, innerHeight * .8];
    const ms = Math.min(900, Math.max(450, Math.hypot(x - from[0], y - from[1]) * 1.1)), t = performance.now();
    cur.style.opacity = 1;
    (function tick(now) {
      const k = Math.min(1, (now - t) / ms), e = window.__ease(k), px = from[0] + (x - from[0]) * e, py = from[1] + (y - from[1]) * e;
      cur.style.transform = `translate(${px - 2}px,${py - 2}px)`; window.__at = [px, py];
      if (k < 1) return requestAnimationFrame(tick);
      cur.classList.add("down"); setTimeout(() => { cur.classList.remove("down"); done(); }, 140);
    })(t);
  }), [x, y]);
}
// a control by its words: a button first, then a link
async function find(page, name) {
  for (const role of ["button", "link", "tab"]) {
    const l = page.getByRole(role, { name, exact: true });
    if (await l.count()) return l.first();
  }
  const t = page.getByTitle(name, { exact: true });
  if (await t.count()) return t.first();
  return page.getByText(name, { exact: true }).first();
}

async function reel() {
  const scenes = Array.isArray(site.reel[0].stops) ? site.reel : [{ stops: site.reel }];
  const browser = await launch([`--force-device-scale-factor=${REEL.scale}`]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-reel-`)), clips = [];
  for (const [n, sc] of scenes.entries()) clips.push(await scene(browser, sc, n, dir));
  await browser.close();

  // join the scenes, each dissolving into the next
  const d = REEL.dissolve, inputs = clips.flatMap(c => ["-i", c.clip]), mp4 = path.join(out, `${name}-reel.mp4`);
  let graph = "", at = 0, prev = "[0:v]";
  clips.slice(1).forEach((c, i) => {
    at += clips[i].secs - d;
    graph += `${prev}[${i + 1}:v]xfade=transition=fade:duration=${d}:offset=${at.toFixed(2)}[x${i}];`;
    prev = `[x${i}]`;
  });
  const encode = ["-c:v", "libx264", "-preset", "veryslow", "-crf", String(REEL.crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4];
  ffmpeg(clips.length > 1 ? [...inputs, "-filter_complex", graph.slice(0, -1), "-map", prev, ...encode] : [...inputs, ...encode]);
  fs.rmSync(dir, { recursive: true, force: true });
  // the moments, on the joined reel's clock, then the sound composed to them
  let off = 0; const events = [];
  clips.forEach((c, i) => { if (i) events.push({ kind: "cut", t: off }); c.events.forEach(e => events.push({ ...e, t: +(e.t + off).toFixed(3) })); off += c.secs - d; });
  const log = path.join(__dirname, "sites", `${name}-events.json`);
  fs.mkdirSync(path.dirname(log), { recursive: true });
  fs.writeFileSync(log, JSON.stringify(events, null, 1));
  if (site.sound) execFileSync("python3", [path.join(__dirname, "sound.py"), name, mp4, log], { stdio: "inherit" });
  console.log(path.relative(process.cwd(), mp4), kb(mp4), (clips.reduce((t, c) => t + c.secs, 0) - d * (clips.length - 1)).toFixed(1) + " s");
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = site.local ? await serve() : null;
  if (!process.argv.includes("--reel-only")) await stills();
  if (site.reel) await reel();
  if (server) server.close();
})();
