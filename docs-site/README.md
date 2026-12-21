# satim-node-sdk documentation

Source of https://satim-node.khalilbnd.site, built with [Astro](https://astro.build/) and MDX.

## Develop

```bash
# once: build the SDK, whose type declarations the example checker uses
cd .. && npm ci && npm run build && cd docs-site

npm ci
npm run dev        # http://localhost:4321
```

Requires Node.js 22.23.4 or newer.

## Validate

```bash
npm run validate
```

This runs, in order:

| Script           | Checks                                                                              |
| ---------------- | ----------------------------------------------------------------------------------- |
| `check:api`      | Every export, method and property of the SDK appears in `src/content/docs/api/`     |
| `check:examples` | Every `ts` code block type-checks against `../dist/index.d.ts`                      |
| `build`          | `astro check` (types) and the static build; also fails if nav and pages disagree    |
| `check:links`    | Every internal link and `#anchor` in `dist/` resolves (`-- --external` for the web) |

The **Docs** GitHub Actions workflow runs the same command on pull requests.

## Add or edit a page

1. Create `src/content/docs/<section>/<slug>.mdx` with `title` and `description` (max 200 characters)
   in the frontmatter. Do not add an `# H1`; the layout renders the title.
2. Add the slug to `src/lib/nav.ts`. The build fails if a page is missing from the navigation or the
   other way round.
3. Components (`Callout`, `Tabs`/`Tab`, `ParamTable`, `Steps`, `Cards`/`LinkCard`, `FileTree`, `Flow`,
   `Sequence`, `Badge`) are available without importing them. See `src/components/mdx/`.

### Code examples

- Each `ts` block is compiled as its own module: import what you use from `'satim-node-sdk'`.
  A client named `satim` and a string `orderId` are predeclared for short fragments.
- Blocks with `title="name.ts"` on the same page share a folder, so they can import each other.
- Add `nocheck` to the fence only for signatures or deliberately partial snippets.
- Never use real credentials, merchant identifiers or card numbers. Use placeholders such as
  `test-user` and `shop.example.dz`.

## Icons

`npm run icons` regenerates the favicons, web manifest and Open Graph image in `public/` from
`scripts/generate-icons.mjs`.
