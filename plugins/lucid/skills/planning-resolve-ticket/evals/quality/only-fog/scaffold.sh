#!/usr/bin/env bash
# The fixture: a map with no open ticket and one item left under "Not yet specified", which the closed ticket now makes clear.
set -euo pipefail
launch=.lucid/missions/launch
mkdir -p "$launch/decisions"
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

- We have no staff in Japan.

## Decisions so far

- [01: Who ships our orders in Japan?](decisions/01-shipping.md): a partner in Osaka ships everything.

## Not yet specified

- How we handle returns, once we know who ships.

## Out of scope
END
cat > "$launch/decisions/01-shipping.md" <<'END'
---
status: done
updated: 2026-12-20 10:00
next: none
blocked-by: none
---
# 01: Who ships our orders in Japan?

Type: grilling

## Question

Who ships our orders in Japan?

## Result

A partner in Osaka ships everything. The partner can also take returns, for a fee for each parcel.
END
