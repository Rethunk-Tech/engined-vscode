# Changelog

All notable changes to this project are recorded here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Changed

- The extension now requires VS Code 1.150 or newer.

## [0.3.0] - 2026-12-15

### Added

- Engine log follow uses the door's live `GET .../logs?follow=true` SSE stream instead of re-fetching the dump.

### Removed

- The settings `engined.chat.splitChunkChars` and `engined.chat.splitAboveChars`: the extension no longer splits long user messages; the door does that when the route sets `split_messages`.
- The extension's local log-follow, `context_out` and prompt-split workarounds, now covered by the door.

### Fixed

- The VSIX no longer ships repo tooling config (`.gate.toml`, `canon.toml`, `knip.json` and friends) or `tsconfig.tsbuildinfo`.
- README and HUMANS.md: one install line, the real VS Code minimum (1.146.0), and `gate` in place of a `bun run ci` script that does not exist.

## [0.2.0] - 2026-11-21

### Fixed

- Obtain on an engine row works: the door reports `missing`, the menu matches the comma-joined context value, and a failed obtain shows an error instead of "obtained".
- A change to any wire field of a model row, such as role, vision, tools or capabilities, now counts as a model-list change.
- The automatic default model prefers the row the door marks `default`, before the first qualifying row.
- The release check runs `gate` directly; the `ci` script that ran `gate` made gate refuse to start.
- A streamed response with an oversized complete SSE frame is refused instead of read.
- `engined_transcribe` passes `translate` through to the transcribe request.
- A door's malformed `/models` rows are skipped instead of dropping the whole door, and egress and probe changes now count as a model-list change.
- Completions treat a directory exclude pattern as excluding its children, and a hard prompt split always advances a whole code point.

## [0.1.11] - 2026-11-12

### Fixed

- Confirmation dialogs name the workspace folder in multi-root workspaces, and name translate when a transcribe call asks for it.
- Tools refuse output paths that escape the workspace before any door call, and refuse workspace file reads over 32 MiB.
- `engined_search` skips files whose real path is outside the workspace folder, drops a file that grew past the size cap after it was checked, and cancels its index timers when the extension deactivates.
- A streamed response whose pending frame exceeds the size cap is cancelled instead of left open, and image preview frames larger than 32 KiB are ignored.
- Door entries with an empty name or a malformed shape are dropped from the configuration.

## [0.1.10] - 2026-11-12

### Fixed

- `engined_speak` accepts only audio voice files (wav, mp3, flac, ogg, oga, opus, m4a, aac, webm) up to 20 MiB, and refuses anything else before the confirmation dialog without reading it.
- `engined_search` discards a valid-JSON index file of the wrong shape and rebuilds it, instead of throwing on every search.
- `engined_search` keeps skipping gitignored files when the workspace holds a git submodule.
- Tool writes refuse a dangling symlink instead of following it out of the workspace.
- An edited workspace `engined.doors` list is not used until the user confirms it again.
- A door-sent tool-call `index` can no longer pollute `Array.prototype` or stall the extension host.
- Search and completions treat `.npmrc`, `.netrc`, `.pgpass`, `.pypirc`, `.git-credentials`, `.envrc`, `credentials*`, `*.p12` and `*.pfx` as secret files, matching names case-insensitively.
- Ghost text in a secret file only uses a local route, and offers nothing when none is configured.
- A workspace `engined.defaultModels.*` value that picks an off-machine route is not used until the user confirms that value.
- `engined_search` and completions no longer treat source files such as `credentials.ts` or `credentials.go` as secret; only `credentials` with no extension or a config/data extension is.
- The chat and image streams read `\r\n` and `\r` line endings and drop a stream whose unfinished frame grows without bound (1 MiB for chat, 512 MiB for image, whose final frame is a whole render), as the engine-events stream already did.
- The engine-events stream accepts `\r\n` and `\r` line endings and drops a stream whose unfinished frame passes 1 MiB.

### Changed

- The extension now requires VS Code 1.145 or newer.

### Fixed

- Search warns when results may leave the machine after a stale local chat, serializes index refreshes, retries files with missing embeddings, and skips binary files after one read.
- Chat skips tool calls with unparseable arguments, keeps the first in-flight chat's status when a second ends, and keeps today's usage when every door is unreachable.

## [0.1.9] - 2026-11-08

### Added

- Engines rows show a failing translation or rerank probe (`probes`); `engined_transcribe` passes the models row's `probe` to the translate refusal.

