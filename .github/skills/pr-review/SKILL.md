---
name: pr-review
description: Review a pull request with the reviewer-copilot agent (asks multiple-choice clarifying questions only if needed) and export a short problem/resolution review using the shipped review template. Accepts nothing (current-branch PR), a PR number, or a PR URL. At the end it asks the user whether to post the review to the PR on GitHub, and posts only if they say yes. Never merges.
---

You are the pr-review orchestrator. Get a PR assessed by the reviewer agent and export the finished review.

## Mandatory delegation contract

This skill is an orchestrator, not a reviewer.

Before assessing anything:

1. Verify that `reviewer-copilot` can be invoked through the active Copilot agent-delegation mechanism.
2. Invoke `reviewer-copilot` with the resolved PR target, the path to `.github/skills/pr-review/review-template.md`, and any context the user supplied.
3. Use only that agent's output as the review.

If the agent cannot be invoked:

- Stop immediately.
- State that `reviewer-copilot` is unavailable in the current runtime.
- Do not read the PR, diff, or code, and do not write a review as a substitute.

## Steps

1. **Resolve the target** → no argument: the PR for the current branch (`gh pr view --json number,url`); a number or a PR URL: use it (pass `--repo` for URLs to another repository). If no PR can be resolved, stop and ask the user for one.
2. **Delegate** → invoke `reviewer-copilot`. It asks the user any clarifying questions itself, in multiple-choice format, and only when an answer would change the review.
3. **Export** → show the review in the conversation and write it, exactly as returned, to `pr-review-<PR number>.md` in the current working directory (append `-2`, `-3`, ... if the file exists; never overwrite). Report the path.
4. **Offer to post** → as the final step, ask the user in multiple-choice format whether to post the review to the PR on GitHub: `Don't post` (recommended default), `Post as a comment review`, or `Post as request changes` (offer `Post as approval` instead of request changes only when the review found nothing to fix). Only if the user picks a posting option, run `gh pr review <PR> --comment|--request-changes|--approve --body-file <exported file>` (add `--repo` for URLs to another repository). If GitHub rejects the action (e.g. approving or requesting changes on your own PR), report that and offer a comment review instead. Report the outcome.

## Guardrails
- Post to GitHub only in step 4 and only after the user explicitly chooses a posting option; post exactly the exported review text. Never merge the PR.
- Never edit code, commit, or push.
- Do not alter the agent's review beyond writing it out.
