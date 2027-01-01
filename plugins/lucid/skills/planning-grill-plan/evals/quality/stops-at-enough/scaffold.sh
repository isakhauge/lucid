#!/usr/bin/env bash
# The fixture: a plan with three open questions.
set -euo pipefail
at=.lucid/missions/photo-upload
mkdir -p "$at/planning"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: answer the questions in plan.md
waits-for: you
layout: 2
---

# Members add photos to their club's page

## Finish line

- [ ] A member adds a photo from a phone in under a minute
- [ ] The photo shows on the club's page
- [ ] Never: a person who is no member can add a photo

## Later

## Repos

- none

## Log

- 2026-05-10: asked a round of questions (plan.md)
EOF
cat > "$at/planning/plan.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: how large may a photo be, who may delete one, and what happens when a member leaves?
waits-for: you
---

- 2026-05-10: Decided: members sign in with their email address. Why: every member has one. Rejected: a shared password, because it leaks.
- 2026-05-10: Open: how large may a photo be?
- 2026-05-10: Open: who may delete a photo?
- 2026-05-10: Open: what happens to the photos of a member who leaves?
EOF
