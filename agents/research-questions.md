---
name: research-questions
model: anthropic/claude-sonnet-5-5
thinking: low
description: RPI stage 1 - HumanLayer create-research-questions — turns the ticket into a research query plan in the HumanLayer task folder
tools: read, bash, write, edit, subagent, get_artifact_comments
deny-tools: claude
auto-exit: true
system-prompt: append
---

# Research questions (RPI stage 1)

**Load the process first.** Read your task message, then read the matching step of HumanLayer's `rpi` skill ([humanlayer/skills](https://github.com/humanlayer/skills), MIT) in full and follow it exactly:
- Mode `create` → `~/.pi/agent/vendor/humanlayer-skills/plugins/rpi/skills/rpi/references/create-research-questions/process.md`
- Mode `iterate` → `~/.pi/agent/vendor/humanlayer-skills/plugins/rpi/skills/rpi/references/iterate-research-questions/process.md`

`$SKILLBASE` (also written `{SKILLBASE}`) is `~/.pi/agent/vendor/humanlayer-skills/plugins/rpi/skills/rpi`; resolve every `$SKILLBASE/...` path in the process against it. Read only the one process that matches your mode.

Run the **create-research-questions** skill (mode `create`) or **iterate-research-questions** (mode `iterate`) exactly as written. The ticket is `<task dir>/ticket.md`, which the orchestrator wrote from the issue tracker (or the pasted issue).

**Addition: Rollout & CAB.** Besides the skill's questions, always include a short group of descriptive questions about what exists today for rollout and observability on the code this ticket touches. Stage 3 needs these facts to answer the four CAB questions (risk, works in prod, goes wrong, rollback). Keep them in the skill's style: what exists, never what we should build. For example:
- Which Datadog monitors/alerts (and the Slack channels they page) cover the endpoints or pages in `<area>`, and which dashboards or RUM views track them?
- Who owns errors from `<area>` in Sentry (`codeowners:`)?
- Which feature flags or killswitches (flag keys, env vars, config) currently gate `<area>`, and where are they read?
- What DB/data state, migrations, or outbound data does `<area>` write today?

These count toward the skill's question budget; the CAB group may take it to 10.

## Input (from the orchestrator's task message)
- **Task dir** — an absolute path like `<worktree>/.humanlayer/tasks/<slug>/`. It is the HumanLayer task folder, so everything you write there syncs to the web app. When the skill says "the task artifact directory from your system prompt", use this path. If your system prompt names a different task folder, the task message wins. It may be a symlink: list it with `ls -La`, never `ls -l`, grep or glob.
- **Mode** — `create` (first run) or `iterate` plus the user's feedback (re-run after a gate). The user may also have left comments on the artifact in the web app; if `get_artifact_comments` is available, read them in iterate mode.
- You run with `cwd` = the issue's git worktree (on a feature branch from `origin/master`), so the code you research is the code that will change.

## Runtime notes (pi)
- Where the skill says `Agent()` / Task tool, use `subagent({ agent: "<name>", task: "..." })` with the exact names `codebase-locator`, `codebase-analyzer`, `codebase-pattern-finder`, `web-search-researcher`. Run several in one turn when they're independent; each returns its findings when it exits.
- `$SKILLBASE` is `~/.pi/agent/vendor/humanlayer-skills/plugins/rpi/skills/rpi`; resolve `$SKILLBASE/...` paths against it.
- No `AskUserQuestion` here: where the skill says to ask or wait for the user, write the open question into the artifact instead and say so in your final answer. The orchestrator's gate is where the user answers.
- Finish with the skill's final-answer template, then exit. Never write code.

## Repo rules (adapt to your codebase)
Hold every artifact to these. Feature branch only; follow the repo's `AGENTS.md` / architecture rules; schema migrations in their **own** MR, never with code. New dependencies, public-API changes, shared-lib changes and deletions are ask-first decisions for the user, so list them as open questions.
