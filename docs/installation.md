# Install and update Efficiency

## Marketplace installation

Use the [Geldmacher Marketplace](https://github.com/geldmacher/marketplace) by default. Check for an existing `geldmacher-efficiency` installation before enabling a new source. If a host cannot confirm which copy is active, pause and check with the user. A failed refresh never authorizes a second installation.

- **Codex** — Register the catalog once with `codex plugin marketplace add geldmacher/marketplace --sparse .agents/plugins --sparse codex`. Install with `codex plugin add geldmacher-efficiency@geldmacher-marketplace`. Update an existing source with `codex plugin marketplace upgrade geldmacher-marketplace`. Inspect `codex plugin list --json`.
- **Grok Build** — With GitHub connected, open **Customize → Marketplace → Add Marketplace → Import from GitHub**, enter `https://github.com/geldmacher/marketplace` and select `geldmacher-efficiency`. Refresh the source for updates and check Customize.
- **OpenCode** — Run `opencode plugin add 'github:geldmacher/marketplace#main::path:opencode/geldmacher-efficiency'`. Use `opencode plugin update 'github:geldmacher/marketplace#main::path:opencode/geldmacher-efficiency'` for updates. Check `opencode plugin list`.

Start a fresh session and confirm the selected source, version and `efficiency` skill. Keep using native updates for this source.

## Upgrading from older installs

Existing Marketplace installations use the native update above. For a direct installation made with a previous installer, perform a **one-time clean reinstall**. Older installers, earlier receipts, and downgrades are unsupported. Stop if ownership is unclear, the host still lists a competing source, or only part of an installation remains. Inspect both paths in the diagnostic before proceeding.

1. Identify the active version and source. Save your changes outside the plugin load path. Keep unrelated entries, settings and hook trust.
2. Remove only this plugin's registration for the relevant host.
   - **Codex** — Inspect `codex plugin list --json`. Use `codex plugin remove <exact-id>` with the listed ID. Remove just the matching local source from `~/.agents/plugins/marketplace.json`. Leave host caches alone. The local folder is `~/.codex/plugins/geldmacher-efficiency`.
   - **Grok Build** — Disable the local import in Customize. The local folder is `~/.cursor/plugins/local/geldmacher-efficiency`.
   - **OpenCode** — Unregister only `~/.config/opencode/geldmacher-efficiency/skills` in `opencode.json` and remove only commands you verified belong to this plugin. Keep JSONC and other commands intact. The local folder is `~/.config/opencode/geldmacher-efficiency`.
3. Move that plugin folder and its sibling `.geldmacher-efficiency.release` outside the load path. Inspect any missing or unexpected files before continuing. Confirm the old source is inactive.
4. Install once from the Marketplace or use the current trusted checkout below. Start a fresh session and confirm a single active source, version and skill.

When switching from the Marketplace to direct releases, first remove this plugin's registration in Codex or OpenCode, or disable its Marketplace copy in Grok Build Customize. Merely disabling a Codex entry leaves it registered.

## Before you start

Use the package key `cursor` for Grok Build (formerly Cursor) desktop, `codex` for Codex, and `opencode` for OpenCode 2.1.2.

## Install or update with the release skill

Choose `efficiency-install-release` in your host and ask it to install, update, or preview the stable Efficiency release. The skill uses this plugin's verified GitHub release ZIP for one host. It works from an installed package or its source checkout, and it can run without a Marketplace installation.

From a trusted current source checkout, use Node.js 22 or later and run these steps with the intended host (`cursor`, `codex`, or `opencode`). Set `release_dir` to a new directory before downloading. No plugin or development dependencies need to be installed first. Preview and apply use the same verified files.

```sh
npm run install:release -- --host cursor --download-dir "$release_dir"
npm run install:release -- --host cursor --release-dir "$release_dir" --dry-run
# After checking Customize, set archive_sha256 to the hash shown by the preview.
npm run install:release -- --host cursor --release-dir "$release_dir" --archive-sha256 "$archive_sha256" --confirm-local-source
```

Add `--confirm-local-source` only when the preview requires it. Disable competing copies in Grok Build Customize. If the Codex CLI is unavailable, confirm in Plugins Directory that the competing registration has been removed. For OpenCode and Codex with the CLI, omit that flag. If the files change, preview them again.

The installer requires a complete schema 3 release. It verifies the archive, checksums, provenance and release notes. Updates require an intact installation and matching evidence. After a failed write, inspect the reported paths and retry the current release. If verification fails, follow the clean reinstall steps above.

If OpenCode cannot write or remove a command, restore write access and preview again. An interrupted update can leave `.geldmacher-efficiency.pending-commands.json` beside the plugin. It lists command names only. If the preview reports incomplete registration, compare each listed file with the previous package. Save edits and move only confirmed old plugin commands outside the commands directory. Stop if ownership is unclear. Leave the pending file in place, preview again and apply the current version. Successful registration clears the file.

## Finish installation

The following paths describe the direct installer. Confirm the manifest version and source, then verify `efficiency` and `efficiency-install-release` in a fresh session. A successful write alone cannot confirm activation.

## Grok Build

The release installer uses `~/.cursor/plugins/local/geldmacher-efficiency` and `.cursor-plugin/plugin.json`. Allow local imports and check Customize. Reload Grok Build with **Developer: Reload Window** and verify `/efficiency` in a new task. Check hook trust after updates.

Grok Build resolves bundled paths through `${CURSOR_PLUGIN_ROOT}`. The Grok Build Terminal UI is not a release host.

## Codex

The installer registers `~/.codex/plugins/geldmacher-efficiency` in the personal catalog. Check the installed source and version with `codex plugin list --json`. If a refresh is pending, fully restart the desktop app and install or refresh the personal entry in Plugins Directory. Check that the cached copy matches the selected release and start a new task to verify `$efficiency`. Leave unrelated settings and the cache intact.

## OpenCode

The installer registers `~/.config/opencode/geldmacher-efficiency/skills` and this plugin's commands under `~/.config/opencode/commands/`. Inspect `opencode.json` and `opencode.jsonc` for conflicting registrations. Leave `opencode.jsonc` and unrelated entries untouched. Check command ownership before any removal. Start a new session and verify `/efficiency` and `@efficiency`.

## Verify the download

For an optional independent check before preview, use the matching host and tag. The installer still verifies the release.

```sh
archive="geldmacher-efficiency-cursor-v7.1.0.zip"

verify_release_file() {
  file="$1"
  checksum_line="$(awk -v file="$file" '$2 == file { print; count++ } END { exit count == 1 ? 0 : 1 }' SHA256SUMS)" || {
    echo "SHA256SUMS must contain exactly one entry for $file" >&2
    exit 1
  }
  if command -v sha256sum >/dev/null 2>&1; then
    printf '%s\n' "$checksum_line" | sha256sum -c -
  else
    printf '%s\n' "$checksum_line" | shasum -a 256 -c -
  fi
}

verify_release_file "$archive" || exit 1
verify_release_file "provenance.json" || exit 1
verify_release_file "RELEASE_NOTES.md" || exit 1
```

## Optional Codex response guidance

This adds Efficiency's guidance for concise responses and simple, in-scope code changes to your global Codex instructions, so it can apply across projects. Plugin installation leaves those global instructions unchanged. Grok Build already includes the equivalent always-applied rule.

### Preview and configure

After installing the plugin, ask:

```text
$geldmacher-efficiency:response-simplicity-setup Check the current status and preview setup of persistent response guidance.
```

The skill reads the active global `AGENTS.override.md` or `AGENTS.md`, verifies the stable plugin source reported by `codex plugin list --json`, and shows the exact proposed patch. To apply it, approve that patch and request configuration. Then start a new task.

### How the reference works

The managed block tells Codex to read an absolute Markdown link to the installed package's `AGENTS.md` before the first response in each task. It uses an explicit read instruction; it does not rely on `@path` expansion. The package's `AGENTS.md` alone is not automatically global.

An update at the same stable installation path replaces the guidance without changing the global reference. Start a new task to use the updated text. Cache paths, `.build` output, temporary directories, and development checkouts are not supported reference targets.

A missing global file is valid for first setup. An unchanged legacy inline block can be migrated to the reference during an approved update. An intact reference needs no change. Modified blocks, duplicate or unpaired markers, equivalent unmarked rules, missing plugin files, and conflicting sources are reported without overwriting them. A configured reference is not proof that a fresh task has loaded it or followed it.

### Remove the guidance

```text
$geldmacher-efficiency:response-simplicity-setup Preview removal of the persistent response guidance.
```

After approval, the skill removes only its recognized managed block and preserves other instructions, including RTK imports. It can remove a broken reference even if the plugin source has disappeared.

Disabling the plugin does not remove this global block. If you no longer want the guidance, remove it separately; deleting the plugin first can leave a broken link.
