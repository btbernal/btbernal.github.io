// Draws the Kids Studio gallery print: the rocket from its color-by-number page, stood up for a tall frame.
//   node tools/kidsstudio_print.js assets/prints/kidsstudio.svg
const fs = require("fs");
const KS = { ink: "#2d3142", coral: "#e8593a", yellow: "#f0b429", teal: "#2fa59a", sky: "#a9c4d4" };
const W = 400, H = 640;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const star = (cx, cy, r) => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += `${i ? "L" : "M"}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`; } return d + "Z"; };
// the cracked mosaic of the color-by-number page: a jittered lattice, each cell a shade off its neighbours
const S = 44, NX = Math.ceil(W / S), NY = Math.ceil(H / S), P = [];
for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) P.push([i * S + (i % NX ? (rnd() - .5) * 24 : 0), j * S + (j % NY ? (rnd() - .5) * 24 : 0)]);
let cells = "";
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const q = [P[j * (NX + 1) + i], P[j * (NX + 1) + i + 1], P[(j + 1) * (NX + 1) + i + 1], P[(j + 1) * (NX + 1) + i]];
  const o = (rnd() * .07).toFixed(3);
  cells += `<path d="M${q.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L")}Z" fill="#fff" fill-opacity="${o}"/>`;
}
const body = "M0 -230C60 -190 90 -110 88 -30L80 150L-80 150L-88 -30C-90 -110 -60 -190 0 -230Z";
const stars = [[322, 92, 15], [62, 330, 11], [352, 300, 10], [120, 508, 13], [258, 566, 9], [206, 60, 8], [44, 590, 8]].map(s => star(...s)).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="${KS.ink}"/>
<g>${cells}</g>
<circle cx="92" cy="168" r="62" fill="${KS.teal}"/>
<ellipse cx="92" cy="168" rx="104" ry="22" fill="none" stroke="${KS.sky}" stroke-width="13" transform="rotate(-16 92 168)"/>
<path d="M30 168a62 62 0 0 1 124 0Z" fill="${KS.teal}" transform="rotate(-16 92 168)"/>
<circle cx="318" cy="452" r="38" fill="${KS.sky}"/>
<path d="${stars}" fill="${KS.yellow}"/>
<g transform="translate(214 318) rotate(28) scale(.66)">
<defs><clipPath id="b"><path d="${body}"/></clipPath></defs>
<path d="M-40 150C-40 205 -18 240 0 275C18 240 40 205 40 150Z" fill="${KS.yellow}"/>
<path d="M-78 30L-160 150L-160 200L-78 150ZM78 30L160 150L160 200L78 150Z" fill="${KS.coral}"/>
<path d="${body}" fill="#fff"/>
<path d="M-200 -320L200 -320L200 -112Q0 -88 -200 -112Z" fill="${KS.coral}" clip-path="url(#b)"/>
<circle cx="0" cy="-15" r="58" fill="${KS.teal}"/><circle cx="0" cy="-15" r="40" fill="${KS.sky}"/>
</g>
</svg>
`;
fs.writeFileSync(process.argv[2], svg);
console.log(svg.length, "bytes");
