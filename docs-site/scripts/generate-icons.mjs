/**
 * Generates every favicon / app icon / social image from the brand mark.
 * Run: npm run icons   (outputs are committed in public/)
 *
 * The mark: a payment card seen face-on (magnetic stripe + chip) in a rounded
 * green tile. Same geometry as src/components/Logo.astro.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const GREEN = '#0b6b4c';
const GREEN_DARK_UI = '#45c493';
const PAPER = '#fbfaf7';
const INK = '#16181d';

/** Favicon SVG: switches to the lighter green on dark browser chrome. */
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <style>
    .tile { fill: ${GREEN}; } .ink { fill: #ffffff; }
    @media (prefers-color-scheme: dark) { .tile { fill: ${GREEN_DARK_UI}; } .ink { fill: #08140f; } }
  </style>
  <rect class="tile" width="32" height="32" rx="8"/>
  <rect class="ink" x="6" y="9" width="20" height="4" rx="1"/>
  <rect class="ink" x="6" y="17" width="7" height="6" rx="1.5"/>
</svg>
`;

/** Raster source with fixed colors (raster formats cannot follow the color scheme). */
const mark = (size, { padding = 0, bg = null } = {}) => {
  const inner = size - padding * 2;
  const s = inner / 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}
  <g transform="translate(${padding} ${padding}) scale(${s})">
    <rect width="32" height="32" rx="${bg ? 0 : 8}" fill="${GREEN}"/>
    <rect x="6" y="9" width="20" height="4" rx="1" fill="#fff"/>
    <rect x="6" y="17" width="7" height="6" rx="1.5" fill="#fff"/>
  </g>
</svg>`;
};

const png = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

async function main() {
  await writeFile(`${PUBLIC}favicon.svg`, faviconSvg);

  const p16 = await png(mark(16));
  const p32 = await png(mark(32));
  const p48 = await png(mark(48));
  await writeFile(`${PUBLIC}favicon-16x16.png`, p16);
  await writeFile(`${PUBLIC}favicon-32x32.png`, p32);
  await writeFile(`${PUBLIC}favicon.ico`, await pngToIco([p16, p32, p48]));

  // iOS draws its own rounded mask, so the touch icon is a full-bleed square.
  await writeFile(`${PUBLIC}apple-touch-icon.png`, await png(mark(180, { bg: GREEN })));
  await writeFile(`${PUBLIC}icon-192.png`, await png(mark(192)));
  await writeFile(`${PUBLIC}icon-512.png`, await png(mark(512)));
  // Maskable: keep the mark inside the 80% safe zone on a solid background.
  await writeFile(
    `${PUBLIC}icon-maskable-512.png`,
    await png(mark(512, { padding: 64, bg: GREEN }))
  );

  const manifest = {
    name: 'satim-node-sdk documentation',
    short_name: 'satim-node',
    description: 'Node.js SDK for the SATIM payment gateway',
    start_url: '/',
    display: 'standalone',
    background_color: PAPER,
    theme_color: GREEN,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  await writeFile(`${PUBLIC}site.webmanifest`, JSON.stringify(manifest, null, 2) + '\n');

  // Open Graph card, 1200×630. Text uses widely available fonts because librsvg
  // renders with the fonts installed on the machine running this script.
  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect x="0" y="0" width="1200" height="8" fill="${GREEN}"/>
  <g transform="translate(96 150) scale(3)">
    <rect width="32" height="32" rx="8" fill="${GREEN}"/>
    <rect x="6" y="9" width="20" height="4" rx="1" fill="#fff"/>
    <rect x="6" y="17" width="7" height="6" rx="1.5" fill="#fff"/>
  </g>
  <text x="96" y="340" font-family="Consolas, 'IBM Plex Mono', monospace" font-size="76" font-weight="700" fill="${INK}">satim-node-sdk</text>
  <text x="96" y="410" font-family="'Segoe UI', 'IBM Plex Sans', Arial, sans-serif" font-size="36" fill="#464b55">Typed Node.js SDK for the SATIM payment gateway</text>
  <text x="96" y="460" font-family="'Segoe UI', 'IBM Plex Sans', Arial, sans-serif" font-size="30" fill="#686d78">CIB and Edahabia · zero runtime dependencies · TypeScript</text>
  <text x="96" y="550" font-family="Consolas, 'IBM Plex Mono', monospace" font-size="26" fill="${GREEN}">npm install satim-node-sdk</text>
</svg>`;
  await writeFile(`${PUBLIC}og-image.png`, await png(og));

  console.log('Icons written to public/');
}

await main();
