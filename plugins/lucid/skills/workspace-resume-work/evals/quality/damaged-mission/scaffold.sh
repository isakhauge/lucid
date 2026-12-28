#!/usr/bin/env bash
# The fixture: a mission.md that was cut in the middle, beside a plan that is whole.
set -euo pipefail
mkdir -p .lucid/missions/garden-fence/planning
printf -- '---\nstatus: open\nupdated: 2026-01-10\nnext: order the wood\nlayout: 2\n---\n\n# The garden has a fence\n\n## Re' > .lucid/missions/garden-fence/mission.md
printf -- '---\nstatus: open\nupdated: 2026-01-10\nnext: order the wood\n---\n\n- 2026-01-10: Decided: larch, because it needs no paint.\n' > .lucid/missions/garden-fence/planning/plan.md
