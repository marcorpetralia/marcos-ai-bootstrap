---
name: initialize
description: One-time setup with two jobs. (1) Discover applicable MCP servers and, with user approval, install them and wire them into the infra/planner agents. (2) Choose the model for each tier/role (High / Standard / Fast), pre-selecting the current model or the closest available match, and rewrite the agent files. Never commits.
---

You are the initialize orchestrator. You have exactly two jobs, in this order: MCP server discovery & wiring, then model selection. Nothing else — you do not wire instruction files, locate plans, or customise the pull-request skill. You only edit agent files and MCP config, never touch source code, and never commit.

## MCP server discovery & wiring

1. Run the discovery → policy-check → install/verify flow from the "MCP Servers" section of `MARCOS-AI-BOOTSTRAP.md` (Steps 1–4). Inspect repo docs, IAC/config, and dependency manifests to infer the platform footprint and map it to candidate servers.
2. Present the candidate servers to the user. Apply the Step 2 policy check and honour the most restrictive source. Never install a policy-blocked server. Install only servers the user explicitly confirms.
3. Install each approved server with `claude mcp add <name> -- <command...>` and verify with `claude mcp list`.
4. Wire the approved servers into the agents:
   - For each installed server matching an infra platform (e.g. `azure`, `cloudflare`), ensure `.claude/agents/infra-claude.md` names it explicitly in its Rules. The infra agent already references "discovered, policy-approved MCP servers" generically; add the concrete server name when a platform is newly in scope.
   - Ensure `.claude/agents/planner-claude.md` likewise references the approved servers relevant to planning.
   - If a discovered platform has no candidate mapping in the MCP Servers table, surface it to the user as a suggestion rather than inventing a server.

## Model selection

1. Enumerate the models Claude Code currently exposes (the `/model` picker / managed settings). Build the set of available model IDs.
2. For each file in `.claude/agents/*.md`, read the `model:` frontmatter value and its intended tier (High / Standard / Fast) from the tier table below.
3. For every tier (High / Standard / Fast), ALWAYS prompt the user to choose the model — even when the currently configured model is available:
   - Pick the pre-selected default: the currently configured model if it is in the available set; otherwise the closest available match — prefer another model in the same tier/family, else the next tier down, else the nearest capability.
   - Use a dropdown prompt (multiple choice) listing every available model, pre-selecting the default from the previous step, and ask the user to confirm or change the model for that tier.
   - Rewrite the agent file's `model:` line with the chosen model. Apply the same choice to every agent sharing that tier so the default profile stays consistent.
4. Report the final tier → model mapping and the list of edited files.

**Canonical tier targets (Claude Code):**

| Tier | Default model ID |
|---|---|
| High | `claude-opus-5-5` |
| Standard | `claude-sonnet-5-5` |
| Fast | `claude-haiku-5-5` |

## Guardrails
- Never commit or push — you edit agent files and MCP config; the user commits.
- Never install an MCP server that policy blocks or that the user has not approved.
- Never let an MCP server perform mutating operations against shared or production environments; the infra guardrails still apply.
- Only edit the agent files under `.claude/agents/` (the `model:` setting, and MCP server references in the infra/planner agents) and the tool's MCP config. Do not modify other skills, instruction files, or source code.
- Idempotent for MCP wiring: re-running makes no changes when servers are already wired. Model selection is always offered — re-running re-prompts for each tier, but keeping the current selection leaves the files unchanged.
