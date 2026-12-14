# Changelog

All notable changes to The Agentic Startup are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are added only when a release is cut. Work in progress is not tracked here — see the git history between the latest tag and `HEAD` for unreleased changes.

This file retains detailed entries for the last 10 minor releases plus their patch revisions. Older release notes are linked to their [GitHub release page](https://github.com/rsmdt/the-startup/releases).

## [5.0.0] - 2026-12-14

### Highlights

- **Simpler code reviews**: `/start:review` always checks for code that could be smaller, including code you could delete without changing behavior.
- **Status line as a plugin**: the new `statusline` plugin draws the status line itself, still configured in `statusline.toml`.

### Added
- **`statusline` plugin** (1.0.0): a Claude Code mod that draws the status line from `~/.config/the-agentic-startup/statusline.toml`, with built-in defaults when the file is missing. No `statusLine` command is needed in `settings.json`. `<lines>` counts the lines the session's edits added and removed. `/start-statusline on|off` turns it on or off, and the choice is kept across sessions.
- **Simplification review dimension**: `/start:review` always runs it. It flags net-less code (code whose deletion changes no behavior), speculative generality, pass-through layers, duplication and needlessly complex control flow.
- **`the-architect/review-simplification` agent** in `team`: a review-only specialist for the simplification dimension.

### Changed
- `/start:review` confirms its plan with a dialog (Confirm, Adjust or Cancel) instead of a question in the chat. Quality now covers naming, patterns and conventions only.
- `review-robustness` covers runtime risk only: concurrency, resource lifetimes and failure paths. Its checklists are part of the agent file.
- `install.sh` installs the `statusline` plugin, and removes the old status line script and the `statusLine` entry that pointed to it.

### Removed
- **BREAKING**: the dashboard mod and `/start-dashboard`. The spec event log (`events.jsonl`) is still written.
- `scripts/statusline.sh`, replaced by the `statusline` plugin.

## [4.0.0] - 2026-10-26

### Highlights

- **One spec file**: requirements, solution and plan live together in `spec.md`.
- **Fewer interruptions**: questions come in batches, and only about behavior your users will notice.
- **Specs stay within your brief**: no quality targets, data rules or design choices you didn't ask for.
- **Faster builds**: each increment is built and checked as a whole, and only failed checks are re-run.
- **Lighter test setup**: end-to-end tests are added only if you want them.

### Added
- **Spec event log**: `spec.js` and `task.js` append every gate, requirement, decision, question, assumption, task change, run and result to the spec's `events.jsonl`. `spec.js <id> --event` records an event; `spec.js <id> --snapshot` starts a log for an existing spec.
- **Dashboard mod**: a Claude Code mod that shows the spec's gates, requirements, phases, slices and scenarios in a side pane while a spec skill runs, replayed from its event log. `/start-dashboard [spec-id]` opens or closes it.
- **End-to-end tests on request**: when a project has no end-to-end setup, the plan asks once whether to add one. The suite runs once after every slice is built, not in each TDD step.

### Changed
- **BREAKING**: one `spec.md` per spec, with Requirements, Solution, Plan and Ledger parts, replaces `requirements.md`, `solution.md` and `plan.md`. `/start:implement` still reads the `plan.md` of an older spec.
- **BREAKING**: `/start:implement` builds and evaluates per phase. Code agents build all of a phase's slices, a service agent restarts the app, and one eval agent scores the phase with a holdout test script kept outside the project. Retries re-run only failing scenarios; passed and building slices are skipped.
- Plans have fewer, larger phases, each ending in something a user can see working; a small spec is one phase. Every slice carries its features through each interface the spec defines, and the plan shows which slices run in parallel and which wait on another.
- `/start:specify` asks fewer questions: up to four per call, and only for product rules users could tell apart. Other defaults are confirmed with each part's approval, and a plan of one or two phases gets a single approval.
- `/start:specify` leaves UX, quality and data choices to the brief: the UX, Security and Performance research lenses and design guidance are gone, and quality gates and data obligations are recorded only for concerns the brief or user raises.
- Code agents and the stages that judge them run on the session model.
- `/start:implement` lists the recorded gaps of built slices without offering a re-run, and names the next commands instead of asking about git or archiving.
- The `test` skill no longer names specific browser runners.

### Removed
- The separate requirements, solution and plan templates, the spec report template, the example PRD and architecture examples, and the solution's User interface section.

## [3.11.0] - 2026-10-11

### Added
- **Dynamic Workflow mode** in `validate`, `document`, `refactor`, `specify`, `test` and `debug`: a third choice beside Standard and Agent Team. Claude authors and runs one dynamic workflow for the fan-out, choosing smaller models for mechanical stages and the strongest for analysis, writing and judging. `refactor` uses it for analysis only, `test` for running and categorizing (fixes stay in the session), and `debug` returns a ranked hypothesis ledger for approval before any fix.

## [3.10.0] - 2026-10-10

Covers everything since 3.8.0; 3.9.0 was not released separately.

### Added
- **`reflect` skill**: mines the project's Claude Code session logs over a date range through six lenses (friction, conversation, model routing, capability gaps, guardrails, instruction hygiene) and reports advisory improve/create proposals for skills, subagents, output styles, CLAUDE.md/AGENTS.md and guardrails. Replaces `daydream`.
- **`improve` skill**: finds deepening opportunities — shallow modules, leaky seams — and designs the interface before handing off to `refactor`.
- **`archive` skill**: consolidates a completed spec into one record under `.start/archive/` and removes its working directory.
- **Task tracker**: `specify-plan` authors a phase root, dependency-ordered slice tasks (code briefs) and holdout scenario child tasks; `/start:implement` runs them.
- **Output styles** rewritten as company-stage registers: The Garage, The Startup, The ScaleUp.
- **Skill evals**: `make eval SKILL=<name>` and `make eval-all` run each skill's eval set with the skill only (`BASELINE=1` adds the without-skill comparison), with input fixtures for evals that name a spec or file.

### Changed
- **BREAKING**: one implementation path. `/start:specify` produces requirements (WHY), solution (WHAT) and a plan of slice tasks; `/start:implement` drives each slice through a barriered code→eval loop until its scenarios pass the threshold. There are no tiers or strategies to choose.
- **BREAKING**: specs are plain Markdown — `requirements.md`, `solution.md`, `plan.md`; `.mdx` specs are no longer read. Templates are simpler: one PRD validation checklist, a single Who table, NFR-N quality gates owned by the PRD, and conditional SDD sections loaded only when needed.
- `analyze`, `implement`, `review`, `reflect` and the `specify-solution` review panel are skills that have Claude author and run a dynamic workflow; their stages, return schemas and agent prompts live in each skill's `reference/`. Claude chooses smaller models for mechanical stages without hardcoded model names.
- Shared CLIs live in `plugins/start/scripts/` (`task.js`, `spec.js`) and are called as `node ${CLAUDE_PLUGIN_ROOT}/scripts/<name>.js`. `spec.py` is ported to Node.
- `specify-meta` is internal (`user-invocable: false`).

### Removed
- **BREAKING**: shipped workflow scripts (`plugins/start/workflows/`) and their `/start:run-*` commands.
- **BREAKING**: `daydream` (use `reflect`), `writing-skills`, and the tier skills `implement-direct`, `implement-standard`, `implement-factory`, `specify-standard`, `specify-factory`.
- The `CLAUDE.md` shim; `AGENTS.md` is the project instruction file.

### Fixed
- The solution review grades fail-closed: a lens that did not run fails, and unverified findings are reported rather than dropped.
- `/start:analyze` registers again (its workflow had a non-literal `meta`).
- Scaffolding a template with `spec --add` no longer fails on `.mdx`/`.md` mismatches.

## [3.7.0] - 2026-05-07

### Added
- **Tiered decomposition workflow**: `/start:specify` now classifies complexity at step 6 and recommends one of three tiers — Direct (fixes, refactors, single-AC features), Standard (single feature with linear phase plan), or Factory (multi-feature parallel work with holdout scenarios) — replacing the previous factory-only path.
- **New implementation sub-skills**: `implement-direct` ships changes from requirements + solution without intermediate artifacts; `implement-standard` walks linear phase plans with TDD tasks and human-in-the-loop review; `implement-factory` retains the existing factory-loop orchestrator. `/start:implement` auto-detects which tier was used and dispatches accordingly.
- **New decomposition sub-skill**: `specify-standard` produces `plan/README.md` plus `phase-N.md` files for medium-complexity single-feature work.
- **Audit mode and signal-bearing tests**: The test skill extends MECE to MECES — every test must produce signal a caller's test wouldn't already catch. Adds a `NOISE_TEST` failure category (tautologies, framework re-verification, identity mocks, call-sequence-only assertions), an `audit` target for design-quality assessment without execution, and a `test-design-rules` reference covering mocks-vs-fakes and outcomes-vs-call-sequences.
- **Reproduction gate and hypothesis hygiene in debug skill**: New Phase 0 reproduction requirement, evidence-graded hypothesis vocabulary (`[hypothesis]` / `[supported]` / `[ruled out]` / `[demonstrated]`), and an investigation ladder for escalating beyond code reading. Agent Team mode is now required (not advisory) when hypotheses multiply or evidence contradicts.

### Changed
- **BREAKING**: `/start:implement` is now a thin dispatcher rather than the factory-loop orchestrator. The previous implementation logic moved to `implement-factory`. Users continue to invoke `/start:implement` unchanged, but the active sub-skill is selected automatically based on which decomposition artifacts exist (`plan/`, `manifest.md`, or neither).
- **BREAKING**: Tier-dispatch sub-skills (`specify-standard`, `specify-factory`, `implement-direct`, `implement-standard`, `implement-factory`) are no longer user-invocable. They function purely as internal targets from `/start:specify` and `/start:implement`.
- `specify-meta` lifecycle now records the chosen decomposition tier (Direct, Standard, Factory, None) in place of the Factory-only phase. Spec scaffolding detects `plan/` directories alongside `manifest.md`/`units/` and creates the correct artifact tree for the selected tier.
- Skill descriptions across the spec/implement family rewritten to surface tier and mode routing for matcher accuracy, with PRD/SDD focus and MECE content extracted to `reference/focus-and-mece.md` for progressive disclosure.
- `plugins/start/README.md` rewritten to document the Direct/Standard/Factory tier table and step-6 selection, replacing prior factory-only guidance.

### Fixed
- Factory-generated test files no longer embed orchestration unit IDs (e.g. `test_al1_audit.py`, `test_rr1_eval.py`) in their paths or names. `specify-factory`, `implement-factory` code agents, and eval agents now receive explicit path-naming guidance with examples, and `specify-factory` validation includes a grep check to catch leaks before they ship.

## [3.6.1] - 2026-04-22

### Changed
- Rewrote core principles against 2026 Claude Code primary sources, consolidating PHILOSOPHY.md into PRINCIPLES.md and removing pre-2026 framework-era guidance that no longer held up to citation checking.
- Added a skill-vs-subagent decision framework to the principles doc to help users choose the right primitive when extending their workflows.
- Restructured CHANGELOG.md with a retained history window and links out to older releases for easier navigation.

## [3.6.0] - 2026-04-17

### Changed

- `analyze` skill now carries a trigger-rich description, per-perspective agent mapping, and auto-persists findings under `docs/` without a confirmation round-trip. Constraints are softened with inline reasoning so edge cases can be judged rather than blindly followed.
- Removes outdated "via Task tool" phrasing from `analyze`, `refactor`, `validate`, `constitution`, `document`, and `writing-skills` — subagent delegation now uses the project's current convention throughout.

## [3.5.0] - 2026-04-02

### Added

- **Dark Factory workflow** — `specify-factory` skill decomposes a specification into units, scenarios, and a manifest that the factory loop consumes. Replaces the sequential PRD → SDD → PLAN pipeline.
- **TDD enforcement across the factory loop.** Code agents follow mandatory red-green-refactor per requirement; `specify-factory` emits executable E2E test stubs alongside scenarios; evaluation agents prefer those stubs over ad-hoc test writing.
- **Eval coverage** for `specify`, `specify-requirements`, `specify-solution`, `specify-factory` (4 scenarios), and `implement` (6 scenarios: happy path, retry, max-iterations escalation, parallel execution, resume-from-partial, E2E stubs integration).

### Changed

- **BREAKING**: `implement` is now a factory loop orchestrator with information-barrier subagents — code agents never see scenarios; evaluation agents never see source code. The retry loop is governed by filtered one-line failure summaries until the satisfaction threshold is met. Consumers of the old phase-by-phase `implement` flow must migrate to the new manifest-driven loop.

### Removed

- **BREAKING**: `specify-plan` skill removed. Its role is replaced by `specify-factory`, which produces a factory decomposition manifest instead of a phased implementation plan. Specs created with the old pipeline remain readable but must be re-decomposed to run through the new `implement`.

## [3.4.0] - 2026-02-28

### Changed

- `analyze` and `specify-solution` now require **mechanism-level depth** and lead with the clean solution. Findings must answer What / How / Why with file:line evidence; recommendations present the architecturally clean approach first, with hybrids and trade-downs gated behind an explicit user request.
- `test`, `specify-requirements`, and `specify-solution` enforce **MECE coverage** (mutually exclusive, collectively exhaustive) so sections cannot overlap or leave gaps.
- Completes the SudoLang → Markdown migration across remaining skills, agents, and output styles; `writing-skills` conventions updated to match.

## [3.3.0] - 2026-02-22

### Added

- **`brainstorm` skill** — probes ideas through structured dialogue before implementation. Explores approaches with trade-offs, builds designs iteratively, and gates on user approval before any code is written.
- **`agentic-patterns` and `frontend-patterns` skills** — domain-specific reference materials with llms.txt pointers.
- **Per-phase plan files under `.start/specs/`**. Monolithic `implementation-plan.md` is replaced with a `plan/` directory containing a `README.md` manifest and individual `phase-N.md` files. `implement` loops through phases with resumability, updating frontmatter status and manifest checkboxes on completion. Dual-path resolution preserves backward-compatible access to `docs/specs/`.

### Changed

- **BREAKING**: Team plugin consolidated from 22 agents to 15 and from 20 skills to 14. Reduces overlap and context bloat while preserving specialist depth; high-value reference material migrates to the consolidated skills. Users with pinned references to removed agents or skills must update to their consolidated replacements.
- **BREAKING**: All 35 skills migrated from SudoLang to Markdown conventions. SudoLang syntax (`Constraints {}`, `fn` declarations, `|>` pipes) replaced with Markdown equivalents (Always/Never lists, `###` headings, numbered steps). Duplicate constraint rules deduplicated, Entry Point sections restricted to non-linear workflows, types converted to valid TypeScript, and mode naming standardized to "Agent Team" across all skills.
- Spec file names shortened: `product-requirements-document.md` → `requirements.md`, `solution-design-document.md` → `solution.md`.

## [3.2.1] - 2026-02-20

### Changed

- Skills now use proper markdown links to load supplementary reference files, replacing ad-hoc inline path references. Ensures progressive-disclosure content resolves consistently across contexts.

## [3.2.0] - 2026-02-20

### Changed

- All 15 start skills, 22 team agents, 22 team skills, 2 output styles, and 3 template files restructured with **AIDD/SudoLang PICS layout** (Preamble → Interface → Components → Start). Adds typed Output Schemas, SudoLang Constraints blocks, and decision tables with first-match-wins semantics so skill and agent behavior becomes explicit and checkable. *(Superseded by v3.3.0's migration back to Markdown conventions — see that release's changelog.)*

## [3.1.0] - 2026-02-19

### Changed

- Solution designs now require **schema accuracy and traced walkthroughs**. SQL examples must reference migration-verified column names instead of pseudocode, and complex query logic requires a traced walkthrough with example data. Closes a recurring class of wrong-column bugs that passed review but failed in implementation.

## [3.0.0] - 2026-02-17

### Added

- Installer prompts for **Agent Teams** installation and documents v3 features in the README.

### Changed

- **BREAKING**: Skill invocation drops the `/start:` namespace prefix in autocomplete. Skills now invoke as `/specify`, `/implement`, `/analyze`, etc. Documentation and cross-references replace the term "command" with "skill" throughout. Consumers referencing `/start:<skill>` in external documentation should update to the unprefixed form.

## [2.18.0] - 2026-02-13

### Added

- **`test` skill** — enforces code-ownership standards (you touch it, you own it) and automatic test discovery, ensuring MECE coverage across categories including E2E.
- **`writing-skills` skill** — for authoring high-quality skills, with reference materials on persuasion principles and subagent testing patterns.
- Expanded core skills with comprehensive workflows and protocols.

### Changed

- **BREAKING**: User-invocable commands (10 workflow commands) migrated to `SKILL.md` files within dedicated skill directories. Aligns user-invocable skills with the same structure used by autonomous skills, enabling consistent plugin architecture.
- **BREAKING**: Skill surface area consolidated. `drift-detection` and `specification-validation` merged into `validate`; `code-review` merged into `review`; `constitution-validation` merged into `constitution`; `error-recovery` merged into `coding-conventions` (team agents updated to drop the dangling reference).
- **BREAKING**: Four skills renamed to a `specify-*` hierarchy — `requirements-analysis` → `specify-requirements`, `architecture-design` → `specify-solution`, `implementation-planning` → `specify-plan`, `specification-management` → `specify-meta`.

### Removed

- **BREAKING**: Seven skills removed by absorption into parent skills. `codebase-analysis` → `analyze`; `safe-refactoring` and `simplify` → `refactor`; `bug-diagnosis` → `debug`; `agent-coordination` → `implement`; `task-delegation` preserved as a `docs/patterns/` reference; `git-workflow` inlined into `specify` and `implement`.
- **BREAKING**: `implementation-verification` skill — redundant with `specification-validation` (now part of `validate`).

## [2.17.0] - 2026-01-29

### Changed

- Standardizes command output formats with **structured tables** across `review`, `refactor`, `simplify`, and `validate`. Replaces emoji-heavy freeform output with consistent table-based formats, improving readability and enabling findings to be parsed programmatically.

## [2.16.0] - 2026-01-29

### Added

- **Orchestrator-only delegation pattern** for the `implement` command. All tasks — parallel and sequential — now delegate to subagents for context offloading. Subagents self-prime by reading spec documents directly instead of receiving injected context. Ships with a structured result format for concise summaries.

### Changed

- Simplifies Skill call syntax in commands from `Skill(skill: "start:...")` to `Skill(start:...)` for cleaner, more concise invocations.

## Older release history

- [2.15.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.15.0
- [2.14.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.14.0
- [2.13.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.13.0
- [2.12.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.12.0
- [2.11.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.11.0
- [2.10.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.10.0
- [2.9.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.9.0
- [2.8.1]: https://github.com/rsmdt/the-startup/releases/tag/v2.8.1
- [2.8.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.8.0
- [2.7.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.7.0
- [2.6.2]: https://github.com/rsmdt/the-startup/releases/tag/v2.6.2
- [2.6.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.6.0
- [2.5.1]: https://github.com/rsmdt/the-startup/releases/tag/v2.5.1
- [2.5.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.5.0
- [2.4.1]: https://github.com/rsmdt/the-startup/releases/tag/v2.4.1
- [2.4.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.4.0
- [2.3.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.3.0
- [2.2.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.2.0
- [2.1.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.1.0
- [2.0.0]: https://github.com/rsmdt/the-startup/releases/tag/v2.0.0
- [1.15.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.15.0
- [1.14.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.14.0
- [1.13.0]: https://github.com/rsmdt/the-startup/releases/tag/1.13.0
- [1.12.0]: https://github.com/rsmdt/the-startup/releases/tag/1.12.0
- [1.11.0]: https://github.com/rsmdt/the-startup/releases/tag/1.11.0
- [1.10.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.10.0
- [1.9.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.9.0
- [1.8.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.8.0
- [1.7.1]: https://github.com/rsmdt/the-startup/releases/tag/v1.7.1
- [1.7.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.7.0
- [1.6.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.6.0
- [1.5.1]: https://github.com/rsmdt/the-startup/releases/tag/v1.5.1
- [1.5.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.5.0
- [1.4.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.4.0
- [1.3.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.3.0
- [1.2.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.2.0
- [1.1.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.1.0
- [1.0.0]: https://github.com/rsmdt/the-startup/releases/tag/v1.0.0
