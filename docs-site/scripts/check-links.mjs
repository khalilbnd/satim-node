/**
 * Verifies links in the built site (dist/):
 *  - every internal href resolves to a generated page or asset
 *  - every #fragment exists as an id on the target page
 *  - absolute links to the site's own origin (read from dist/sitemap-index.xml) are
 *    checked like internal links, so canonical/OG URLs work before the first deploy
 *  - with --external: every external URL answers. A redirect counts as an answer, and
 *    npm package pages (which block automated requests) are checked via the registry API
 *
 * Run after `astro build`: npm run check:links [-- --external]
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const EXTERNAL = process.argv.includes('--external');

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const exists = async (p) => {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
};

const files = await walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));

/** url path ("/api/satim/") -> Set of ids */
const ids = new Map();
const pages = new Map();
for (const f of htmlFiles) {
  const html = await readFile(f, 'utf8');
  const rel = '/' + relative(DIST, f).replace(/\\/g, '/');
  const urlPath = rel.endsWith('/index.html') ? rel.slice(0, -'index.html'.length) : rel;
  ids.set(urlPath, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  pages.set(urlPath, html);
}

let SITE_ORIGIN = null;
try {
  const sitemap = await readFile(join(DIST, 'sitemap-index.xml'), 'utf8');
  const loc = /<loc>([^<]+)<\/loc>/.exec(sitemap)?.[1];
  if (loc) SITE_ORIGIN = new URL(loc).origin;
} catch {
  // no sitemap: own-origin URLs are treated as external
}

const broken = [];
const external = new Map(); // url -> first page that uses it
let internalCount = 0;

/**
 * The page's markup outside <script> elements (inline scripts build URLs from
 * template strings that are not real links). Index-based, so any closing-tag
 * form such as `</script >` is handled.
 */
function outsideScripts(html) {
  const lower = html.toLowerCase();
  let out = '';
  let i = 0;
  for (;;) {
    const start = lower.indexOf('<script', i);
    if (start === -1) return out + html.slice(i);
    out += html.slice(i, start);
    const end = lower.indexOf('</script', start);
    if (end === -1) return out;
    const close = lower.indexOf('>', end);
    if (close === -1) return out;
    i = close + 1;
  }
}

for (const [from, html] of pages) {
  const markup = outsideScripts(html);
  for (const m of markup.matchAll(/<(?:a|link)\b[^>]*?\shref="([^"]+)"/g)) {
    let href = m[1].replace(/&amp;/g, '&');
    if (/^(mailto:|tel:|javascript:|data:)/.test(href)) continue;
    if (SITE_ORIGIN && href.startsWith(SITE_ORIGIN + '/')) href = href.slice(SITE_ORIGIN.length);
    if (/^https?:\/\//.test(href)) {
      if (!external.has(href)) external.set(href, from);
      continue;
    }
    internalCount++;
    const [pathPart, frag] = href.split('#');
    let target =
      pathPart === ''
        ? from
        : pathPart.startsWith('/')
          ? pathPart
          : posix.join(posix.dirname(from), pathPart);
    target = target.split('?')[0];

    let targetKey = target;
    if (!ids.has(targetKey)) {
      // Asset or file?
      const onDisk = join(DIST, decodeURIComponent(target));
      if (
        target.endsWith('/') ? !(await exists(join(onDisk, 'index.html'))) : !(await exists(onDisk))
      ) {
        broken.push(`${from}  ->  ${href}  (target not found)`);
        continue;
      }
      targetKey = null;
    }
    if (frag && targetKey !== null) {
      const id = decodeURIComponent(frag);
      if (!ids.get(targetKey)?.has(id)) broken.push(`${from}  ->  ${href}  (missing #${id})`);
    }
  }
}

let externalBroken = [];
if (EXTERNAL) {
  const check = async (pageUrl) => {
    // npmjs.com answers 403 to automated clients; the registry API is authoritative.
    const npmPkg = /^https:\/\/www\.npmjs\.com\/package\/((?:@[^/]+\/)?[^/?#]+)\/?$/.exec(
      pageUrl
    )?.[1];
    const url = npmPkg ? `https://registry.npmjs.org/${npmPkg.replaceAll('/', '%2F')}` : pageUrl;
    for (const method of ['HEAD', 'GET']) {
      try {
        const res = await fetch(url, {
          method,
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
          headers: { 'User-Agent': 'docs-link-checker' },
        });
        if (res.ok || (res.status >= 300 && res.status < 400)) return null;
        if (method === 'GET') return res.status;
      } catch (e) {
        if (method === 'GET') return e.name;
      }
    }
    return 'unknown';
  };
  const urls = [...external.keys()];
  const results = await Promise.all(urls.map(async (u) => [u, await check(u)]));
  externalBroken = results
    .filter(([, r]) => r !== null)
    .map(([u, r]) => `${external.get(u)}  ->  ${u}  (${r})`);
}

console.log(
  `Checked ${internalCount} internal links across ${pages.size} pages${EXTERNAL ? ` and ${external.size} external URLs` : ` (${external.size} external URLs skipped; pass --external)`}.`
);
if (broken.length || externalBroken.length) {
  for (const b of [...broken, ...externalBroken]) console.error('  ✖ ' + b);
  console.error(
    `✖ ${broken.length} broken internal, ${externalBroken.length} broken external link(s).`
  );
  process.exit(1);
}
console.log('✔ No broken links.');