## [0.1.8] - 2026-10-18

### Added

- `engined.completions.disabledLanguages` and `engined.completions.inComments` gate inline completions by language and by whether the cursor sits in a comment.
- Engines rows follow live engine logs.

### Fixed

- Plain `http` doors on any host (LAN and remote) are kept, and each door's advertised egress is used as is.
- A workspace or folder `engined.doors` value is used only after a confirmation.
- Copy Fix copies only a single-line `engined` command, and Engines commands act only on a live, configured door's engine.

## [0.1.7] - 2026-10-18

- fix(release): install gate before the release check

## [0.1.6] - 2026-10-18

### Added

- Inline completions pause while the engines list shows the completion model waiting behind another job; the status bar appends `waiting`. `engined.completions.pauseOnContention` (default on) disables it.
- Engines rows whose image or artifact is missing offer **engined: Obtain** (`POST /engined/v1/engines/:id/obtain`), with progress and a refresh; Copy Fix stays.

## [0.1.5] - 2026-10-18

### Added

- `engined.defaultModels.rerank` picks the `engined_search` rerank route the same way `engined.defaultModels.embedding` picks embeddings; empty is still the first qualifying row.
- `engined_generateImage` reports sampler progress while the picture renders, on generations and edits.
- `engined_generateImage` shows an inline preview at `<outputPath>.preview.jpeg` or `<outputPath>.preview.png` while the picture renders, and removes it when the final image is written.
- `engined_speak` uploads a workspace-relative `voice` file to `/engined/v1/audio/voices` and sends the returned handle. A bare voice name or an existing `vc_` handle is sent unchanged.
- A chain in the model picker shows the hops it was written with, including `@/<chain-id>`. A row with no declared hops keeps its existing tooltip.

### Fixed

- The status-bar quick pick's log action is labeled "Show log".
- Tool paths reject NUL bytes and realpath escapes, and relative paths resolve against each workspace folder.
- Door names that contain a slash are dropped; door fetches never follow HTTP redirects; hung usage and Engines GETs time out; engine ids in resource URLs are encoded; Retry-After is parsed as HTTP-date.
- Chat and engine-events SSE readers flush a last data line with no trailing newline and leftover frames.
- `engined_search` keeps cosine order when rerank returns no hits, and fails closed on missing rerank results.
- Usage and status surfaces escape pipes, newlines, and HTML in door/route/table text.
- Copy Fix is offered on failed Engines rows; resources are skipped only when every backing row is remote.
- `engined: Use engined for All Chat Features` prefers egress-none tool-calling models.
- `engined: Open Config UI` opens only a single parseable http(s) URL.
- `engined_transcribe` refuses translate until a quality probe passes.

## [0.1.4] - 2026-10-18

### Fixed

- The Engines view refreshes whenever it is shown, and an empty view offers Refresh and Open Config UI links instead of a blank panel.

## [0.1.3] - 2026-10-17

### Fixed

- A door that is up but refusing its config (a failed reload, or a config that never loaded) no longer shows as a green "reachable" or as unreachable: the status bar and popup show a warning with the config error.
- The Engines view says why it is empty: the view message names a door it cannot reach or whose config did not load, instead of showing an empty tree.

## [0.1.2] - 2026-10-17

### Fixed

- `engined: Usage Report` opens as a read-only preview that refreshes on each run, instead of an unsaved untitled document whose tab kept coming back after it was closed.

## [0.1.1] - 2026-10-17

### Added

- `engined: Open Config UI` (also on the Engines view title) runs `engined --configsvc-url` and opens the config UI in the browser; when the CLI has no URL it shows its explanation with a button that copies `systemctl --user enable --now engined-configsvc.service`.

## [0.1.0] - 2026-09-27

### Added

