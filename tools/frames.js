// Draws the start and end frames the product animations are generated between (1920x1080),
// into tools/frames. Run: node tools/frames.js
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const out = path.join(__dirname, 'frames');
fs.mkdirSync(out, { recursive: true });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Noisefloor: noise first (a field of dim dots), then the Floor mark alone on black with its lit point glowing
let dots = '';
for (let i = 0; i < 2600; i++) {
  const x = rnd() * 1920, y = rnd() * 1080, r = 1 + rnd() * 2.2, o = 0.10 + rnd() * 0.42;
  dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#f6f7f8" opacity="${o.toFixed(2)}"/>`;
}
const nfStart = `<svg width="1920" height="1080" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="#08090a"/>${dots}</svg>`;
const nfEnd = `<svg width="1920" height="1080" viewBox="0 0 1920 1080"><defs><filter id="g" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="26"/></filter></defs>
  <rect width="1920" height="1080" fill="#08090a"/>
  <g transform="translate(960 470) scale(5.2) translate(-108 -86)">
    <circle cx="144" cy="74" r="13" fill="#ffffff" opacity=".55" filter="url(#g)"/>
    <path d="M24 106H120C133 106 134 98 144 98C154 98 155 106 168 106H192" fill="none" stroke="#f6f7f8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="144" cy="74" r="9" fill="#f6f7f8"/>
  </g></svg>`;

// VisionLive: a dark street map with four vans' routes running in to one facility, then the mark alone,
// placed where it sits in the brand kit's stacked logo (drawn at 1.6 and centred) so the wordmark can land under it.
// The ground is #141917, the color the brand kit gives for the on-dark logo.
let streets = '';
for (let i = -6; i <= 26; i++) {
  const main = i % 5 === 0, w = main ? 3 : 1.4, o = main ? 0.2 : 0.09, c = i * 110;
  streets += `<line x1="${c}" y1="-700" x2="${c}" y2="1800" stroke="#a9c2bd" stroke-width="${w}" opacity="${o}"/>`;
  streets += `<line x1="-700" y1="${c - 440}" x2="2700" y2="${c - 440}" stroke="#a9c2bd" stroke-width="${w}" opacity="${o}"/>`;
}
const hub = [990, 550];
let pts = `<circle cx="${hub[0]}" cy="${hub[1]}" r="34" fill="#14a89a" opacity=".16"/><circle cx="${hub[0]}" cy="${hub[1]}" r="12" fill="#14a89a"/>`;
for (const [x, y, turn] of [[330, 220, 660], [1540, 220, 1320], [1540, 990, 1320], [440, 880, 660]]) {
  pts += `<path d="M${x} ${y}H${turn}V${hub[1]}H${hub[0]}" fill="none" stroke="#14a89a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>`;
  pts += `<circle cx="${x}" cy="${y}" r="24" fill="#14a89a" opacity=".16"/><circle cx="${x}" cy="${y}" r="9" fill="#e9f4f1"/>`;
}
const vlStart = `<svg width="1920" height="1080" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="#141917"/><g transform="rotate(-14 960 540)">${streets}${pts}</g></svg>`;
const vlEnd = `<svg width="1920" height="1080" viewBox="0 0 1920 1080" fill="none"><rect width="1920" height="1080" fill="#141917"/>
  <g transform="translate(755.2 168.8) scale(1.6)">
    <circle cx="129" cy="132" r="11" fill="#14a89a"/>
    <path opacity="0.8" d="M55.102 113.105C58.0853 95.7768 66.9847 80.0193 80.2836 68.5171C93.5826 57.015 110.458 50.4799 128.035 50.0254C145.613 49.5709 162.804 55.2251 176.679 66.0245C190.555 76.824 200.257 92.1006 204.132 109.251C208.006 126.402 205.815 144.366 197.93 160.082C190.045 175.798 176.954 188.293 160.889 195.44C144.824 202.586 126.778 203.941 109.826 199.273C92.8735 194.606 78.0641 184.205 67.9209 169.843" stroke="#14a89a" stroke-width="18" stroke-linecap="round"/>
    <path d="M32.6681 68.6231C44.722 49.331 62.318 34.1262 83.1542 24.9975C103.991 15.8689 127.097 13.2415 149.451 17.4592C171.805 21.6768 192.365 32.543 208.442 48.6364C224.52 64.7297 235.366 85.3009 239.561 107.659C243.757 130.017 241.107 153.121 231.958 173.948C222.808 194.775 207.586 212.356 188.282 224.391C168.978 236.426 146.491 242.354 123.763 241.401C101.035 240.447 79.1236 232.656 60.8955 219.046" stroke="#14a89a" stroke-width="19" stroke-linecap="round"/>
  </g></svg>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const [name, svg] of [['noisefloor-start', nfStart], ['noisefloor-end', nfEnd], ['visionlive-start', vlStart], ['visionlive-end', vlEnd]]) {
    await p.setContent(`<body style="margin:0;background:#000">${svg}</body>`);
    const start = name.endsWith('-start');
    await p.screenshot(start ? { path: path.join(out, name + '.jpg'), quality: 92 } : { path: path.join(out, name + '.png') });
  }
  await b.close();
})();
