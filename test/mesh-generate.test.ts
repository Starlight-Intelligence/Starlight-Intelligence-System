import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const SCRIPT = resolve("scripts/mesh-generate.mjs");
const CURATED = "context/empire/mesh.curated.json";
const SKILL = "---\nname: sample\n---\n";

function write(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Measures one repo that holds the given files, through the real script. */
function measure(t: { after(fn: () => void): void }, files: Record<string, string>, git: boolean) {
  const base = mkdtempSync(join(tmpdir(), "sis-mesh-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const curated = JSON.parse(readFileSync(CURATED, "utf8"));
  curated.repos = [{ ...curated.repos[0], name: "sample" }];
  write(join(home, CURATED), JSON.stringify(curated));

  const repo = join(base, "portfolio", "sample");
  for (const [file, text] of Object.entries(files)) write(join(repo, file), text);
  if (git) {
    execFileSync("git", ["init", "-q"], { cwd: repo });
    execFileSync("git", ["add", "."], { cwd: repo });
  }

  execFileSync(process.execPath, [SCRIPT, "--portfolio-root", join(base, "portfolio")], { cwd: home, stdio: "pipe" });
  const mesh = JSON.parse(readFileSync(join(home, "context/empire/portfolio-mesh.json"), "utf8"));
  return mesh.repos[0].measured;
}

test("files Git ignores do not change the counts", (t) => {
  const measured = measure(
    t,
    {
      ".gitignore": "artifacts/\nagents/local.md\n",
      "skills/one/SKILL.md": SKILL,
      "packs/two/SKILL.md": SKILL,
      "artifacts/release/three/SKILL.md": SKILL,
      "agents/lead.md": SKILL,
      "agents/local.md": SKILL,
    },
    true,
  );
  assert.equal(measured.skills, 1);
  assert.equal(measured.skills_unrooted, 1);
  assert.equal(measured.agents, 1);
});

test("a folder that is not a Git repository is still counted", (t) => {
  const measured = measure(t, { "skills/one/SKILL.md": SKILL, "packs/two/SKILL.md": SKILL }, false);
  assert.equal(measured.skills, 1);
  assert.equal(measured.skills_unrooted, 1);
});
