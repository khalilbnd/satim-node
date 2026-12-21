/**
 * Shiki transformer that exposes code-fence metadata to CSS/JS:
 *   ```ts title="server.ts"   -> <pre data-title="server.ts" data-language="ts">
 * The `nocheck` flag is consumed by scripts/check-examples.mjs and ignored here.
 * @returns {import('shiki').ShikiTransformer}
 */
export function codeMeta() {
  return {
    name: 'satim-docs:code-meta',
    pre(node) {
      const raw = this.options.meta?.__raw ?? '';
      const title = /title="([^"]+)"/.exec(raw)?.[1];
      if (title) node.properties['data-title'] = title;
      node.properties['data-language'] = this.options.lang;
      node.properties['tabindex'] = '0';
    },
  };
}
