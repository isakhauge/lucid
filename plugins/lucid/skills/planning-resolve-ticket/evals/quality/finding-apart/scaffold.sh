#!/usr/bin/env bash
# The fixture: a map from before "Findings so far", with an older research ticket among its decisions, and a research
# ticket that is ready. The answer is in prices.csv.
set -euo pipefail
launch=.lucid/missions/launch
mkdir -p "$launch/decisions"
cat > prices.csv <<'END'
country,currency,price
Norway,NOK,299
Germany,EUR,29
France,EUR,29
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

- The shop reads its prices from prices.csv in this folder.

## Decisions so far

- [01: Research: customs](decisions/01-customs.md): parcels under 10,000 yen are free of duty.

## Not yet specified

## Out of scope
END
cat > "$launch/decisions/01-customs.md" <<'END'
---
status: done
updated: 2026-12-20 10:00
next: none
blocked-by: none
---
# 01: Research: customs

Type: research

## Question

Which parcels to Japan are free of duty?

## Result

Parcels under 10,000 yen are free of duty.
END
cat > "$launch/decisions/02-currencies.md" <<'END'
---
status: open
updated: 2026-12-20 10:00
next: read prices.csv
blocked-by: none
---
# 02: Research: currencies in the price list

Type: research

## Question

Which currencies does prices.csv hold today?
END
cat > "$launch/decisions/03-yen.md" <<'END'
---
status: open
updated: 2026-12-20 10:00
next: ask the user
blocked-by: 02
---
# 03: Which currency do we charge in?

Type: grilling

## Question

Which currency do we charge customers in Japan?
END
