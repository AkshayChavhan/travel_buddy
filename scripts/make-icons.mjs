// Generates every PWA icon from one SVG so the artwork has a single source.
// Run: node scripts/make-icons.mjs   (sharp is a devDependency)
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const BG = "#0f766e"; // teal 700: road-sign green-blue, readable in daylight
const FG = "#ffffff";

// A compass needle inside a rounded tile. Simple shapes scale cleanly to 48px.
const svg = (size, padding) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${padding ? 0 : 22}" fill="${BG}"/>
  <g transform="translate(50 50) scale(${padding ? 0.72 : 0.86})">
    <circle r="36" fill="none" stroke="${FG}" stroke-width="5"/>
    <polygon points="0,-30 9,0 0,30 -9,0" fill="${FG}"/>
    <polygon points="0,-30 9,0 -9,0" fill="#fde047"/>
    <circle r="5" fill="${BG}"/>
  </g>
</svg>`;

const out = "public/icons";
await mkdir(out, { recursive: true });

// Standard icons: transparent-safe rounded tile.
for (const size of [192, 512]) {
  await sharp(Buffer.from(svg(size, false))).png().toFile(`${out}/icon-${size}.png`);
}
// Maskable icons: full-bleed background with the mark inside the 80% safe zone,
// because Android crops these into circles/squircles.
for (const size of [192, 512]) {
  await sharp(Buffer.from(svg(size, true))).png().toFile(`${out}/maskable-${size}.png`);
}
// iOS home-screen icon: square, no transparency, 180px.
await sharp(Buffer.from(svg(180, true))).png().toFile(`${out}/apple-touch-icon.png`);
// Favicon fallback for browsers.
await sharp(Buffer.from(svg(64, false))).png().toFile(`${out}/favicon-64.png`);
await writeFile(`${out}/icon.svg`, svg(512, false).trim());
console.log("icons written to", out);
