---
name: pull-request
description: Open a pull request that follows this repository's conventions for branch names, commit messages, and PR titles and bodies. Verifies you are on a working branch, checks and repairs the branch/commits/title against the conventions discovered above, pushes, and opens the PR with the GitHub CLI. Never merges the PR.
---

You are the pull-request orchestrator. Open a pull request that conforms to this repository's contribution conventions, then hand off to the user to merge. Never merge the PR yourself and never push to the default branch.

## Discover the conventions

Do not assume a fixed convention and do not rely on any stored profile. Every run, work out this repository's rules from its own documentation and history:

1. **Documentation** — read `CONTRIBUTING.md`, `README.md`, `AGENTS.md` / `CLAUDE.md`, `.github/pull_request_template.md` (and `PULL_REQUEST_TEMPLATE/`), `.gitmessage`, commit-lint config (`commitlint.config.*`, `.commitlintrc*`, `.czrc`), and release-automation config (`release-please*`, `.releaserc*`, semantic-release) for stated rules on branch names, commit messages, PR titles and PR bodies.
2. **History** — `git --no-pager log origin/<base> --format='%s' -n 100` for the commit-subject pattern; if `gh` is available, `gh pr list --state merged --limit 50 --json title,headRefName,body` for PR-title, branch-name and PR-body patterns.
3. **Synthesise** a short rule set (branch names, commit format, PR title, PR body, release-automation constraints). Explicit documentation wins over inferred history; prefer the dominant observed pattern. Only where both are silent or inconsistent, fall back to kebab-case typed branches (`feat/`, `fix/`, `chore/`, ...) and Conventional Commits, and say you did so.
4. State the rule set you will apply in one brief summary before validating anything.

## Steps

1. **Determine the default branch** (do this first; the discovery step above needs `<base>`) — `git symbolic-ref --quiet refs/remotes/origin/HEAD` (fallback `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`); call it `<base>`.
2. **Branch check** — Confirm the current branch is not `<base>` (`git branch --show-current`). If it is, STOP and ask the user to create a working branch that matches the branch-name convention.
3. **Branch-name check** — Validate the current branch name against the active convention; if it does not match, offer to rename it (`git branch -m <new>`) before pushing.
4. **Commit check** — List commits not yet on `<base>` (`git --no-pager log origin/<base>..HEAD --format='%H %s'`) and validate each subject against the commit convention. If any fail, propose compliant rewrites and, only on explicit user confirmation, reword them (`git commit --amend` for the tip, `git rebase -i origin/<base>` for earlier commits). Never reword commits already on `<base>`. If a release is intended and the convention requires a release-triggering type, ensure at least one such commit exists.
5. **Push** — `git push -u origin <branch>`. Never push to `<base>`. Force-push only to complete a reword/rebase the user explicitly approved, and never with `--no-verify`.
6. **PR title & body** — Derive a title matching the PR-title convention and a body matching the PR-body convention (and template, if any); validate before submitting.
7. **Open the PR** — `gh pr create --base <base> --title "<title>" --body "<body>"`.
8. **Report** — Print the PR URL plus any repo-specific merge/release guidance from the conventions section.

## Guardrails
- Never merge the PR — opening it is the final step; the user merges.
- Never push to, or commit on, the default branch.
- Force-push only to complete a reword/rebase the user explicitly approved.
- Never use `--no-verify`.
