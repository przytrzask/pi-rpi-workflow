// Checks the pipeline's wiring: every stage the /rpi prompt spawns exists, every agent is
// well-formed and routed to a model, and install.sh links everything into a pi config dir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, lstatSync, readlinkSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const agentFiles = readdirSync(join(root, "agents")).filter((f) => f.endsWith(".md"));
const agents = new Map(agentFiles.map((f) => [f.replace(/\.md$/, ""), readFileSync(join(root, "agents", f), "utf8")]));

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, "missing frontmatter");
  return Object.fromEntries(
    m[1].split("\n").filter((l) => /^[\w-]+:/.test(l)).map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i), l.slice(i + 1).trim()];
    }),
  );
}

test("every agent has name, description, model and tools, and its name matches the file", () => {
  for (const [file, text] of agents) {
    const fm = frontmatter(text);
    assert.equal(fm.name, file, `${file}: name`);
    for (const key of ["description", "model", "tools"]) assert.ok(fm[key], `${file}: ${key} is empty`);
    assert.match(fm.model, /^[\w-]+\/[\w.-]+$/, `${file}: model must be provider/model-id`);
  }
});

test("every stage the /rpi prompt spawns is a shipped agent", () => {
  const prompt = readFileSync(join(root, "prompts", "rpi.md"), "utf8");
  const spawned = [...prompt.matchAll(/agent:\s*"([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(spawned.length >= 8, `expected 8 stages, found ${spawned.length}`);
  for (const name of spawned) assert.ok(agents.has(name), `/rpi spawns "${name}" but agents/${name}.md is missing`);
});

test("the example subagent config is valid JSON and routes every shipped agent to a model", () => {
  const cfg = JSON.parse(readFileSync(join(root, "config", "subagent-config.example.json"), "utf8"));
  for (const name of agents.keys()) assert.ok(cfg.models.agents[name], `no model route for ${name}`);
});

test("install.sh links every agent and the /rpi prompt into the pi config dir", () => {
  const home = mkdtempSync(join(tmpdir(), "rpi-install-"));
  const pi = join(home, ".pi", "agent");
  const hl = mkdtempSync(join(tmpdir(), "hl-skills-"));
  execFileSync("bash", [join(root, "install.sh")], { env: { ...process.env, HOME: home, PI_CODING_AGENT_DIR: pi, HL_SKILLS_DIR: hl }, stdio: "pipe" });
  for (const f of agentFiles) {
    const link = join(pi, "agents", f);
    assert.ok(lstatSync(link).isSymbolicLink(), `${f} not linked`);
    assert.equal(readlinkSync(link), join(root, "agents", f));
  }
  assert.ok(lstatSync(join(pi, "prompts", "rpi.md")).isSymbolicLink(), "rpi prompt not linked");
});

test("every HumanLayer process a stage loads exists at the pinned humanlayer/skills commit", () => {
  const home = mkdtempSync(join(tmpdir(), "rpi-hl-"));
  const pi = join(home, ".pi", "agent");
  const env = { ...process.env, HOME: home, PI_CODING_AGENT_DIR: pi };
  delete env.HL_SKILLS_DIR;
  execFileSync("bash", [join(root, "install.sh")], { env, stdio: "pipe" });
  const refs = new Set();
  for (const text of agents.values())
    for (const m of text.matchAll(/~\/\.pi\/agent\/(vendor\/humanlayer-skills\/[\w./-]+\.md)/g)) refs.add(m[1]);
  assert.ok(refs.size >= 8, `expected 8 process files, found ${refs.size}`);
  for (const ref of refs) assert.ok(existsSync(join(pi, ref)), `${ref} is missing at the pinned commit`);
});
