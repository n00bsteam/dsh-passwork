# dsh-passwork

Passwork password manager plugin for DeepSeek Harness.

- `packages/dsh-passwork/` — the published package `@n00bsteam/dsh-passwork`:
  native Host plugin plus the settings card. Package docs:
  [packages/dsh-passwork/README.md](packages/dsh-passwork/README.md).
- `marketplace/` — the single catalog entry to submit to `awesome-dsh-plugin`.
- `scripts/check-identity.mjs` — package/patch/client identity check used by CI.
- `.github/workflows/ci.yml` — syntax, identity and package checks.
- `dist/` — local release tarball output (not committed).

The repository contains only the native Host plugin; the earlier MCP prototype is not
part of the repository or its history.

## Plugin highlights

- Native `passwork_*` tools, no MCP bridge and no external runtime.
- Server URL, token pair and default vault configured in **Plugins → Installed plugins → Passwork**.
- Tokens live in the DSH credential store and rotate automatically.
- Records are filed under per-service folders (`service=` on save).
- Passwords masked unless `reveal=true`.

Passwork client-side encryption (Zero Knowledge) is **not** supported in v1: use a
server with CSE disabled.

## Local development

```text
Plugins → Add plugin → /path/to/dsh-passwork/packages/dsh-passwork
```

No build step: `index.js` and `client.js` are plain ESM. Disable/enable the bundle
after editing the Host half; refresh the page after editing the client half.

## Publishing path

The DSH marketplace reads the curated
[`awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
catalog; installs are restricted to entries listed there.

1. Push this repository to GitHub and add the `dsh-plugin` topic.
2. Create a GitHub Release with `dist/dsh-passwork.tgz` attached under the
   version-free asset name `dsh-passwork.tgz`.
3. PR one file to `awesome-dsh-plugin`:
   `data/plugins/n00bsteam__dsh-passwork--packages-dsh-passwork.yml` with the
   content from [marketplace/](marketplace/).
4. Optional: `npm publish --access public` from `packages/dsh-passwork` for faster
   installs and download counts.

## License

Apache-2.0.
