/**
 * Type-checks every TypeScript code block in the docs against the SDK's real
 * type declarations (../dist/index.d.ts, built with `npm run build` at the repo root).
 *
 * Rules for docs authors:
 * - ```ts / ```typescript / ```tsx blocks are checked; add `nocheck` to the fence meta
 *   to skip one (only for deliberately invalid or partial snippets, e.g. "don't do this").
 * - Each block is compiled as its own ES module, so import what you use.
 * - A block with `title="name.ts"` is written under that file name, in a folder shared by
 *   the page's titled blocks, so multi-file examples can import each other (`./name`).
 * - A few ambient names are predeclared for fragments (see PRELUDE below).
 *
 * Run: npm run check:examples
 */
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONTENT = join(ROOT, 'src/content/docs');
// EXAMPLES_OUT lets parallel runs use separate folders; argv filters pages by path prefix.
const OUT = process.env.EXAMPLES_OUT || join(ROOT, 'scripts/.examples');
const FILTERS = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const SDK_TYPES = join(ROOT, '../dist/index.d.ts');

const PRELUDE = `import type { Satim } from 'satim-node-sdk';
declare global {
  /** A configured client, for fragments that start after construction. */
  const satim: Satim;
  /** A SATIM order id returned by registerOrder(). */
  const orderId: string;
}
export {};
`;

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (e.name.endsWith('.mdx') || e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

if (!existsSync(SDK_TYPES)) {
  console.error(`Missing ${SDK_TYPES}. Run "npm run build" in the repository root first.`);
  process.exit(2);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'prelude.d.ts'), PRELUDE);

const FENCE = /^([ \t]*)```(ts|typescript|tsx)([^\n]*)\n([\s\S]*?)^\1```[ \t]*$/gm;
const map = new Map(); // generated file -> { page, line }
let checked = 0;
let skipped = 0;

for (const file of await walk(CONTENT)) {
  const src = await readFile(file, 'utf8');
  const page = relative(CONTENT, file).replace(/\\/g, '/');
  if (FILTERS.length && !FILTERS.some((f) => page.startsWith(f))) continue;
  let m;
  let n = 0;
  while ((m = FENCE.exec(src))) {
    const [, indent, lang, meta, body] = m;
    if (/\bnocheck\b/.test(meta)) {
      skipped++;
      continue;
    }
    n++;
    const startLine = src.slice(0, m.index).split('\n').length + 1; // first code line
    const code = indent ? body.replace(new RegExp(`^${indent}`, 'gm'), '') : body;
    const pageKey = page.replace(/\.mdx?$/, '').replace(/[\\/]/g, '__');
    const title = /\btitle="([\w./-]+\.tsx?)"/.exec(meta)?.[1];
    const name = title
      ? `${pageKey}/${title.replace(/^(\.\.?\/)+/, '')}`
      : `${pageKey}__${n}.${lang === 'tsx' ? 'tsx' : 'ts'}`;
    await mkdir(dirname(join(OUT, name)), { recursive: true });
    await writeFile(join(OUT, name), `${code}\nexport {};\n`);
    map.set(name, { page, line: startLine });
    checked++;
  }
}

const tsconfig = {
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    lib: ['ES2022', 'DOM'],
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    experimentalDecorators: true,
    emitDecoratorMetadata: true,
    types: ['node'],
    typeRoots: [join(ROOT, 'node_modules/@types')],
    baseUrl: '.',
    paths: { 'satim-node-sdk': [relative(OUT, SDK_TYPES).replace(/\\/g, '/')] },
  },
  include: ['./**/*.ts', './**/*.tsx'],
};
await writeFile(join(OUT, 'tsconfig.json'), JSON.stringify(tsconfig, null, 2));

const tsc = join(ROOT, 'node_modules/typescript/bin/tsc');
const res = spawnSync(
  process.execPath,
  [tsc, '-p', join(OUT, 'tsconfig.json'), '--pretty', 'false'],
  {
    encoding: 'utf8',
    cwd: OUT,
  }
);

const errors = (res.stdout + res.stderr)
  .split('\n')
  .filter((l) => /error TS\d+/.test(l))
  .map((l) => {
    const mm = /^(.+?)\((\d+),(\d+)\): (.*)$/.exec(l.trim());
    if (!mm) return l;
    const [, rawFile, line, col, msg] = mm;
    const f = relative(OUT, join(OUT, rawFile)).replace(/\\/g, '/');
    const loc = map.get(f);
    return loc
      ? `${loc.page}:${loc.line + Number(line) - 1}:${col}  ${msg}`
      : `${f}:${line}:${col}  ${msg}`;
  });

if (errors.length) {
  console.error(`✖ ${errors.length} type error(s) in docs examples:\n`);
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}
console.log(
  `✔ ${checked} TypeScript example(s) type-check against satim-node-sdk (${skipped} marked nocheck).`
);
