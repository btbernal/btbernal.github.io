/*
  The house.
  Three scenes, each an AI-rendered still with real HTML laid over it:
    outside   the landing. Says what this is; the front door is the way in.
    gallery   the wall just inside. One frame per project.
    living    the living room. Its wall screen plays the projects in assets/content.js.
  This file fits each still to the window, picks day, dusk or night from the visitor's
  clock, and walks the camera from one scene to the next.
*/
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const room = $("#room"), camera = $("#camera"), veil = $("#veil");
  const screen = $("#screen"), panel = $("#panel"), glow = $("#glow"), caption = $("#caption");
  const SHOTS = window.ROOM_SHOTS, SITE = window.SITE, WALLS = window.WALLS;
  const SCENES = ["outside", "gallery", "living"];
  const stages = {};
  SCENES.forEach(s => (stages[s] = $(`[data-stage="${s}"]`)));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // every project, in wall order; and the ones that hang on the gallery wall, in frame order
  const slides = [];
  WALLS.forEach(wall => wall.items.forEach((item, n) => slides.push({ ...item, wall, n })));
  const FRAMES = SHOTS.gallery.frames, DOOR = SHOTS.outside.door;
  const hung = slides.filter(s => FRAMES[s.frame - 1]).sort((a, b) => a.frame - b.frame);

  let scene = null, busy = false, queued = null;
  let index = Math.max(0, slides.findIndex(s => s.wall.id === "center"));

  /* ---------- the wall screen ---------- */

  // The panel is laid out at a fixed design size, then warped onto the screen's four corners.
  const S = SHOTS.living.screen;
  const sx0 = (S[0][0] + S[3][0]) / 2, sx1 = (S[1][0] + S[2][0]) / 2;
  const sy0 = (S[0][1] + S[1][1]) / 2, sy1 = (S[2][1] + S[3][1]) / 2;
  const PW = 1200, PH = Math.round(PW / (((sx1 - sx0) * SHOTS.living.aspect) / (sy1 - sy0)));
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

  /* ---------- fitting each scene to the window ---------- */

  const geo = {};
  let zoomed = false;
  const mid = (a, b) => (a + b) / 2;
  // the gallery's frames, taken together
  const gx0 = Math.min(...FRAMES.map(f => f[0])), gx1 = Math.max(...FRAMES.map(f => f[2]));
  const gy0 = Math.min(...FRAMES.map(f => f[1])), gy1 = Math.max(...FRAMES.map(f => f[3]));
  const big = FRAMES.reduce((a, f) => ((f[2] - f[0]) * (f[3] - f[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? f : a));
  const ACTIONS = 148;   // height of the landing's button sheet on phones, matched in site.css

  // focus: the point (as a fraction of the still) the camera heads for and arrives at
  function place(sc, W, left, top, focus, sheetTop) {
    const H = W / SHOTS[sc].aspect, st = stages[sc].style;
    st.width = W + "px"; st.height = H + "px"; st.left = left + "px"; st.top = top + "px";
    geo[sc] = { W, H, left, top, sheetTop, fx: left + focus[0] * W, fy: top + focus[1] * H };
  }

  function layout() {
    const vw = room.clientWidth, vh = room.clientHeight;
    const portrait = vw / vh < 1.1;
    const cover = sc => Math.max(vw, vh * SHOTS[sc].aspect);
    room.classList.toggle("is-portrait", portrait);
    let W, H, f;

    // Outside. Wide: fill the window, and let any crop come off the sky. Phones: the middle of
    // the house across the width, sky and words above it, the way in on a sheet below.
    f = [mid(DOOR[0], DOOR[2]), mid(DOOR[1], DOOR[3])];
    if (portrait) {
      W = vw / 0.6; H = W / SHOTS.outside.aspect;
      place("outside", W, vw / 2 - W * f[0], vh - ACTIONS + 20 - H, f, vh - ACTIONS);
    } else {
      W = cover("outside"); H = W / SHOTS.outside.aspect;
      // on a very wide window, give some lawn back so the sky still has room for the words
      place("outside", W, (vw - W) / 2, Math.min(0, Math.max(vh - H, 0.33 * vh - SHOTS.outside.roofline * H)), f);
    }

    // Gallery. Wide: fill the window, keeping the frames in view. Phones: the frames across the
    // width at the top, the list of projects on a sheet below.
    f = [mid(big[0], big[2]), mid(big[1], big[3])];
    if (portrait) {
      W = vw / ((gx1 - gx0) * 1.1); H = W / SHOTS.gallery.aspect;
      const top = 76 - (gy0 - 0.03) * H;
      place("gallery", W, vw / 2 - W * mid(gx0, gx1), top, f, top + (gy1 + 0.045) * H);
    } else {
      W = cover("gallery"); H = W / SHOTS.gallery.aspect;
      place("gallery", W, (vw - W) / 2, Math.min(0, Math.max(vh - H, vh * 0.47 - mid(gy0, gy1) * H)), f);
    }

    // Living room. Wide: fill the window. Phones: the screen across the width, details on a sheet.
    f = [mid(sx0, sx1), mid(sy0, sy1)];
    if (portrait) {
      W = (vw * 0.92) / (sx1 - sx0); H = W / SHOTS.living.aspect;
      place("living", W, vw / 2 - W * f[0], 0, f, Math.max(0.62 * H, Math.min(0.78 * H, vh - 330)));
    } else {
      W = cover("living"); H = W / SHOTS.living.aspect;
      place("living", W, (vw - W) / 2, (vh - H) / 2, f);
    }
    const g = geo.living;
    placeScreen(S.map(([x, y]) => [x * g.W, y * g.H]));
    Object.assign(g, { vw, vh, portrait, sw: (sx1 - sx0) * g.W, sh: (sy1 - sy0) * g.H });

    sceneVars();
    moveCamera();
  }

  // hand the current scene's measurements to the stylesheet
  function sceneVars() {
    const g = geo[scene || "outside"], o = geo.outside;
    room.style.setProperty("--ox", g.fx + "px");
    room.style.setProperty("--oy", g.fy + "px");
    room.style.setProperty("--sheet-top", Math.round(g.sheetTop == null ? 0 : g.sheetTop) + "px");
    room.style.setProperty("--roof", Math.round(o.top + SHOTS.outside.roofline * o.H) + "px");
  }

  // "Step closer": push the camera in until the screen nearly fills the window.
  function moveCamera() {
    const g = geo.living, on = zoomed && scene === "living" && !g.portrait;
    room.classList.toggle("is-close", on);
    if (busy) return;
    if (!on) { camera.style.transform = ""; return; }
    // keep the screen clear of the name at the top and the dock at the bottom
    const padTop = 84, padBottom = 96, room_h = g.vh - padTop - padBottom;
    const z = Math.min((0.92 * g.vw) / g.sw, room_h / g.sh);
    camera.style.transform = `translate(${g.vw / 2 - z * g.fx}px,${padTop + room_h / 2 - z * g.fy}px) scale(${z})`;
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

  function lightAt(d) {
    const h = d.getHours() + d.getMinutes() / 60;
    return h < 5.75 || h >= 20.5 ? "night" : h < 8 || h >= 17.5 ? "dusk" : "day";
  }

  const shots = { outside: {}, gallery: {}, living: {} };
  const WIDE = { outside: 170, gallery: 190, living: 270 };   // how wide each still runs on an upright phone, in vw
  let lightMode = "auto", light = root.dataset.light || lightAt(new Date()), layer = 1;

  function loadShot(sc, state) {
    if (shots[sc][state]) return shots[sc][state].ready;
    const base = `assets/rooms/${sc}/${state}`;
    const sizes = `(max-aspect-ratio: 11/10) ${WIDE[sc]}vw, max(100vw, 178vh)`;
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
    $(".shots", stages[sc]).appendChild(pic);
    return (shots[sc][state] = { pic, ready }).ready;
  }

  // Bring a scene's still for the current light up. On stage it cross-fades; off stage it just switches.
  function lightStage(sc) {
    const state = light;
    return loadShot(sc, state).then(() => {
      if (light !== state) return;
      const set = shots[sc], { pic } = set[state];
      if (sc === scene && !reduced) {
        pic.style.zIndex = ++layer;
        pic.classList.add("on");
        // once the new light has faded in, drop the old one underneath
        setTimeout(() => { if (light === state) for (const k in set) if (k !== state) set[k].pic.classList.remove("on"); }, 2600);
      } else {
        for (const k in set) { set[k].pic.style.transition = "none"; set[k].pic.classList.toggle("on", k === state); }
        void pic.offsetWidth;
        for (const k in set) set[k].pic.style.transition = "";
      }
      stages[sc].classList.add("lit");
      if (sc === scene) paintLight();
    });
  }

  // the page's own colours follow the light, and the colour behind the still follows the scene
  function paintLight() {
    const wall = SHOTS[scene].wall[light];
    root.dataset.light = light;
    root.style.setProperty("--wall", wall);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = wall;
    room.classList.add("is-ready");
  }

  function setLight(next) {
    if (next === light) return;
    light = next;
    if (scene) lightStage(scene);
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

  /* ---------- walking from scene to scene ---------- */

  // the instant part of a scene change
  function enter(to) {
    scene = to;
    root.dataset.scene = to;
    SCENES.forEach(s => { stages[s].classList.toggle("live", s === to); stages[s].inert = s !== to; });
    $("#hero").inert = to !== "outside";
    $("#hud").inert = to === "outside";
    $("#back-label").textContent = to === "living" ? "Gallery" : "Outside";
    $("#back").setAttribute("aria-label", to === "living" ? "Back to the gallery wall" : "Back outside");
    if (to === "gallery") {
      caption.innerHTML = `<div class="c-text">${galleryText()}</div>${galleryList()}`;
      const fr = $("#frames");           // the prints develop one after another
      fr.classList.remove("deal"); void fr.offsetWidth; fr.classList.add("deal");
    } else if (to === "living") {
      caption.innerHTML = captionHTML(slides[index]);
    }
    caption.scrollTop = 0;
    sceneVars();
    paintLight();
    lightStage(to);   // in case the light moved on while this scene was loading
  }

  // Go to a scene. Going deeper, the camera pushes toward `focus` (the door, a frame) while the
  // view washes to the next wall's colour, and the next scene settles in from slightly close.
  function go(to, { slide, focus, instant } = {}) {
    if (to === scene) { if (to === "living" && slide != null && slide !== index) show(slide); return; }
    if (busy) { queued = [to, { slide, instant }]; return; }
    busy = true;
    const from = scene, deeper = SCENES.indexOf(to) > SCENES.indexOf(from);
    const ready = lightStage(to);
    if (to === "living") show(slide != null ? slide : index, true);
    const done = () => {
      busy = false;
      if (queued) { const q = queued; queued = null; go(...q); }
    };
    if (zoomed) { zoomed = false; setZoom(false); }
    if (!from || instant || reduced) { ready.then(() => { enter(to); camera.style.transform = ""; done(); }); return; }

    const g = geo[from], [x, y] = focus || [g.fx, g.fy], z = deeper ? 2.3 : 1;
    veil.style.background = SHOTS[to].wall[light];
    room.classList.toggle("is-back", !deeper);
    room.classList.add("is-walking");
    camera.style.transition = "transform 1s cubic-bezier(.55,.05,.85,.45)";
    camera.style.transform = z === 1 ? "" : `translate(${x * (1 - z)}px,${y * (1 - z)}px) scale(${z})`;
    Promise.all([ready, wait(deeper ? 900 : 420)]).then(() => {
      enter(to);
      const n = geo[to], z2 = deeper ? 1.14 : 1;
      camera.style.transition = "none";
      camera.style.transform = z2 === 1 ? "" : `translate(${n.fx * (1 - z2)}px,${n.fy * (1 - z2)}px) scale(${z2})`;
      void camera.offsetWidth;
      camera.style.transition = "transform 1.3s cubic-bezier(.16,.84,.3,1)";
      camera.style.transform = "";
      room.classList.remove("is-walking");
      setTimeout(() => { camera.style.transition = ""; done(); }, 650);
    });
  }

  // "outside", "gallery", "living", or a project's id
  function open(target, opts) {
    const i = slides.findIndex(s => s.id === target);
    if (i >= 0) go("living", { ...opts, slide: i });
    else go(SCENES.includes(target) ? target : "outside", opts);
  }
  function nav(target, opts) {
    if (busy) return;
    try { history.pushState(null, "", "#" + target); } catch (e) { /* a sandboxed preview: carry on without the address bar */ }
    open(target, opts);
  }
  const here = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ""; } };
  addEventListener("popstate", () => open(here(), {}));

  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* ---------- outside: the landing ---------- */

  const O = SITE.outside;
  $("#hero-eyebrow").textContent = O.eyebrow;
  $("#hero-head").textContent = O.headline;
  $("#hero-line").textContent = O.line;
  $("#enter-label").textContent = O.enter;
  const shortcut = $("#shortcut");
  if (O.shortcut && slides.some(s => s.id === O.shortcut.to)) shortcut.textContent = O.shortcut.label; else shortcut.hidden = true;
  const door = $("#door");
  door.style.cssText = `left:${DOOR[0] * 100}%;top:${DOOR[1] * 100}%;width:${(DOOR[2] - DOOR[0]) * 100}%;height:${(DOOR[3] - DOOR[1]) * 100}%`;
  door.addEventListener("click", () => nav("gallery", { focus: centre(door) }));
  $("#enter").addEventListener("click", () => nav("gallery", { focus: centre(door) }));
  shortcut.addEventListener("click", () => nav(O.shortcut.to, { focus: centre(door) }));
  $("#home").addEventListener("click", e => { e.preventDefault(); if (scene !== "outside") nav("outside"); });

  /* ---------- gallery: one frame per project ---------- */

  const A = SHOTS.gallery.aspect, PAD = 0.0014;   // each print runs a hair past the blank one it covers
  $("#frames").innerHTML = hung.map((s, n) => {
    const [x0, y0, x1, y1] = FRAMES[s.frame - 1], pct = v => (v * 100).toFixed(3) + "%";
    return `<button type="button" class="print ink-${s.ink === "light" ? "light" : "dark"}" data-to="${esc(s.id)}"
        style="left:${pct(x0 - PAD)};top:${pct(y0 - PAD * A)};width:${pct(x1 - x0 + 2 * PAD)};height:${pct(y1 - y0 + 2 * PAD * A)};--print:${esc(s.print || s.accent)};--i:${n}"
        aria-label="${esc(s.title || s.name)}, in the ${esc(s.room.toLowerCase())}">
        <span class="f-in"><small>${esc(s.room)}</small><b>${esc(s.title || s.name)}</b></span></button>`;
  }).join("");

  const galleryText = s => s
    ? `<p class="c-wall">${esc(s.room)}</p><h2>${esc(s.title || s.name)}</h2><p class="c-line">${esc(s.line)}</p>`
    : `<p class="c-wall">Just inside the door</p><h2>${esc(SITE.gallery.name)}</h2><p class="c-line">${esc(SITE.gallery.line)}</p>`;
  // on phones the frames are small, so the same projects are listed on the sheet
  const galleryList = () => `<ul class="c-list">${hung.map(s =>
    `<li><button type="button" data-to="${esc(s.id)}"><i style="background:${esc(s.print || s.accent)}"></i>
      <span><b>${esc(s.title || s.name)}</b><small>${esc(s.room)}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></button></li>`).join("")}</ul>`;

  const byId = id => slides.find(s => s.id === id);
  const frameOf = id => $(`.print[data-to="${id}"]`);
  $("#frames").addEventListener("click", e => {
    const b = e.target.closest(".print");
    if (b) nav(b.dataset.to, { focus: centre(b) });
  });
  // pointing at a frame tells you what it is before you walk in
  const preview = id => { const t = $(".c-text", caption); if (t && scene === "gallery") t.innerHTML = galleryText(id && byId(id)); };
  if (canHover) {
    $("#frames").addEventListener("pointerover", e => { const b = e.target.closest(".print"); if (b) preview(b.dataset.to); });
    $("#frames").addEventListener("pointerleave", () => preview(null));
  }
  $("#frames").addEventListener("focusin", e => { const b = e.target.closest(".print"); if (b) preview(b.dataset.to); });
  $("#frames").addEventListener("focusout", () => preview(null));
  caption.addEventListener("click", e => {
    const b = e.target.closest("button[data-to]");
    if (b) nav(b.dataset.to, { focus: centre(frameOf(b.dataset.to) || b) });
  });
  $("#into").addEventListener("click", () => nav("living", { focus: [geo.gallery.fx, geo.gallery.fy] }));
  $("#back").addEventListener("click", () => nav(scene === "living" ? "gallery" : "outside"));

  /* ---------- living room: what's on the screen ---------- */

  const initials = SITE.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2);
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
    hello: s => s.photo
      ? `<div class="art hello photo"><img src="${esc(s.photo)}" alt="${esc(SITE.name)}"></div>`
      : `<div class="art hello"><div class="a-mono">${esc(initials)}</div><p class="a-label">${esc(SITE.name)}</p></div>`,
  };

  function panelHTML(s) {
    let i = 0;
    const art = typeof ART[s.art] === "function" ? ART[s.art](s) : ART[s.art] || "";
    return `<div class="p-copy">
        <p class="p-eyebrow rise" style="--i:${i++}"><i></i>${esc(s.eyebrow)}</p>
        <h2 class="p-head">${s.headline.map(l => `<span class="rise" style="--i:${i++}">${esc(l)}</span>`).join("")}</h2>
        <p class="p-line rise" style="--i:${i++}">${esc(s.line)}</p>
        <dl class="p-stats rise" style="--i:${i++}">${s.stats.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
      </div>
      <div class="p-art rise" style="--i:3">${art}</div>`;
  }

  function captionHTML(s) {
    const count = s.wall.items.length > 1 ? ` · ${s.n + 1} of ${s.wall.items.length}` : "";
    const link = s.link && s.link.href
      ? `<a class="c-link" href="${esc(s.link.href)}" target="_blank" rel="noopener">${esc(s.link.label)} <span aria-hidden="true">↗</span></a>` : "";
    return `<div class="c-text"><p class="c-wall">${esc(s.wall.label)}${count}</p>
      <h2>${esc(s.name)}</h2>
      <p class="c-line">${esc(s.line)}</p>
      <p class="c-body">${esc(s.body)}</p>${link}</div>`;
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
      if (scene === "living") { caption.innerHTML = captionHTML(s); caption.scrollTop = 0; }
      room.classList.remove("is-cutting");
    };
    if (scene === "living") try { history.replaceState(null, "", "#" + s.id); } catch (e) { /* sandboxed preview */ }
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
    if (scene !== "living" || busy || (e.target.closest && e.target.closest("a"))) return;
    if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "Escape" && zoomed) setZoom(false);
  });

  // swipe left or right to flip, on touch screens
  let down = null;
  room.addEventListener("pointerdown", e => { down = scene === "living" && e.pointerType === "touch" && !e.target.closest(".hud, .top") ? [e.clientX, e.clientY] : null; });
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
    const arrived = eta === 0;
    n.textContent = arrived ? "Here" : eta;
    n.parentNode.classList.toggle("here", arrived);
    $("[data-eta-sub]", panel).textContent = arrived ? "Tech arrived" : "Tech arriving";
    $("[data-eta-last]", panel).classList.toggle("on", arrived);
    $(".a-route i", panel).style.width = Math.round(((12 - eta) / 12) * 100) + "%";
  }, 1800);

  /* ---------- go ---------- */

  $("#site-name").textContent = SITE.name;
  $("#site-tag").textContent = SITE.tag;
  layout();
  addEventListener("resize", layout);
  show(index, true);
  open(here(), { instant: true });
  tick();
  setInterval(tick, 30000);

  // fetch what comes next quietly: the room past this one, then this scene's other lights
  if (!saveData) addEventListener("load", () => {
    setTimeout(() => { const next = SCENES[SCENES.indexOf(scene) + 1]; if (next) loadShot(next, light); }, 1800);
    setTimeout(() => SHOTS[scene].states.forEach(s => loadShot(scene, s)), 4500);
  });
})();
