# <Plan title>

**Date:** <YYYY-MM-DD>
**Branch:** <type/YYYYMMDD-topic-slug> (never main)
**Outline:** <path to the approved outline>

## Execution overview

<!-- 2-4 lines: how the work is split into waves and which phases run in parallel. -->
- Wave 1: <Phase 1, Phase 2 (parallel)>
- Wave 2: <Phase 3>

## Phases

<!--
Duplicate the block per phase. Small phases, one outcome each. Mark phases with disjoint files and
no ordering dependency as parallelizable. Chain agents only when the hand-off is immediate. Phase
agents run only narrow/targeted tests; the implementing orchestrator runs the full suite after each
phase. Acceptance criteria must be user-stated or strictly implied - never inferred.
-->

### Phase 1 - <title>

**Objective:** <one coherent outcome>
**Agents:** <ordered, e.g. code-copilot -> test-runner-copilot>
**Parallel with:** <Phase N | none - after Phase X>
**Files:**
- <path>

**Tests (narrow only):**
- <test> | none needed

**Design:** <!-- optional: snippet for a load-bearing change -->

**Acceptance criteria:**
- <verifiable outcome>

## Implementation notes

<!-- Filled in during execution: unstated assumptions or ambiguities an agent resolved conservatively. -->
- <note, or leave empty>

## Human Review

<!-- The only place a human is asked for input. Nothing above should need a mid-run decision. -->

### Open questions
- <question>

### Assumptions (unconfirmed)
<!-- Phrased as desired outcomes, not requirements. -->
- <assumption>

### Risks
- <risk>
