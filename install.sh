#!/usr/bin/env bash
# Install the RPI workflow into ~/.pi/agent by symlinking agents + prompt.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PI="${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}"

mkdir -p "$PI/agents" "$PI/prompts" "$PI/extensions/subagent"

echo "Symlinking stage agents -> $PI/agents/"
for f in "$SRC"/agents/*.md; do
  ln -sf "$f" "$PI/agents/$(basename "$f")"
done

echo "Symlinking /rpi prompt -> $PI/prompts/"
ln -sf "$SRC/prompts/rpi.md" "$PI/prompts/rpi.md"

# Stages 1-4 follow HumanLayer's open-source rpi skill (github.com/humanlayer/skills, MIT), pinned to one commit.
HL_SKILLS_SHA="4d69d20f6e9b57b4fcf0d501ccfb1be961f0f329"
HL="$PI/vendor/humanlayer-skills"
if [ -n "${HL_SKILLS_DIR:-}" ]; then
  echo "Linking HumanLayer skills from $HL_SKILLS_DIR -> $HL"
  mkdir -p "$PI/vendor" && ln -sfn "$HL_SKILLS_DIR" "$HL"
elif [ "$(git -C "$HL" rev-parse HEAD 2>/dev/null)" != "$HL_SKILLS_SHA" ]; then
  echo "Fetching humanlayer/skills @ ${HL_SKILLS_SHA:0:7} -> $HL"
  rm -rf "$HL" && mkdir -p "$HL"
  git -C "$HL" init -q
  git -C "$HL" fetch -q --depth 1 https://github.com/humanlayer/skills.git "$HL_SKILLS_SHA"
  git -C "$HL" checkout -q FETCH_HEAD
fi

# Stage 7 (verify) runs the /verify-change skill. Expose it to pi if it's installed for Claude Code.
VC="${VERIFY_CHANGE_DIR:-$HOME/.claude/skills/verify-change}"
if [ -f "$VC/SKILL.md" ]; then
  mkdir -p "$PI/skills"
  echo "Symlinking verify-change skill -> $PI/skills/"
  ln -sfn "$VC" "$PI/skills/verify-change"
else
  echo "WARNING: verify-change skill not found at $VC; stage 7 (verify) needs it (see its setup.md)."
fi

CFG="$PI/extensions/subagent/config.json"
if [ -f "$CFG" ]; then
  echo "Keeping existing subagent config: $CFG (see config/subagent-config.example.json to merge model routing)"
else
  echo "Installing example subagent config -> $CFG"
  cp "$SRC/config/subagent-config.example.json" "$CFG"
fi

echo
echo "Done. Restart pi inside a Herdr pane, then run:  /rpi <ticket-key | issue text>"
echo "Requires the pi-herdr-subagents package: pi install npm:pi-herdr-subagents"
