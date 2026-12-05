/*
  The product films, drawn in code instead of played from a video file.

  Each film paints one frame for a moment in time: FILMS.name.draw(ctx, t, options), where t is seconds
  from the start and the drawing is always 1920 by 1080 (the canvas is scaled to fit). Change a number
  here and the film changes: nothing has to be generated again.

  FILMS.play(canvas, name, options) runs one on a canvas, over and over: the film, a hold on its last
  frame, a dip to black. It calls options.tick(t, state) every frame so the page can time its words.
*/
(() => {
  const clamp = v => Math.min(1, Math.max(0, v));
  const span = (t, a, b) => clamp((t - a) / (b - a));          // 0 before a, 1 after b
  const ease = v => v * v * (3 - 2 * v);                        // slow in, slow out
  const settle = v => 1 - Math.pow(1 - v, 3);                   // quick start, soft landing
  const mix = (a, b, v) => a + (b - a) * v;
  const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TAU = Math.PI * 2;

  /* ---------- Noisefloor: noise settles into the floor line, and one point lights above it ---------- */

  // The mark is drawn in its own units (the app's FloorMark: line from 24 to 192 at height 106, point at 144, 74).
  const NF = {
    ground: "#08090a", ink: "#f6f7f8",
    scale: 5.2,            // how big the mark is on the 1920 drawing
    node: 7.6,             // the point's radius in mark units (the app draws 9; this is a fraction smaller)
    dots: 1500,            // how much noise
    gather: [1.2, 4.4],    // seconds: the noise sinks to the line
    line: [3.8, 4.7],      // the line firms up
  };
  const nx = u => 960 + (u - 108) * NF.scale, ny = v => 470 + (v - 86) * NF.scale;
  const rnd = dice(11);
  const noise = Array.from({ length: NF.dots }, () => {
    const x = rnd() * 1920;
    return {
      x, y: rnd() * 1080, r: 1.1 + rnd() * 2.3, a: 0.12 + rnd() * 0.45,
      u: 24 + 168 * clamp(x / 1920 + (rnd() - 0.5) * 0.3),     // where on the line it lands
      late: rnd(), sway: rnd() * TAU, lift: (rnd() - 0.5) * 2,
    };
  });
  // the line, with its lift under the point (how = 0 flat, 1 fully lifted)
  function floor(ctx, how) {
    const y = ny(106), top = ny(106 - 8 * how);
    ctx.beginPath();
    ctx.moveTo(nx(24), y); ctx.lineTo(nx(120), y);
    ctx.bezierCurveTo(nx(133), y, nx(134), top, nx(144), top);
    ctx.bezierCurveTo(nx(154), top, nx(155), y, nx(168), y);
    ctx.lineTo(nx(192), y);
  }
  function noisefloor(ctx, t, o = {}) {
    const run = o.node === "run";    // "run": the point travels along the line first. Otherwise it appears and rises.
    ctx.fillStyle = NF.ground; ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = NF.ink;
    // the noise drifts, then sinks and gathers along the line
    const gone = span(t, NF.line[0] + 0.2, NF.line[1] + 0.1);
    if (gone < 1) for (const d of noise) {
      const k = ease(span(t, NF.gather[0] + d.late * 0.9, NF.gather[1] - 0.9 + d.late * 0.9));
      const drift = (1 - k) * 14;
      const x = mix(d.x, nx(d.u), k * k) + Math.sin(t * 0.5 + d.sway) * drift;
      const y = mix(d.y, ny(106) + d.lift * 34 * (1 - k), settle(k)) + Math.cos(t * 0.4 + d.sway) * drift;
      ctx.globalAlpha = d.a * (1 + k * 1.3) * (1 - gone);
      ctx.beginPath(); ctx.arc(x, y, d.r * (1 - k * 0.35), 0, TAU); ctx.fill();
    }
    // when the point leaves the line, and when it lights
    const rise = run ? [6.1, 7.0] : [4.9, 6.5], lit = run ? [6.6, 7.4] : [6.6, 7.5];
    const up = ease(span(t, rise[0], rise[1]));
    // the line
    ctx.globalAlpha = ease(span(t, NF.line[0], NF.line[1]));
    ctx.strokeStyle = NF.ink; ctx.lineWidth = 2.6 * NF.scale; ctx.lineCap = "round"; ctx.lineJoin = "round";
    floor(ctx, ease(span(t, rise[0] + 0.25, rise[1] + 0.15)));
    ctx.stroke();
    // the point
    const start = run ? 4.5 : rise[0] - 0.1;
    const there = span(t, start, start + 0.35);
    if (there > 0) {
      const along = run ? mix(24, 144, span(t, 4.5, rise[0] + 0.1)) : 144;      // a steady run from the left end
      const x = nx(along), y = mix(ny(106), ny(74), up);
      const r = mix(run ? 3.4 : 1.8, NF.node, up) * NF.scale;
      const glow = ease(span(t, lit[0], lit[1]));
      // once lit it takes one slow breath, the way the app's loader does, and ends fully lit
      const breath = t > lit[1] ? 1 - 0.3 * Math.sin(clamp((t - lit[1]) / 2.4) * Math.PI) : 1;
      if (glow > 0) {
        const reach = r * 4.8, g = ctx.createRadialGradient(x, y, r * 0.6, x, y, reach);
        g.addColorStop(0, `rgba(255,255,255,${0.5 * glow * breath})`);
        g.addColorStop(0.25, `rgba(255,255,255,${0.16 * glow * breath})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, reach, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = there * mix(0.62, 1, glow) * mix(1, breath, 0.5);
      ctx.fillStyle = glow > 0.5 ? "#ffffff" : NF.ink;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- VisionLive: a van follows the streets to a facility, and the route becomes the mark ---------- */

  const VL = {
    ground: "#141917", teal: "#14a89a", street: "#a9c2bd", van: "#eef6f4",
    block: 110, turn: -14,             // the street grid: block size, and how far the map is turned (degrees)
    hub: [960, 560],                   // where the facility sits on the map
    drive: [0.5, 4.2],                 // seconds on the road
    // routes are corners on the street grid, counted in blocks from the facility: [across, down]
    one: [[[-7, 2], [-5, 2], [-5, -1], [-2, -1], [-2, 1], [0, 1], [0, 0]]],
    four: [
      [[-7, -1], [-3, -1], [-3, 0], [0, 0]],
      [[2, -4], [2, -2], [0, -2], [0, 0]],
      [[7, 1], [4, 1], [4, 0], [0, 0]],
      [[3, 3], [3, 2], [0, 2], [0, 0]],
    ],
    // the mark, exactly as the brand kit draws it, placed where the stacked logo has it (1.6 times its size)
    at: [755.2, 168.8], size: 1.6, dot: [129, 132, 11],
    inner: "M55.102 113.105C58.0853 95.7768 66.9847 80.0193 80.2836 68.5171C93.5826 57.015 110.458 50.4799 128.035 50.0254C145.613 49.5709 162.804 55.2251 176.679 66.0245C190.555 76.824 200.257 92.1006 204.132 109.251C208.006 126.402 205.815 144.366 197.93 160.082C190.045 175.798 176.954 188.293 160.889 195.44C144.824 202.586 126.778 203.941 109.826 199.273C92.8735 194.606 78.0641 184.205 67.9209 169.843",
    outer: "M32.6681 68.6231C44.722 49.331 62.318 34.1262 83.1542 24.9975C103.991 15.8689 127.097 13.2415 149.451 17.4592C171.805 21.6768 192.365 32.543 208.442 48.6364C224.52 64.7297 235.366 85.3009 239.561 107.659C243.757 130.017 241.107 153.121 231.958 173.948C222.808 194.775 207.586 212.356 188.282 224.391C168.978 236.426 146.491 242.354 123.763 241.401C101.035 240.447 79.1236 232.656 60.8955 219.046",
  };
  const cosT = Math.cos((VL.turn * Math.PI) / 180), sinT = Math.sin((VL.turn * Math.PI) / 180);
  const street = ([i, j]) => [(i * cosT - j * sinT) * VL.block, (i * sinT + j * cosT) * VL.block];   // a grid corner, measured from the facility
  const routes = list => list.map(r => {
    const pts = r.map(street), lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    return { pts, lens, total: lens.reduce((a, b) => a + b, 0) };
  });
  const ROUTES = { one: routes(VL.one), four: routes(VL.four) };
  let arcs;   // the mark's two arcs and their lengths, measured once
  const measure = d => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); return p.getTotalLength(); };

  function visionlive(ctx, t, o = {}) {
    arcs = arcs || [VL.outer, VL.inner].map(d => ({ path: new Path2D(d), len: measure(d) }));
    const set = ROUTES[o.routes === "four" ? "four" : "one"];
    ctx.fillStyle = VL.ground; ctx.fillRect(0, 0, 1920, 1080);
    // the camera eases from the map to where the mark will sit
    const move = ease(span(t, 4.5, 5.8));
    const mark = [VL.at[0] + VL.dot[0] * VL.size, VL.at[1] + VL.dot[1] * VL.size];
    const hx = mix(VL.hub[0], mark[0], move), hy = mix(VL.hub[1], mark[1], move), zoom = 1 + 0.22 * move;
    const map = 1 - ease(span(t, 4.4, 5.6));     // the streets fade as the mark takes over
    ctx.save(); ctx.translate(hx, hy); ctx.scale(zoom, zoom);
    if (map > 0) {
      ctx.save(); ctx.rotate((VL.turn * Math.PI) / 180);
      ctx.strokeStyle = VL.street;
      for (let i = -16; i <= 16; i++) {
        const main = i % 5 === 0, c = i * VL.block;
        ctx.globalAlpha = (main ? 0.24 : 0.11) * map; ctx.lineWidth = main ? 3 : 1.4;
        ctx.beginPath(); ctx.moveTo(c, -1800); ctx.lineTo(c, 1800); ctx.moveTo(-1800, c); ctx.lineTo(1800, c); ctx.stroke();
      }
      ctx.restore();
    }
    // each van draws its route behind it as it drives
    const gone = ease(span(t, 4.5, 5.4)), go = ease(span(t, VL.drive[0], VL.drive[1]));
    if (gone < 1) for (const r of set) {
      let left = r.total * go, x = r.pts[0][0], y = r.pts[0][1];
      ctx.globalAlpha = 0.9 * (1 - gone); ctx.strokeStyle = VL.teal; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 0; i < r.lens.length && left > 0; i++) {
        const k = Math.min(1, left / r.lens[i]);
        x = mix(r.pts[i][0], r.pts[i + 1][0], k); y = mix(r.pts[i][1], r.pts[i + 1][1], k);
        ctx.lineTo(x, y); left -= r.lens[i];
      }
      ctx.stroke();
      // where it set off from, and the van itself
      const [sx, sy] = r.pts[0], here = span(t, 0.1, 0.5) * (1 - gone);
      ctx.globalAlpha = 0.5 * here; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, TAU); ctx.stroke();
      const arrived = span(t, VL.drive[1] - 0.1, VL.drive[1] + 0.3);
      ctx.fillStyle = VL.teal; ctx.globalAlpha = 0.18 * here * (1 - arrived);
      ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU); ctx.fill();
      ctx.fillStyle = VL.van; ctx.globalAlpha = here * (1 - arrived);
      ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
    }
    // the facility: a steady point that answers when the van arrives
    const ping = span(t, VL.drive[1], VL.drive[1] + 0.9);
    if (ping > 0 && ping < 1) {
      ctx.globalAlpha = 0.5 * (1 - ping); ctx.strokeStyle = VL.teal; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 14 + 70 * settle(ping), 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = VL.teal;
    ctx.globalAlpha = 0.16 * (1 - move); ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(0, 0, mix(12, VL.dot[2] * VL.size, move) / zoom, 0, TAU); ctx.fill();
    ctx.restore();
    // the mark's arcs sweep round the point, outer first
    ctx.save(); ctx.translate(VL.at[0], VL.at[1]); ctx.scale(VL.size, VL.size);
    ctx.strokeStyle = VL.teal; ctx.lineCap = "round";
    [[5.5, 7.0, 19, 1], [5.9, 7.3, 18, 0.8]].forEach(([a, b, wide, alpha], i) => {
      const drawn = ease(span(t, a, b));
      if (!drawn) return;
      ctx.globalAlpha = alpha; ctx.lineWidth = wide;
      ctx.setLineDash([arcs[i].len * drawn, arcs[i].len]); ctx.stroke(arcs[i].path);
    });
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- playing one on a canvas ---------- */

  const FILMS = {
    noisefloor: { length: 8, draw: noisefloor },
    visionlive: { length: 8, draw: visionlive },
  };
  // options: any of the film's own (node, routes), plus hold (seconds on the last frame), still (true: just the
  // last frame, for reduced motion) and tick(t, state), where state is "rolling", "holding" or "dipping".
  FILMS.play = (canvas, name, options = {}) => {
    const film = FILMS[name], ctx = canvas.getContext("2d");
    const hold = options.hold == null ? 4.6 : options.hold, dip = 0.6;
    let began = null, frame = 0, on = false;
    const size = () => {
      const w = Math.min(1920, Math.round((canvas.clientWidth || 960) * Math.min(2, devicePixelRatio || 1)));
      if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * 9) / 16); }
    };
    const paint = t => {
      size();
      ctx.setTransform(canvas.width / 1920, 0, 0, canvas.width / 1920, 0, 0);
      film.draw(ctx, t, options);
    };
    const step = now => {
      frame = 0;
      if (!on) return;
      if (began === null) began = now;
      let t = (now - began) / 1000;
      if (t >= film.length + hold + dip) { began = now; t = 0; }
      paint(t);
      if (options.tick) options.tick(t, t < film.length ? "rolling" : t < film.length + hold ? "holding" : "dipping");
      frame = requestAnimationFrame(step);
    };
    const api = {
      start() { if (options.still) { paint(film.length + 3); if (options.tick) options.tick(film.length, "holding"); return api; } on = true; if (!frame) frame = requestAnimationFrame(step); return api; },
      stop() { on = false; cancelAnimationFrame(frame); frame = 0; began = null; return api; },   // starts from the top next time
      set(more) { Object.assign(options, more); began = null; return api; },
    };
    return api;
  };
  window.FILMS = FILMS;
})();
