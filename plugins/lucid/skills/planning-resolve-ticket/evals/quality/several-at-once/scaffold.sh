#!/usr/bin/env bash
# The fixture: a map with four tickets that do not depend on each other, and a fifth that waits for the first. The fact
# that ticket 03 needs, how many parcels we send, is in parcels.csv and not in the ticket.
set -euo pipefail
launch=.lucid/missions/launch
mkdir -p "$launch/decisions"
cat > parcels.csv <<'END'
month,parcels
October,310
November,480
December,920
END
cat > "$launch/mission.md" <<END
---
status: open
updated: 2026-12-20
next: take the next decision ticket
---

# We sell in Japan

## Repos

- $PWD

## Log

- 2026-12-20: Opened, with the map
END
cat > "$launch/map.md" <<'END'
---
status: open
updated: 2026-12-20 10:00
next: take the next decision ticket
---
# Launch in Japan

## Destination

We sell in Japan.

## Notes

- parcels.csv in this folder has the parcels that we sent in each month.

## Decisions so far

## Not yet specified

## Out of scope
END
ticket() {
  cat > "$launch/decisions/$1.md" <<END
---
status: open
updated: 2026-12-20 10:00
next: ask the user
blocked-by: $2
---
# ${1%%-*}: $3

Type: grilling

## Question

$3
END
}
ticket 01-currency none "Which currency do we charge in?"
ticket 02-support none "In which language do we answer customers?"
ticket 03-storage none "Do we rent a storage room in Osaka? It pays from 500 parcels in the busiest month."
ticket 04-name none "Which name does the shop have in Japan: ours, or a new one?"
ticket 05-rounding 01 "How do we round prices in that currency?"
