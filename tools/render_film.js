// Renders one of the code-drawn films in tools/films/films.html to an MP4, frame by frame.
//   node tools/render_film.js nfC 12.9 assets/films/noisefloor
// writes assets/films/noisefloor.mp4 (1920x1080, 30 fps, silent) and noisefloor.webp (its last frame).
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const [key, seconds, out] = process.argv.slice(2);
const FPS = 30, dir = fs.mkdtempSync(path.join(os.tmpdir(), "film-"));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto("file://" + path.resolve(__dirname, "films/films.html"));
  await p.addStyleTag({ content: ".screen{position:fixed!important;left:0;top:0;width:1920px!important;border-radius:0!important;z-index:9}" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  const n = Math.round(Number(seconds) * FPS);
  for (let i = 0; i <= n; i++) {
    await p.evaluate(([k, t]) => __seek(k, t), [key, i / FPS]);
    await p.screenshot({ path: path.join(dir, `f${String(i).padStart(4, "0")}.png`), clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  }
  await b.close();
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-movflags", "+faststart", "-an", out + ".mp4"]);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", path.join(dir, `f${String(n).padStart(4, "0")}.png`), "-vf", "scale=1280:-1", "-quality", "82", out + ".webp"]);
  fs.rmSync(dir, { recursive: true });
})();
