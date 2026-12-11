# Install and update Efficiency

## Marketplace installation

Install and update Efficiency from the [Geldmacher Marketplace](https://github.com/geldmacher/marketplace). Select `geldmacher-efficiency` and follow the instructions for your host. See the catalog for current OpenCode availability.

## Upgrading from older installs

The Marketplace is the default source for Grok Build, Codex, and OpenCode. Older local copies and release installs are not removed automatically.

- Grok Build: Check Customize and keep only the Marketplace copy active. Remove any copy under `~/.cursor/plugins/local/geldmacher-efficiency`. If only `.geldmacher-efficiency.release` is left there, delete that folder before you use the release installer, because otherwise the installer stops with "interrupted state".
- Codex: Run `codex plugin list`. If the same plugin also shows up as a personal entry, remove that entry. Optionally delete the old `~/.codex/plugins/geldmacher-efficiency` folder.
- OpenCode: Run `opencode plugin update 'github:geldmacher/marketplace#main::path:opencode/geldmacher-efficiency'`, then `opencode plugin list`. In `opencode.json`, `skills` should not list any `~/.config/opencode/geldmacher-efficiency/skills` path. Remove the old `commands/install-new-release-from-repo.md`.

Then start a fresh session and check source and version.

## Before you start

Use the package key `cursor` for Grok Build (formerly Cursor) desktop, `codex` for Codex, and `opencode` for OpenCode 2.1.2.


## Install or update with the release skill

Choose `efficiency-install-release` in your host and ask it to install, update, or preview the stable Efficiency release. The skill uses this plugin's verified GitHub release ZIP for one host. It works from an installed package or its source checkout, and it can run without a Marketplace installation.

From the source checkout, use Node.js 22 or later and run these steps with the intended host (`cursor`, `codex`, or `opencode`). Set `release_dir` to a new directory before downloading. Preview and apply use the same verified files.

```sh
npm run install:release -- --host cursor --download-dir "$release_dir"
npm run install:release -- --host cursor --release-dir "$release_dir" --dry-run
# After checking Customize, set archive_sha256 to the hash shown by the preview.
npm run install:release -- --host cursor --release-dir "$release_dir" --archive-sha256 "$archive_sha256" --confirm-local-source
```

Use `--confirm-local-source` only for Grok Build. Check Customize and disable an active Marketplace copy before applying. For Codex and OpenCode, use the same archive hash and omit that flag. If the files change, preview them again.

For rollback, download the verified assets for the chosen older release as described below, preview that directory, and use `--replace-existing` only after approving the replacement. If switching installation sources, disable the old copy before activating the new one. Check the version and source in a fresh session.


## Update from Efficiency 3.6.0 through 3.10.0

Efficiency 3.6.0–3.10.0 only reads schema 1. Run the [one-time upgrade script](../skills/efficiency-install-release/scripts/upgrade-from-schema1.mjs) from a trusted current Efficiency source checkout or stable source tag with its companion modules. It verifies and installs the release with those local modules. It does not execute the installer bundled in the downloaded ZIP. Set `release_dir` to a new directory.

```sh
node skills/efficiency-install-release/scripts/upgrade-from-schema1.mjs --host cursor --download-dir "$release_dir"
# Use the preview archive_sha256 and check Customize before confirming the local source.
node skills/efficiency-install-release/scripts/upgrade-from-schema1.mjs --host cursor --release-dir "$release_dir" --apply --archive-sha256 "$archive_sha256" --confirm-local-source
```

The first command previews the update. If it reports that replacement requires approval, approve the named installation before adding `--replace-existing` to the second command. For Codex, choose `--host codex` and omit `--confirm-local-source`. Later updates use the regular Efficiency release skill.

## Manual installation

1. Select the [latest stable release](https://github.com/geldmacher/efficiency/releases/latest) and retain that tag throughout. Download `geldmacher-efficiency-<host>-<tag>.zip`, `SHA256SUMS`, and `provenance.json` from that release.
2. Follow [verification](#verify-the-download) before extracting into a private temporary directory. Inspect the package structure as described below.
3. Use the instructions for your host to place the complete package, including hidden files. Complete [activation](#finish-installation) and confirm the installed version.

## Manual update

Repeat the download and verification for the new stable tag. Compare the complete package with the installed copy. If identical, keep the current files. Before replacing a locally modified or newer copy, review the difference and decide which version to keep. Replace the whole package when approved, preserve unrelated settings, and repeat activation. Use an earlier verified release for rollback.

## Finish installation

Reload Grok Build or start a fresh Codex task or OpenCode session. Confirm the installed version and invoke the plugin's main skill from the intended source.

## Technical installation reference

Each Efficiency GitHub Release contains separate packages for Grok Build (`cursor`), Codex, and OpenCode. Download only the archive for the intended host plus `SHA256SUMS` and `provenance.json` from the [latest GitHub Release](https://github.com/geldmacher/efficiency/releases/latest). You do not need the other host archives or `RELEASE_NOTES.md` to verify this selected download. Do not install an archive until both the selected archive and `provenance.json` match their entries in `SHA256SUMS`. Extra checksum lines for the other hosts are expected and are not a mismatch.

## Verify the download

On macOS or Linux, replace the example version and host when necessary, then verify exactly the two downloaded files that are covered by `SHA256SUMS`:

```sh
archive="geldmacher-efficiency-cursor-v6.1.2.zip"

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
```

On Windows PowerShell, the equivalent check selects the exact two entries before comparing their hashes:

```powershell
$archive = "geldmacher-efficiency-cursor-v6.1.2.zip"
$files = @($archive, "provenance.json")
$checksumLines = Get-Content -LiteralPath .\SHA256SUMS

foreach ($file in $files) {
  $pattern = '^(?<hash>[0-9a-fA-F]{64})\s+\*?' + [regex]::Escape($file) + '$'
  $matches = @($checksumLines | Select-String -Pattern $pattern)
  if ($matches.Count -ne 1) {
    throw "SHA256SUMS must contain exactly one entry for $file"
  }
  $expected = $matches[0].Matches[0].Groups['hash'].Value.ToLowerInvariant()
  $actual = (Get-FileHash -LiteralPath ".\$file" -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actual -ne $expected) {
    throw "SHA-256 mismatch for $file"
  }
  Write-Host "$($file): OK"
}
```

`provenance.json` additionally identifies the exact version, tag, repository commit, Git tree, target content hashes, archive hashes, file counts, release-gate result, release-notes hash, and receipt. Confirm that its version, tag, repository, and selected archive name describe the intended release. A checksum or identity mismatch is a hard stop.


Every archive must expand to exactly one top-level `geldmacher-efficiency/` directory. Avoid an additional nesting level such as `geldmacher-efficiency/geldmacher-efficiency/`. Before installation, confirm that the host manifest is located at:

- Grok Build: `geldmacher-efficiency/.cursor-plugin/plugin.json`
- Codex: `geldmacher-efficiency/.codex-plugin/plugin.json`
- OpenCode: `geldmacher-efficiency/.opencode-plugin/plugin.json`

## Grok Build

Install the Grok Build desktop package, the `cursor` archive, at the local plugin path. That path is unchanged from Cursor:

Grok Build resolves bundled paths through `${CURSOR_PLUGIN_ROOT}`. The Grok Build Terminal UI is not a release host.

- macOS/Linux: `~/.cursor/plugins/local/geldmacher-efficiency`
- Windows: `%USERPROFILE%\.cursor\plugins\local\geldmacher-efficiency`

Local plugin imports must be allowed. The desktop editor loads both copies when a local plugin and a Marketplace plugin have the same name. Keep only the intended copy active during verification. See the [Grok Build local plugin documentation](https://docs.grok.com/build/agents-window/plugins#test-plugins-locally).

For a first installation, extract the archive to a temporary directory and move its single `geldmacher-efficiency` directory to that destination. For an update, remove the current directory, place the new complete directory at the same path, and do not merge old and new files. Then reload Grok Build, or run Developer: Reload Window. An older copy of the desktop app may still be named Cursor; reload the app you are using. Confirm `efficiency` in Customize and try `/efficiency` in a fresh conversation.

To roll back, install an older GitHub release at the same path and reload Grok Build. Keep that release's archive, `SHA256SUMS`, and `provenance.json` so the installed bytes remain verifiable.

## Codex

Install the contents at the personal Codex plugin path:

- macOS/Linux: `~/.codex/plugins/geldmacher-efficiency`
- Windows: `%USERPROFILE%\.codex\plugins\geldmacher-efficiency`

The personal Marketplace file is:

- macOS/Linux: `~/.agents/plugins/marketplace.json`
- Windows: `%USERPROFILE%\.agents\plugins\marketplace.json`

For a first installation, this is a complete personal Marketplace document. The `source.path` starts with `./` and is relative to the Marketplace root (the user home directory), not to the `.agents/plugins/` directory:

```json
{
  "name": "geldmacher-personal",
  "interface": {
    "displayName": "Geldmacher Plugins"
  },
  "plugins": [
    {
      "name": "geldmacher-efficiency",
      "source": {
        "source": "local",
        "path": "./.codex/plugins/geldmacher-efficiency"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL"
      },
      "category": "Developer Tools"
    }
  ]
}
```

If `marketplace.json` already exists, preserve its top-level `name`, `interface`, and every unrelated item in `plugins`. Add or replace only the `geldmacher-efficiency` item shown above; do not replace the whole catalog merely to install this plugin.

Source placement is not installation or activation. After creating or changing the Marketplace entry or its source directory:

1. Fully quit and restart the ChatGPT/Codex desktop app; closing only its window is insufficient.
2. Open the **Plugins Directory**, choose **Geldmacher Plugins** (or the preserved display name of your existing personal Marketplace), and install Efficiency. For an update or rollback, use the available refresh or reinstall action there so the host materializes the selected source again.
3. Confirm that the installed copy exists below `~/.codex/plugins/cache/geldmacher-personal/geldmacher-efficiency/local/` on macOS/Linux or `%USERPROFILE%\.codex\plugins\cache\geldmacher-personal\geldmacher-efficiency\local\` on Windows. If an existing Marketplace keeps another top-level `name`, that name replaces `geldmacher-personal` in the cache path. Local Marketplace plugins run from this cache copy, not directly from `~/.codex/plugins/geldmacher-efficiency`.
4. Review any plugin trust request, then start a new Codex task. An already running task does not prove that the refreshed cache copy is active.

These Marketplace, cache, restart, Plugins Directory, and new-task boundaries follow the [official OpenAI plugin documentation](https://developers.openai.com/plugins/build/plugins).

For an update, replace the source with the complete verified directory from the new archive, keep the Marketplace entry pointed at the same path, and repeat all four activation steps above. The previous source directory is not retained. Verify the manifest version in the refreshed cache copy before starting the new task.

For rollback, install an older GitHub release at the same source path, keep the Marketplace entry unchanged, and repeat the same restart, Plugins Directory refresh or reinstall, cache-version check, and new-task steps. Do not combine files from different versions and do not treat the source bytes as proof that the cached installed copy changed.

## OpenCode

Install the package at:

- macOS/Linux: `~/.config/opencode/geldmacher-efficiency`
- Windows: `%USERPROFILE%\.config\opencode\geldmacher-efficiency`

OpenCode configuration and commands are shared. Merge only this plugin's entries and preserve all unrelated settings, skill paths, and commands. Keep originals in memory and create no backups. Roll back by installing an older GitHub release.

OpenCode 2.1.2 discovers skills from directories listed in the `skills` array of `opencode.json` or `opencode.jsonc`. Register this package's `skills/` directory with an absolute path. Relative paths in `skills` are resolved from the working directory, not from the config file, so do not use a relative entry. Leave `opencode.jsonc` unchanged. Preserve all existing keys and skill entries. Add the absolute `skills/` path only when that path is absent.

Skill ids are the directory names. `efficiency`, `context-optimization`, `rtk-setup`, and `rtk-filter-design` stay available for model auto-invocation. `rtk-update` sets `disable-model-invocation: true`, so OpenCode 2.1.2 leaves them out of the model list until you invoke them. `@efficiency` loads the skill. `/efficiency` runs the command that loads the same skill. The same pair works for every packaged skill. Commands live in the package and are installed to `~/.config/opencode/commands/<name>.md`. Stop if a destination file exists and its ownership cannot be verified. A skill name alone does not establish ownership.

The manifest's `opencodeCompatibility` value is `2.1.2`. Do not add `CLAUDE.md`, `opencode/slash`, or `opencode/autoinvoke: false`. Do not install this package into `~/.agents/skills` or `~/.claude/skills`.

For an update, replace the whole package directory. Keep the skills path. Replace only command files whose ownership you can verify. Start a new session and check `@efficiency` and `/efficiency`.

To uninstall, run `npm run deploy:uninstall` from a development checkout, or remove only Efficiency's skills entries, Efficiency command files whose ownership can be verified, and `~/.config/opencode/geldmacher-efficiency`. Preserve all unrelated entries and commands and leave `opencode.jsonc` in place.

## Verify the installed layout

After copying, verify that the manifest sits directly below the destination, that its `name` is `geldmacher-efficiency`, and that its `version` matches the selected release. For OpenCode, also verify that the `skills` entry points at this package's `skills/` directory and that each packaged Efficiency command is present under `~/.config/opencode/commands/`. The archive checksum proves downloaded bytes; it does not prove that Grok Build reloaded, the Codex Marketplace accepted the entry, a new Codex task loaded the package, or a new OpenCode session loaded the skills. Confirm those host-specific activation steps separately.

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
