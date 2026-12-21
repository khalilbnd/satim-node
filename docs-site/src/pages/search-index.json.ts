import type { APIRoute } from 'astro';
import { getCollection, render } from 'astro:content';
import { groupOf, hrefOf, NAV_ORDER } from '../lib/nav';

/**
 * Build-time search index: one record per page plus one per h2/h3 section.
 * Text is derived from the MDX source with markup stripped; code is kept so
 * identifiers (method names, error codes) are searchable.
 */
interface Doc {
  t: string;
  h: string | null;
  u: string;
  g: string;
  d: string;
  x: string;
}

/** Replace each top-level `{...}` JSX expression by the string literals it contains. */
function jsxStrings(src: string): string {
  let out = '';
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== '{') {
      out += src[i];
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < src.length; j++) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}' && --depth === 0) break;
    }
    const expr = src.slice(i, j + 1);
    const strings = [...expr.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map(
      (m) => m[1] ?? m[2]
    );
    out += ` ${strings.join(' ')} `;
    i = j;
  }
  return out;
}

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/** Prose first (it makes the best snippet), then code, so identifiers stay searchable. */
function toText(src: string): string {
  const code: string[] = [];
  const prose = src.replace(
    /^([ \t]*)```[^\n]*\n([\s\S]*?)^\1```[ \t]*$/gm,
    (_m, _i, body: string) => {
      code.push(body);
      return ' ';
    }
  );
  const text = jsxStrings(
    prose
      // drop import/export lines
      .replace(/^\s*(import|export)\s.+$/gm, ' ')
  )
    // JSX/HTML tags: keep attribute values (titles, ParamTable rows), drop names and brackets
    .replace(
      /<\/?[A-Za-z][\w.]*([^>]*)>/g,
      (_m, attrs: string) => ` ${attrs.replace(/(^|\s)[\w-]+=/g, ' ').replace(/["'\/]/g, ' ')} `
    )
    // markdown links/images: keep label
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    // emphasis / inline code / table pipes and rules / heading marks
    .replace(/[*_`|>#]/g, ' ')
    .replace(/(^|\s)-{3,}(?=\s|$)/g, ' ');
  return clean(`${clean(text)} ${clean(code.join(' '))}`);
}

export const GET: APIRoute = async () => {
  const docs = (await getCollection('docs')).sort(
    (a, b) => NAV_ORDER.indexOf(a.id) - NAV_ORDER.indexOf(b.id)
  );
  const out: Doc[] = [];

  for (const entry of docs) {
    const { headings } = await render(entry);
    const base = hrefOf(entry.id);
    const g = groupOf(entry.id)?.label ?? '';
    const body = entry.body ?? '';

    // Split the source at h2/h3 lines; headings[] (from the renderer) gives the real slugs in order.
    const parts = body.split(/^#{2,3}\s+.+$/m);
    const sectionHeads = headings.filter((h) => h.depth === 2 || h.depth === 3);

    out.push({
      t: entry.data.title,
      h: null,
      u: base,
      g,
      d: entry.data.description,
      x: toText(parts[0] ?? '').slice(0, 600),
    });

    sectionHeads.forEach((h, i) => {
      out.push({
        t: entry.data.title,
        h: h.text,
        u: `${base}#${h.slug}`,
        g,
        d: entry.data.description,
        x: toText(parts[i + 1] ?? '').slice(0, 900),
      });
    });
  }

  return new Response(JSON.stringify(out), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
