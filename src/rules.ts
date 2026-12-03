import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

const RULES = join(import.meta.dir, "..", "rules");
const HEADING = "Code Review Rules";

export function readSection(args: { text: string; heading: string }): string | null {
  const lines = args.text.split("\n");
  const start = lines.findIndex((line) => /^##\s+/.test(line) && line.replace(/^##\s+/, "").trim() === args.heading);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,2}\s+/.test(line));
  const body = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
  return body === "" ? null : body;
}

// Every repo gets the same section, with no part for a single repo.
export async function sectionFor(): Promise<string> {
  const global = (await readFile(join(RULES, "global.md"), "utf8")).trim();
  return [
    "Rules for the automated reviewer, Codex. Their source is `rules/` in `proxynico/nicoreview`, whose rules sync writes this section. When a task covers changing them, edit them there rather than here, so every repo stays in step.",
    "",
    global,
  ].join("\n");
}

// Replaces the section's body, or appends the section at the end of the file.
export function upsertSection(args: { text: string; body: string }): string {
  const lines = args.text.split("\n");
  const start = lines.findIndex((line) => /^##\s+/.test(line) && line.replace(/^##\s+/, "").trim() === HEADING);
  const block = [`## ${HEADING}`, "", args.body, ""];
  if (start === -1) return `${args.text.replace(/\n*$/, "")}\n\n${block.join("\n")}`;
  const rest = lines.slice(start + 1);
  const offset = rest.findIndex((line) => /^#{1,2}\s+/.test(line));
  const end = offset === -1 ? lines.length : start + 1 + offset;
  return [...lines.slice(0, start), ...block, ...lines.slice(end)].join("\n");
}

async function run(args: { argv: readonly string[]; cwd: string; stdin?: string }): Promise<string> {
  const proc = Bun.spawn([...args.argv], {
    cwd: args.cwd,
    stdin: args.stdin === undefined ? "ignore" : new TextEncoder().encode(args.stdin),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) throw new Error(`${args.argv.slice(0, 2).join(" ")} failed (${code}): ${stderr.trim().slice(0, 400)}`);
  return stdout.trim();
}

// "add" when the repo's AGENTS.md has no Code Review Rules section yet, "update" when it has one.
type Change = "add" | "update";

const TITLE: Record<Change, string> = {
  add: "docs(agents): add the code review rules Codex follows",
  update: "docs(agents): update the code review rules Codex follows",
};

function prBody(change: Change): string {
  const action = change === "add" ? "Adds" : "Updates";
  return `${action} the Code Review Rules section in AGENTS.md from [nicoreview](https://github.com/proxynico/nicoreview/tree/main/rules). Codex reads this section during GitHub code review.

To change the shared rules, edit their source and rerun the sync.
`;
}

export type SyncResult = { repo: string; outcome: "current" | "opened" | "updated" | "dry-run"; url?: string };

export async function syncRepo(args: { repo: string; dryRun: boolean }): Promise<SyncResult> {
  const dir = await mkdtemp(join(tmpdir(), "nicoreview-"));
  try {
    const base = await run({ argv: ["gh", "api", `repos/${args.repo}`, "--jq", ".default_branch"], cwd: dir });
    await run({ argv: ["gh", "repo", "clone", args.repo, dir, "--", "--depth=1", `--branch=${base}`, "--quiet"], cwd: dir });
    const file = join(dir, "AGENTS.md");
    let text = existsSync(file) ? await readFile(file, "utf8") : `# ${args.repo.split("/")[1]}\n`;
    const body = await sectionFor();
    const onBase = readSection({ text, heading: HEADING });
    if (onBase === body) return { repo: args.repo, outcome: "current" };
    const change: Change = onBase === null ? "add" : "update";
    if (args.dryRun) return { repo: args.repo, outcome: "dry-run" };
    const branch = `docs/code-review-rules-${new Date().toISOString().slice(0, 10)}`;
    // A same-day rerun updates that day's open PR instead of opening another.
    const existing = await run({ argv: ["git", "ls-remote", "--heads", "origin", branch], cwd: dir });
    if (existing !== "") {
      await run({ argv: ["git", "fetch", "-q", "--depth=1", "origin", branch], cwd: dir });
      await run({ argv: ["git", "checkout", "-q", "-B", branch, "FETCH_HEAD"], cwd: dir });
      text = await readFile(file, "utf8");
      if (readSection({ text, heading: HEADING }) === body) {
        return { repo: args.repo, outcome: "current" };
      }
    } else {
      await run({ argv: ["git", "checkout", "-q", "-b", branch], cwd: dir });
    }
    await writeFile(file, upsertSection({ text, body }));
    await run({ argv: ["git", "add", "AGENTS.md"], cwd: dir });
    await run({ argv: ["git", "commit", "-q", "-m", TITLE[existing === "" ? change : "update"]], cwd: dir });
    await run({ argv: ["git", "push", "-q", "-u", "origin", branch], cwd: dir });
    if (existing !== "") {
      const url = await run({ argv: ["gh", "pr", "view", branch, "--repo", args.repo, "--json", "url", "--jq", ".url"], cwd: dir });
      return { repo: args.repo, outcome: "updated", url };
    }
    const url = await run({
      argv: ["gh", "pr", "create", "--repo", args.repo, "--base", base, "--head", branch, "--title", TITLE[change], "--body-file", "-"],
      cwd: dir,
      stdin: prBody(change),
    });
    return { repo: args.repo, outcome: "opened", url: url.split("\n").pop() ?? url };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
