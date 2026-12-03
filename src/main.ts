import { parseArgs } from "node:util";
import { syncRepo } from "./rules";

const USAGE = `bun run rules sync [owner/repo ...] [--dry-run]
    Open a pull request in each named repository whose AGENTS.md needs an update.
    With no arguments, use the repositories in NICOREVIEW_REPOS.
`;

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: { "dry-run": { type: "boolean", default: false } },
  });
  if (positionals[0] !== "rules" || positionals[1] !== "sync") {
    process.stdout.write(USAGE);
    return;
  }
  const named = positionals.slice(2);
  const repos = named.length > 0 ? named : process.env.NICOREVIEW_REPOS?.match(/\S+/g) ?? [];
  if (repos.length === 0) throw new Error("Name a repository as owner/repo or set NICOREVIEW_REPOS.");
  const invalid = repos.filter((repo) => !/^[\w-]+\/(?!\.{1,2}$)[\w.-]+$/.test(repo));
  if (invalid.length > 0) throw new Error(`Expected owner/repo: ${invalid.join(", ")}`);
  for (const repo of new Set(repos)) {
    const result = await syncRepo({ repo, dryRun: values["dry-run"] === true });
    process.stdout.write(`${result.repo}: ${result.outcome}${result.url === undefined ? "" : ` ${result.url}`}\n`);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
