# AGENTS.md — Contributor Map

Onboarding for this extension. Operators: [HUMANS.md](HUMANS.md). What it does: [README.md](README.md).

## Source layout

Each module in `src/` says what it does in its own comments. `extension.ts` builds one `Session` (`session.ts`: output channel, status bar, poller, caches, timers) and passes it explicitly to the modules it wires, as `ToolHost` and `SearchHost` do for the tools and the search index; the tools reach activation state only through `ToolHost`. Only the registration, UI and settings modules import `vscode` (`session.ts` for types only); the rest stays free of it so `bun test` runs without an extension host. `doorClient.ts` is the only file that calls `fetch` against the door.

## Invariants

- No request to engined that would load a model just to answer a _listing_ question — `GET /openai/v1/models` is always safe to poll; nothing else is called from the poller.
- Token counts prefer `POST /engined/v1/tokenize` (vocab-only, no weights loaded) for a row that lists it in `serves`, and fall back to the chars/3 estimate on any failure or when the row doesn't serve it -- never the chat-template-expanding `GET /engined/v1/engines/:id/tokenize`.
- Never send `tools`/`tool_choice` to a model row whose `tools` is `false` — the door refuses it anyway (see [`Rethunk-Tech/engined`](https://github.com/Rethunk-Tech/engined)'s request-validation path), but this extension must not rely on that refusal.
- Every tool input/output path resolves inside an open workspace folder (`pathGuard.ts`) before it touches the filesystem.
- A tool, the completions picker, and `engined: Choose Default Models` all pick a route through `defaultModels.ts`'s `resolveDefaultModel` -- there is no second picking rule anywhere else.
- A tool picks its route from `ModelPoller.rows` (every answerable row), never from `.models` (the chat-only subset) -- a comfy, TTS, or STT row never serves chat.
- The "engined" output channel never logs request or response content — only poll failures, HTTP status + door error text, and state changes.
- `reasoning_effort` is sent only when a row's `capabilities.reasoning` is non-empty, snapped to a level that row actually lists.
- `engined_search` only embeds/reranks through a route whose `egress` is `none`, unless `engined.search.allowRemote` is set.
- What each `GET /engined/v1/engines` field adds to an Engines view row and tooltip is specified in the doc comments of `src/engineTree.ts` (`toEngineNodes`, `doorGroupNote`, `releaseHoldIds`); change them with the behaviour.
- `GET /openai/v1/models` rows may carry `probe`; `engined_transcribe` passes it to `refuseTranslate`, which allows `translate: true` only on `probe.quality === true`. An absent `probe` keeps refusing, and `row.translate` (the translations path exists) is never read as a probe.
- A door may live on any host: plain-`http` LAN doors are first-class and a door's advertised `egress: none` is trusted as is. Nothing restricts doors to loopback or the LAN or rewrites their egress.
- `engined.doors` is the only configured address list (an array of `{ name, url }`; there is no single-URL setting). A row's `id` is `qualifyId`'d against its door and is what VS Code/settings see; `routeId` is the door's own unqualified id and is the only thing ever sent in a request body. Every request goes to the door that owns the row/engine it names.
- `GET /engined/v1/engines/:id/resources` is fetched only for an engine the Engines view categorizes as a running, local, container-kind engine -- an `agentic-cli` engine, an unavailable one, and one backing only remote-egress rows never get a `resources` call, and their raw JSON never reaches the tree.

## Testing

`bun test`, no VS Code host, no mocks: see [CONTRIBUTING.md](CONTRIBUTING.md) § Testing.

## Gate

`.gate.toml` adds the audit (`vuln`), `knip` and the vsce package listing (`bunx @vscode/vsce ls --no-dependencies`), which catches a manifest or `.vscodeignore` that would fail packaging, so it runs after the build. GitHub CI, the release check, and pre-push run `gate` (including `workflows` / actionlint).
