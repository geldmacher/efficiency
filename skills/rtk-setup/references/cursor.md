# Grok Build desktop RTK integration

Grok Build desktop, formerly Cursor, still uses RTK's `cursor` agent. Keep `rtk init --show --agent cursor`, `rtk hook cursor`, and `~/.cursor/cli-config.json`. Do not substitute a `grok` agent or hook name.

Inspect with `rtk init --show --agent cursor`. RTK may also print Claude-related status; only Cursor's registration and effective Cursor settings establish Cursor configuration. RTK 0.51.0 scopes `--agent cursor` setup to Cursor, without installing Claude files. This setup was verified with RTK 1.0.0, and hook registration is unchanged. The RTK 1.3.0 source still registers `rtk hook cursor`. That source was not executed here, so live registration on 1.3.0 remains unverified. Verify it with `rtk hook check --agent cursor '<command>'`. Before a requested global change, run `rtk init --global --agent cursor --dry-run` and summarize every affected file or setting, including files outside Cursor's directory. Older RTK versions may include Claude files in that preview; do not refresh unrelated hosts merely to record an update. Adding `--opencode` to that command also installs RTK's OpenCode plugin; leave it off unless OpenCode installation was requested.

Use `rtk hook check --agent cursor 'git status --short'` before the finite smoke. When the installed version provides `rtk hook cursor`, exercise it with this JSON on stdin; this tests the processor without executing the command:

```json
{"tool_name":"Shell","tool_input":{"command":"git status --short"}}
```

A supported rewrite must retain `rtk git status --short` in `updated_input.command`. RTK uses `preToolUse`, where Grok Build accepts `permission: ask` as a schema value only. The native shell policy determines whether the command requires approval. See the [Grok Build hook reference](https://docs.grok.com/build/agents-window/hooks#pretooluse).

Empty output or a missing rewrite for a valid payload and supported, policy-permitted command remains failed or unverified; inspect the active policy before diagnosing a rewrite bug. From RTK 1.2.0, an existing `~/.cursor/cli-config.json` that cannot be read or parsed makes `rtk hook cursor` print `{}` and leave the command unchanged, so the rewrite cannot bypass a rule RTK failed to load. A missing file leaves rewriting available. Treat that `{}` as the preserved host check. This settings outcome still holds in the v1.3.0 source and was not executed here. From RTK 1.2.1, a legacy `preToolUse` command counts as RTK's only when it is one word whose file name is `rtk-rewrite.sh`, including `~/.claude/hooks/rtk-rewrite.sh` and a quoted path. A command that mentions that file, passes it arguments, or joins it to another command is the user's. Init adds `rtk hook cursor` beside it. Uninstall removes `rtk hook cursor` and a one-word `rtk-rewrite.sh` command, and leaves the user command. From RTK 1.3.0, a deny and a defer also print `{}` and leave the command unchanged. That includes a deny that appears only after a line continuation is joined, and an ask that appears only then. When `cli-config.json` loads, that `{}` is the policy result. Cursor's registered command stays the exact string `rtk hook cursor`. `RTK.EXE hook cursor` is not that command, and the legacy file name `rtk-rewrite.sh` stays case-sensitive. This match was read from the v1.3.0 source and was not executed here.

Run the smoke through Grok Build and record the actual command and native approval result. Use `rtk gain --history` to confirm RTK execution. If the existing shell policy requires approval, confirm that execution waits for it. If the policy allows all suitable smoke commands to run immediately, record the observed path and leave native approval unverified. Keep the existing policy.

When post-update verification concerns custom TOML filters, RTK 0.44.0 was the historical baseline for their Cursor rewrite path; confirm current support and filter trust separately. Successful filter execution alone does not prove hook coverage.

For requested removal, preview `rtk init --global --agent cursor --uninstall --dry-run`. Apply only the authorized removal and re-inspect Grok Build registration. The RTK agent remains `cursor`.
