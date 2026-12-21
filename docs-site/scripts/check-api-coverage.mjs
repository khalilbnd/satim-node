/**
 * Fails if any public export of satim-node-sdk is undocumented.
 *
 * Source of truth: ../src/index.ts, read with the TypeScript compiler API.
 * Checked against the API reference pages (src/content/docs/api/*.mdx):
 *  - every exported symbol has a heading whose text is its name (`## SatimConfig`, `### registerOrder()`)
 *  - every public method of exported classes has a heading `methodName()`
 *  - every property of exported interfaces and every enum member is mentioned on the page
 *    that documents it (as `name` in prose, a table, or a ParamTable row)
 *
 * Run: npm run check:api
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ENTRY = join(ROOT, '../src/index.ts').replace(/\\/g, '/');
const API_DIR = join(ROOT, 'src/content/docs/api');

const program = ts.createProgram([ENTRY], {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10,
});
const checker = program.getTypeChecker();
const entry = program.getSourceFile(ENTRY);
const moduleSymbol = checker.getSymbolAtLocation(entry);
const exportsList = checker.getExportsOfModule(moduleSymbol);

/** @type {{name: string, kind: string, members: string[], methods: string[]}[]} */
const symbols = [];
/** Follow re-export chains (index.ts -> client/index.ts -> client/satim.ts). */
function resolve(sym) {
  let s = sym;
  for (let i = 0; i < 10; i++) {
    const d = s.declarations?.[0];
    if (s.flags & ts.SymbolFlags.Alias) s = checker.getAliasedSymbol(s);
    else if (d && ts.isExportSpecifier(d)) s = checker.getExportSpecifierLocalTargetSymbol(d) ?? s;
    else break;
  }
  return s;
}

for (const exp of exportsList) {
  const sym = resolve(exp);
  const decl =
    sym.declarations?.find(
      (d) =>
        ts.isClassDeclaration(d) ||
        ts.isInterfaceDeclaration(d) ||
        ts.isEnumDeclaration(d) ||
        ts.isFunctionDeclaration(d)
    ) ?? sym.declarations?.[0];
  const item = { name: exp.getName(), kind: 'value', members: [], methods: [] };
  if (decl && ts.isClassDeclaration(decl)) {
    item.kind = 'class';
    for (const m of decl.members) {
      const isPrivate =
        ts.getCombinedModifierFlags(m) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected);
      if (isPrivate || !m.name) continue;
      const n = m.name.getText();
      if (ts.isMethodDeclaration(m)) item.methods.push(n);
      else if (ts.isPropertyDeclaration(m) || ts.isGetAccessor(m)) item.members.push(n);
    }
  } else if (decl && ts.isInterfaceDeclaration(decl)) {
    item.kind = 'interface';
    for (const m of decl.members) if (m.name) item.members.push(m.name.getText());
  } else if (decl && ts.isEnumDeclaration(decl)) {
    item.kind = 'enum';
    for (const m of decl.members) item.members.push(m.name.getText());
  } else if (decl && ts.isFunctionDeclaration(decl)) {
    item.kind = 'function';
  }
  symbols.push(item);
}

const pages = {};
for (const f of await readdir(API_DIR)) {
  if (f.endsWith('.mdx')) pages[f] = await readFile(join(API_DIR, f), 'utf8');
}

const headingTexts = (src) =>
  [...src.matchAll(/^#{2,4}\s+(.+)$/gm)].map((m) => m[1].replace(/[`*]/g, '').trim());

const problems = [];
let documented = 0;
for (const s of symbols) {
  const page = Object.entries(pages).find(([, src]) => headingTexts(src).includes(s.name));
  if (!page) {
    problems.push(`${s.kind} ${s.name}: no "## ${s.name}" heading in any api/*.mdx page`);
    continue;
  }
  documented++;
  const [file, src] = page;
  for (const m of s.methods) {
    if (!headingTexts(src).includes(`${m}()`))
      problems.push(`${s.name}.${m}(): no "### ${m}()" heading in api/${file}`);
  }
  for (const m of s.members) {
    const re = new RegExp(`(\`${m}\`|name: '${m}'|\\b${s.name}\\.${m}\\b)`);
    if (!re.test(src)) problems.push(`${s.name}.${m}: not mentioned in api/${file}`);
  }
}

if (problems.length) {
  console.error(`✖ API reference is missing ${problems.length} item(s):\n`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
const memberCount = symbols.reduce((n, s) => n + s.members.length + s.methods.length, 0);
console.log(
  `✔ All ${documented}/${symbols.length} public exports and ${memberCount} members/methods are documented.`
);
