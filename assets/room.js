/*
  The living room.
  - Fits the room render to the window and maps a real HTML panel onto the wall screen.
  - Picks day, dusk or night from the visitor's clock and cross-fades between them.
  - Flips the screen through the projects in assets/content.js, wall by wall.
*/
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const room = $("#room"), camera = $("#camera"), stage = $("#stage");
  const screen = $("#screen"), panel = $("#panel"), caption = $("#caption");
  const SHOT = window.ROOM_SHOTS.living, SITE = window.SITE, WALLS = window.WALLS;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;

  /* ---------- the wall screen ---------- */

  // The panel is laid out at a fixed design size, then warped onto the screen's four corners.
  const S = SHOT.screen;
  const sx0 = (S[0][0] + S[3][0]) / 2, sx1 = (S[1][0] + S[2][0]) / 2;
  const sy0 = (S[0][1] + S[1][1]) / 2, sy1 = (S[2][1] + S[3][1]) / 2;
  const PW = 1200, PH = Math.round(PW / (((sx1 - sx0) * SHOT.aspect) / (sy1 - sy0)));
  const glow = $("#glow");
  screen.style.height = glow.style.height = PH + "px";

  // Solve the 3x3 perspective map that sends the panel's corners to four points on the stage.
  function homography(dst) {
    const src = [[0, 0], [PW, 0], [PW, PH], [0, PH]], A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let r = i + 1; r < 8; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const h = [];
    for (let i = 7; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c];
      h[i] = s / A[i][i];
    }
    return h;
  }

  // Put the panel on the screen. Called on resize now, and per video frame once the camera moves.
  function placeScreen(points) {
    const [a, b, c, d, e, f, g, h] = homography(points);
    screen.style.transform = glow.style.transform = `matrix3d(${a},${d},0,${g},${b},${e},0,${h},0,0,1,0,${c},${f},0,1)`;
  }

  /* ---------- fitting the room to the window ---------- */

  let geo = null, zoomed = false;

  function layout() {
    const vw = room.clientWidth, vh = room.clientHeight, A = SHOT.aspect;
    const portrait = vw / vh < 1.1;
    let W, left, top;
    if (portrait) {
      // Phones: the screen fills the width, the room sits at the top, details go in a sheet below.
      W = (vw * 0.92) / (sx1 - sx0);
      left = vw / 2 - (W * (sx0 + sx1)) / 2;
      top = 0;
      const H = W / A;
      room.style.setProperty("--sheet-top", Math.round(Math.max(0.62 * H, Math.min(0.78 * H, vh - 330))) + "px");
    } else {
      W = Math.max(vw, vh * A);
      left = (vw - W) / 2;
      top = (vh - W / A) / 2;
    }
    const H = W / A;
    stage.style.width = W + "px"; stage.style.height = H + "px";
    stage.style.left = left + "px"; stage.style.top = top + "px";
    room.classList.toggle("is-portrait", portrait);
    placeScreen(S.map(([x, y]) => [x * W, y * H]));
    geo = { vw, vh, portrait, sw: (sx1 - sx0) * W, sh: (sy1 - sy0) * H, cx: left + ((sx0 + sx1) / 2) * W, cy: top + ((sy0 + sy1) / 2) * H };
    room.style.setProperty("--ox", geo.cx + "px");
    room.style.setProperty("--oy", geo.cy + "px");
    moveCamera();
  }

  // "Step closer": push the camera in until the screen nearly fills the window.
  function moveCamera() {
    const on = zoomed && !geo.portrait;
    room.classList.toggle("is-close", on);
    if (!on) { camera.style.transform = ""; return; }
    // keep the screen clear of the name at the top and the dock at the bottom
    const padTop = 84, padBottom = 96, room_h = geo.vh - padTop - padBottom;
    const z = Math.min((0.92 * geo.vw) / geo.sw, room_h / geo.sh);
    camera.style.transform = `translate(${geo.vw / 2 - z * geo.cx}px,${padTop + room_h / 2 - z * geo.cy}px) scale(${z})`;
  }

  function setZoom(on) {
    zoomed = on;
    const z = $("#zoom");
    z.textContent = on ? "Step back" : "Step closer";
    z.setAttribute("aria-pressed", on);
    screen.setAttribute("aria-label", on ? "Step back from the wall screen" : "Step closer to the wall screen");
    moveCamera();
  }

  /* ---------- light: day, dusk, night ---------- */

  // Same switch points as the sky outside the house.
  function lightAt(d) {
    const h = d.getHours() + d.getMinutes() / 60;
    return h < 5.75 || h >= 20.5 ? "night" : h < 8 || h >= 17.5 ? "dusk" : "day";
  }

  const shots = {};
  let lightMode = "auto", light = null, layer = 1;

  function loadShot(state) {
    if (shots[state]) return shots[state].ready;
    const base = `assets/rooms/living/${state}`;
    const sizes = "(max-aspect-ratio: 11/10) 270vw, max(100vw, 178vh)";
    const pic = document.createElement("picture");
    pic.className = "shot";
    pic.innerHTML =
      `<source type="image/avif" srcset="${base}-1280.avif 1280w, ${base}-1920.avif 1920w" sizes="${sizes}">` +
      `<img src="${base}-1920.webp" srcset="${base}-1280.webp 1280w, ${base}-1920.webp 1920w" sizes="${sizes}" alt="" decoding="async">`;
    const img = pic.lastChild;
    const ready = new Promise(res => {
      const done = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(res);
      if (img.complete && img.naturalWidth) done(); else { img.onload = done; img.onerror = res; }
    });
    stage.insertBefore(pic, screen);
    return (shots[state] = { pic, ready }).ready;
  }

  function setLight(next) {
    if (!SHOT.states.includes(next)) next = SHOT.states[0];
    if (next === light) return;
    light = next;
    loadShot(next).then(() => {
      if (light !== next) return;
      const { pic } = shots[next];
      pic.style.zIndex = ++layer;
      pic.classList.add("on");
      root.dataset.light = next;
      room.classList.add("is-ready");
      // once the new light has faded in, drop the old one underneath
      setTimeout(() => {
        if (light === next) for (const s in shots) if (s !== next) shots[s].pic.classList.remove("on");
      }, reduced ? 50 : 2600);
    });
  }

  function tick() {
    const now = new Date();
    $("#clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (lightMode === "auto") setLight(lightAt(now));
  }

  $$(".lights button").forEach(btn => btn.addEventListener("click", () => {
    lightMode = btn.dataset.light;
    $$(".lights button").forEach(b => b.setAttribute("aria-pressed", b === btn));
    lightMode === "auto" ? tick() : setLight(lightMode);
  }));

  /* ---------- what's on the screen ---------- */

  const slides = [];
  WALLS.forEach(wall => wall.items.forEach((item, n) => slides.push({ ...item, wall, n })));
  let index = Math.max(0, slides.findIndex(s => s.wall.id === SITE.startWall));

  const ART = {
    eta: `<div class="art eta">
        <p class="a-label">Portable X-ray · Room 214</p>
        <p class="a-big"><b data-eta>12</b><span>min</span></p>
        <p class="a-sub" data-eta-sub>Tech arriving</p>
        <div class="a-route"><i></i></div>
        <ol class="a-steps"><li class="on">Dispatched</li><li class="on">En route</li><li data-eta-last>Arrived</li></ol>
      </div>`,
    board: `<div class="art board">
        <p class="a-label">Today</p>
        <ul><li>Morning check-in</li><li>Send the invoice</li><li>Restock the kit</li><li>Guitar, 20 minutes</li></ul>
        <div class="a-noise"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>`,
    record: `<div class="art record"><div class="a-disc"><i></i></div><p class="a-label">Side A · first songs</p></div>`,
    frame: `<div class="art frame"><div class="a-studs"><i></i><i></i><i></i><i></i></div><p class="a-label">Framing</p></div>`,
    browser: `<div class="art browser"><div class="a-bar"><i></i><i></i><i></i></div><div class="a-page"><b></b><span></span><span></span><em></em><em></em><em></em></div></div>`,
  };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function panelHTML(s) {
    let i = 0;
    return `<div class="p-copy">
        <p class="p-eyebrow rise" style="--i:${i++}"><i></i>${esc(s.eyebrow)}</p>
        <h2 class="p-head">${s.headline.map(l => `<span class="rise" style="--i:${i++}">${esc(l)}</span>`).join("")}</h2>
        <p class="p-line rise" style="--i:${i++}">${esc(s.line)}</p>
        <dl class="p-stats rise" style="--i:${i++}">${s.stats.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
      </div>
      <div class="p-art rise" style="--i:3">${ART[s.art] || ""}</div>`;
  }

  function captionHTML(s) {
    const count = s.wall.items.length > 1 ? ` · ${s.n + 1} of ${s.wall.items.length}` : "";
    const link = s.link && s.link.href
      ? `<a class="c-link" href="${esc(s.link.href)}" target="_blank" rel="noopener">${esc(s.link.label)} <span aria-hidden="true">↗</span></a>` : "";
    return `<p class="c-wall">${esc(s.wall.label)}${count}</p>
      <h2>${esc(s.name)}</h2>
      <p class="c-line">${esc(s.line)}</p>
      <p class="c-body">${esc(s.body)}</p>${link}`;
  }

  let swapTimer = 0;
  function show(i, instant) {
    index = (i + slides.length) % slides.length;
    const s = slides[index];
    $$("#walls button").forEach(b => b.setAttribute("aria-pressed", b.dataset.wall === s.wall.id));
    const paint = () => {
      screen.style.setProperty("--accent", s.accent);
      glow.style.setProperty("--accent", s.accent);
      panel.innerHTML = panelHTML(s);
      caption.innerHTML = captionHTML(s);
      caption.scrollTop = 0;
      room.classList.remove("is-cutting");
    };
    clearTimeout(swapTimer);
    if (instant || reduced) return paint();
    // the screen goes dark for a beat, then the new page builds in
    room.classList.add("is-cutting");
    swapTimer = setTimeout(paint, 260);
  }

  $("#walls").innerHTML = WALLS.map(w => `<button type="button" data-wall="${w.id}" aria-pressed="false">${esc(w.label)}</button>`).join("");
  $("#walls").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    // a new wall opens on its first project; tapping the wall you're on flips to its next one
    const cur = slides[index], first = slides.findIndex(s => s.wall.id === b.dataset.wall);
    show(cur.wall.id === b.dataset.wall ? first + ((cur.n + 1) % cur.wall.items.length) : first);
  });
  $("#prev").addEventListener("click", () => show(index - 1));
  $("#next").addEventListener("click", () => show(index + 1));
  $("#zoom").addEventListener("click", () => setZoom(!zoomed));
  screen.addEventListener("click", () => setZoom(!zoomed));
  screen.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setZoom(!zoomed); } });

  addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("a")) return;
    if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "Escape" && zoomed) setZoom(false);
  });

  // swipe left or right to flip, on touch screens
  let down = null;
  room.addEventListener("pointerdown", e => { down = e.pointerType === "touch" && !e.target.closest(".hud, .top") ? [e.clientX, e.clientY] : null; });
  room.addEventListener("pointerup", e => {
    if (!down) return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1];
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
    down = null;
  });

  // the little live ETA on the VisionLive screen
  let eta = 12;
  setInterval(() => {
    const n = $("[data-eta]", panel);
    if (!n) { eta = 12; return; }
    eta = eta <= 0 ? 12 : eta - 1;
    const here = eta === 0;
    n.textContent = here ? "Here" : eta;
    n.parentNode.classList.toggle("here", here);
    $("[data-eta-sub]", panel).textContent = here ? "Tech arrived" : "Tech arriving";
    $("[data-eta-last]", panel).classList.toggle("on", here);
    $(".a-route i", panel).style.width = Math.round(((12 - eta) / 12) * 100) + "%";
  }, 1800);

  /* ---------- go ---------- */

  $("#site-name").textContent = SITE.name;
  $("#site-tag").textContent = SITE.tag;
  layout();
  addEventListener("resize", layout);
  show(index, true);
  tick();
  setInterval(tick, 30000);

  // fetch the other light states quietly, so a switch is instant
  if (!saveData) addEventListener("load", () => setTimeout(() => SHOT.states.forEach(loadShot), 2500));
})();
