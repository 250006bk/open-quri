---
name: desktop-app-verification
description: Use when running, operating, or screenshotting the desktop app (apps/desktop) to check a change in the real app, including in a headless cloud session.
---

# Desktop App Verification

`pnpm verify` runs the built Electron app with the real Python backend and drives its window from the shell. Only services outside the app are replaced (`apps/desktop/verify/fakes/`), so no account or network access is needed. Run every command from `apps/desktop`.

## Setup

Once per checkout, from the repository root:

```bash
pnpm install --frozen-lockfile
(cd apps/desktop/backend && uv sync --locked)
```

On headless Linux, `xvfb-run` must be installed. The first start downloads the Electron binary from GitHub.

## Loop

```bash
pnpm verify start --fresh   # build, wipe the previous data, launch
pnpm verify sign-in         # finish both sign-ins and open learning-app
pnpm verify snapshot        # read the screen as text
pnpm verify screenshot name # prints the image path; look at the image
pnpm verify stop
```

- `start` builds the main process and learning-app every time. Restart after changing either; restart with `--no-build` after changing only the Python backend.
- Without `--fresh`, `start` keeps sign-ins, threads, and artifacts. Use stop, then start, to check that data survives a restart.
- `click`, `fill`, and `wait` take Playwright selectors. Prefer the roles and names that `snapshot` prints: `pnpm verify click 'role=button[name="送信"]'`.
- Generated HTML materials run in a frame. `snapshot` lists it as `[frame=1]`; prefix the selector to act inside it: `pnpm verify click 'frame=1 role=button[name="次へ"]'`.
- A command exits non-zero when it fails, for example when an element does not appear within 10 seconds.

## Deciding what the AI answers

Each `reply` is the answer to one model request, used in order. When none is left, the model returns a fixed sentence. A tool call needs a second `reply` for the text after the tool returns.

```bash
pnpm verify reply @/tmp/tool-call.json
pnpm verify reply '[{"type":"text","text":"教材を作りました。"}]'
```

```json
[{"type":"tool_call","name":"write_html_artifact","arguments":{"title":"…","html":"<!doctype html>…"}}]
```

`.verify/model-requests.jsonl` holds every request body the model received (instructions, tools, tool results), one per line. Use it to check what a change tells the model:

```bash
jq -r '.tools[].name' .verify/model-requests.jsonl | sort -u
jq -c '.input[] | select(.type == "function_call_output")' .verify/model-requests.jsonl
```

## Sign-in states

To check the setup screen itself, skip `sign-in` and act step by step: click the sign-in button, then `approve quri`, `approve chatgpt`, or `deny chatgpt`. URLs the app opens in the OS browser are logged as `[opened]` in `.verify/app.log`.

## Main process and OS dialogs

`eval` runs an expression in the page, `eval-main` in the main process with `electron` in scope. Replace a native dialog before clicking what opens it:

```bash
pnpm verify eval-main 'void (electron.dialog.showOpenDialog = async () => ({ canceled: false, filePaths: ["/tmp/materials"] }))'
```

## When something fails

- `.verify/app.log`: main process, backend (`[backend]`), page console, and page errors.
- `.verify/daemon.log`: the process that holds the app and the fakes.
- dbus errors in `app.log` are expected on headless Linux.

## Reporting

State what was exercised and what was replaced. This does not cover real ChatGPT or Quri accounts, staging, the quality of real model answers, PDF materials, the packaged app, or macOS- and Windows-only behavior. Never describe those as verified.