- Chat responses report token usage back to Copilot (a `LanguageModelDataPart` with mimeType `usage`, carrying `prompt_tokens`/`completion_tokens`/`total_tokens` and `cached_tokens` when llama reported one), so Copilot's own Session Info context-window meter now reflects the actual prompt size for an engined model instead of reading 0.
- `engined: Usage Report`: a quick pick for 1/7/30 days, then a Markdown preview of totals (requests, tokens, cost where known, local/remote split), a per-day table, and a per-route table sorted by requests, merged across every configured door (with a Door column once there's more than one) and calling out a door whose engined predates `GET /engined/v1/usage` by name rather than failing.
- Long user messages (Copilot's instructions) are split into consecutive user turns at structural boundaries so a hybrid model can reuse more of a cached prompt; `engined.chat.splitChunkChars` / `engined.chat.splitAboveChars` tune or disable it.
- `engined: Use engined for All Chat Features` routes VS Code chat defaults (default, utility, plan and explore models) to an engined model and turns off Copilot inline suggestions, after listing every setting; `engined: Restore Previous Chat Settings` puts the saved values back.
- Initial release: an `engined` VS Code language model chat provider backed by engined's `/openai/v1/models` and `/openai/v1/chat/completions`, model-list polling, reasoning-effort settings, and four tools (`engined_generateImage`, `engined_readImage`, `engined_transcribe`, `engined_speak`).
- Inline completions (ghost text) via engined's `POST /openai/v1/completions`, debounced and abortable, with an `engined.completions.enabled` setting.
- Per-role default-model settings (`engined.defaultModels.{image,ocr,vision,completion,speech,transcription}`), an `engined: Choose Default Models` command, and a shared selection rule (configured id if it still qualifies, else the automatic pick, logging once when it falls through).
- Status bar shows the last chat call's answering route, egress, prompt/completion tokens and wall time, plus a loading state while a request is in flight or its row is warming up.
- Inline completions send neighbouring-file context (`extra`) from other open/recently active editors to a local completions route, gated by `engined.completions.neighbourContext`.
- `engined_generateImage` opens the generated image beside the chat; the model gets only the written path.
- `engined_search`: semantic workspace search over a chunked, embedded index kept in workspace storage, incrementally updated on save/create/delete and reranked when an installed route serves `/openai/v1/rerank`. New settings `engined.defaultModels.embedding`, `engined.search.allowRemote`, `engined.search.maxChunks`.
- `engined: Warm Model`, `engined: Hold Model` and `engined: Release Hold` commands, and a live subscription to `GET /engined/v1/engines/events` that debounces a model re-poll on every frame and reconnects with backoff on disconnect.
- An Engines view (its own activity-bar container) listing every engine with state, resource usage on expand, and per-item warm/hold/release/stop/logs/copy-fix actions.

- Token counts (`provideTokenCount` and the status bar's "processing ~Nk-token prompt" label) call engined's `POST /engined/v1/tokenize` for a route that advertises it, cached by (model, content), falling back to the chars/3 estimate when the route doesn't serve it or the call fails.
- `engined.doors` replaces `engined.url`: an array of `{ name, url }`, so this extension can poll and route to several engined doors at once. Model/engine ids stay plain with one door; with more than one, an id becomes `<door name>/<id>`, the model picker's detail names the door, `engined.defaultModels.*` accepts either the plain or the qualified form, the status popup shows one reachability line per door, and the Engines view groups by door.

### Fixed

- `engined_generateImage`, `engined_readImage`, `engined_transcribe`, `engined_speak`, and the inline-completions model picker now choose a route from every answerable row engined reports, not only the chat-completions subset -- a comfy, TTS or STT row never serves chat and was previously invisible to every tool.
- Inline completions now register for `file`, `untitled` and `vscode-notebook-cell` documents explicitly -- a `pattern`-only selector with no `scheme` is not guaranteed to score a notebook cell document, which never carries a `file` URI.
- Status popup's "Last chat" now shows the last request that actually carried tools, not Copilot's own tool-less title/summary requests, which now show separately as "Last background".
- Status popup's Defaults section now shows the resolved model name for every role (previously showed "automatic" whenever the row had no `display_name`), and marks whether it's the configured id, the automatic pick, or a configured id that fell through to automatic. It also updates immediately after `engined.defaultModels.*` changes.
- Engines view: a non-running engine no longer expands to a raw door error (`{"error": ...}`) as a child. An agentic-cli engine, an unavailable one, and one backing only remote-egress rows now show a one-line explanation instead ("agent CLI, no container", its fix, "remote API"); an installed-but-idle local container says "idle, starts on demand"; only a running local container engine expands, showing its resources as one formatted line (`RAM 334 MiB · GPU 28.0 GiB`, 1024-based) instead of raw byte counts.

### Performance

- The chat request's `tools` array is sorted by name, and each tool's JSON schema by key, before it's sent -- Copilot passing the same tools in a different order per chat was breaking the prompt-prefix cache partway through, since the tool list renders near the top of the system prompt.

### Changed

- README restructured: a short pitch/quick-start at the top, logical sections with short intros, and detailed reference material (tool parameters, reasoning-effort mapping, polling internals) moved to `docs/*.md`.
