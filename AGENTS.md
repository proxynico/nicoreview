# nicoreview

The shared Codex review rules live in [rules/global.md](rules/global.md). Change them there and run the sync from merged `main` when a rollout is requested. The command opens or updates a pull request per target repository whose AGENTS.md needs the change.

## Validate

Run `bun install --frozen-lockfile` to install dependencies and `bun run check` before committing. Use `bun run rules sync OWNER/REPO --dry-run` to preview a rules update without opening a pull request.

## Publish

Use a `<type>/<slug>` branch and merge by pull request. Run `bun run check` before pushing and record the result in the pull request. Address Codex findings in the pull request or in a follow-up if they arrive after merge. A pending Codex review does not hold the merge. Delete the branch once merged.
