# CI release setup (semantic-release)

The Release workflow (`.github/workflows/release.yml`) runs on every push to `main`.
semantic-release reads the conventional commits since the last git tag, picks the next
version, publishes to npm, creates the git tag and GitHub release, and updates `CHANGELOG.md`.

## Release tooling lives in `.github/release/`

semantic-release and its plugins are **not** devDependencies of the SDK. They have their own
`package.json` and lockfile in `.github/release/`, and only the Release workflow installs them
(`npm ci --prefix .github/release`). This keeps them out of CI test runs, contributors' installs and
the root `npm audit` gate.

Known risk: `@semantic-release/npm` bundles its own copy of npm. At the time of writing, that copy
depends on `tar` 7.x, which has high-severity advisories fixed only in `tar` 8. Bundled dependencies
cannot be overridden from this repo. The vulnerable code runs only inside the Release job, which packs
and publishes this repository's own files. Dependabot watches `.github/release` and opens an update
once a fixed release is available. Check the current state with:

```bash
npm audit --prefix .github/release
```

To change release tooling versions, edit `.github/release/package.json` and run
`npm install --prefix .github/release`, then commit both files.

## npm authentication: Trusted Publishing (OIDC)

The workflow publishes through [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers).
GitHub Actions gets a short-lived OIDC token (the workflow has `permissions: id-token: write`), and
npm swaps it for a one-time publish credential. **No npm token is stored in GitHub secrets.**
Provenance attestations are generated automatically.

### One-time setup (package owner)

Do either of these. Both need an npm account that owns `satim-node-sdk`.

**Option A: CLI** (needs an npm 11 release with the `trust` command; check with `npm help trust`)

```bash
npm login
npm trust github satim-node-sdk --file release.yml --repository khalilbnd/satim-node
npm trust list satim-node-sdk
```

**Option B: website**

1. Open https://www.npmjs.com/package/satim-node-sdk/access
2. Under **Trusted publishing**, choose **GitHub Actions**.
3. Organization or user: `khalilbnd`. Repository: `satim-node`. Workflow filename: `release.yml`.
   Leave the environment empty.
4. Save.

After that, re-run the latest failed **Release** run, or push a releasable commit to `main`.

### Requirements

- `package.json` `repository.url` must point to `github.com/khalilbnd/satim-node`.
- npm CLI ≥ 11.5.1 performs the publish. The npm bundled with `@semantic-release/npm` 13 meets this.
- The workflow must run on GitHub-hosted runners.

### Hardening (optional, after the first successful OIDC publish)

On the package's **Settings** page, set **Publishing access** to
_"Require two-factor authentication and disallow tokens"_. Trusted Publishing keeps working, and
leaked or long-lived tokens can no longer publish.

## Troubleshooting

| Symptom                                             | Cause                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `OIDC token exchange ... 404 ... package not found` | No trusted publisher configured for this repo/workflow (see setup above)        |
| `EINVALIDNPMTOKEN Invalid npm token`                | OIDC failed, so semantic-release fell back to `NPM_TOKEN`, which is unset       |
| Next version computed as `1.0.0`                    | `tagFormat` mismatch; tags here are unprefixed (`1.2.0`), see `.releaserc.json` |

## Notes

- `GITHUB_TOKEN` is provided automatically by Actions. No secret is needed for GitHub releases.
- Git tags are **unprefixed** (`1.1.1`, `1.2.0`). `.releaserc.json` sets `"tagFormat": "${version}"` to match.
- A version is only released when there are releasable commits since the last tag
  (`fix:` → patch, `feat:` → minor, `BREAKING CHANGE` → major).
