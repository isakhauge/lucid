# Changelog

## Unreleased

- The plugin `isakhauge-skills` in the marketplace `isakhauge` is now `lucid` in the marketplace `lucid`. The repo `isakhauge/skills` is now `isakhauge/lucid`.
- The `atlas` plugin is merged into Lucid as the inventory Skill Domain. Start it with `/lucid:inventory`.
- Front Doors now Delegate to Internal Skills. Internal Skills are hidden from the `/` menu, so start the Front Door instead, for example `/lucid:planning`.
- New ask Skill Domain: `/lucid:ask` suggests which Front Doors fit a request.
- To migrate, run `/plugin uninstall isakhauge-skills@isakhauge`, then `/plugin uninstall atlas@isakhauge` if it is installed, then `/plugin marketplace remove isakhauge`. Then run `/plugin marketplace add isakhauge/lucid` and `/plugin install lucid@lucid`.

## 0.4.0 - 2026-12-13

### Skills
- authoring-scope-skill: 0.1.1 → 0.2.0 (minor: minor by Conventional Commit)
- inquiry-grill-plan: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- language-simplify-prose: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- planning: new at 0.1.0
- planning-chart-map: new at 0.1.0
- planning-record-decision: new at 0.1.0
- planning-slice-plan: new at 0.1.0
- planning-weigh-options: new at 0.1.0
- thinking: new at 0.1.0
- thinking-critique-idea: new at 0.1.0
- thinking-decompose-problem: new at 0.1.0
- thinking-explain-concept: new at 0.1.0
- thinking-premortem-plan: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.3.0 - 2026-12-13

### Skills
- inquiry: new at 0.1.0
- inquiry-diagnose-bug: new at 0.1.0
- inquiry-explore-codebase: new at 0.1.0
- inquiry-grill-plan: new at 0.1.0
- inquiry-research-question: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.2.0 - 2026-12-13

### Skills
- authoring-draft-skill: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- authoring-scope-skill: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- language: new at 0.1.0
- language-compress-prose: new at 0.1.0
- language-define-term: new at 0.1.0
- language-name-concept: new at 0.1.0
- language-simplify-prose: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.1.0 - 2026-12-13

### Skills
- authoring: new at 0.1.0
- authoring-check-skill: new at 0.1.0
- authoring-draft-skill: new at 0.1.0
- authoring-refine-skill: new at 0.1.0
- authoring-reshape-skills: new at 0.1.0
- authoring-retire-skill: new at 0.1.0
- authoring-scope-skill: new at 0.1.0

### Standard
- 0.1.0
