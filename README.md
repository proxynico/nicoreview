<p align="center">
  <img src="assets/nicoreview-icon.png" width="96" height="96" alt="Nicoreview icon">
</p>

<h1 align="center">nicoreview</h1>

<p align="center"><b>Keep Codex code review rules in sync across your GitHub repositories.</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="#install"><img src="https://img.shields.io/badge/platform-macOS-lightgrey" alt="Platform tested: macOS"></a>
</p>

```text
$ bun run rules sync your-org/your-repo --dry-run
your-org/your-repo: dry-run
```

nicoreview pairs a [shared set of rules](rules/global.md) with a command that copies them into each target repository's `AGENTS.md`. Codex uses those instructions during [GitHub code review](https://learn.chatgpt.com/docs/third-party/github).

## Why this one

- **One place to edit.** Maintain the rules in one file and send the same rules to every repository you name.
- **Review each update.** Each repository gets its own pull request when the rules differ.
- **Focus on bugs.** The starter rules cover wrong results, data loss, access checks, and other behavior that affects users.

## Try asking

Comment on a GitHub pull request in a repository connected to Codex.

- `@codex review`
- `@codex review for missing access checks`

## Routines

| Routine | Command |
| --- | --- |
| Preview an update | `bun run rules sync your-org/your-repo --dry-run` |
| Open or update the pull request | `bun run rules sync your-org/your-repo` |

## Install

Install [Bun](https://bun.sh/), Git, and the [GitHub CLI](https://cli.github.com/). Sign in with `gh auth login` using an account that can push branches and open pull requests in the target repositories.

```sh
git clone https://github.com/proxynico/nicoreview.git
cd nicoreview
bun install --frozen-lockfile
```

To enable automatic reviews, connect each repository in [Codex review settings](https://chatgpt.com/settings/code-review) and turn on Automatic review.

## Tools

| Argument | What it does |
| --- | --- |
| `owner/repo ...` | Select one or more GitHub repositories. |
| `--dry-run` | Print `current` if the rules already match or `dry-run` if the default branch needs the update. |

## How it works

The command clones each target's default branch into a temporary directory. It adds or replaces the `## Code Review Rules` section in the root `AGENTS.md` and preserves the rest of the file. It reuses the branch for that day when you rerun it and removes the temporary checkout afterward.

## Configuration

Set `NICOREVIEW_REPOS` to a space-separated list of repositories to run sync without naming them each time. Explicit arguments take precedence. Keep private repository names out of the source.

## Development

```sh
bun run check
```

Edit [rules/global.md](rules/global.md) to change the shared rules.

## License

[MIT](LICENSE)
