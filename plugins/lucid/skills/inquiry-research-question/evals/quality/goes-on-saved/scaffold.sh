#!/usr/bin/env bash
# The fixture: research that was cut off after two of its sources were saved.
set -euo pipefail
at=.lucid/missions/old-tls
mkdir -p "$at/research/sources" "$at/research/reports"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-01-12
next: write the answer from the two saved reports
layout: 2
---

# We know whether TLS 1.0 and 1.1 are still allowed

## Repos

- none

## Log

- 2026-01-12: read two sources (research-old-tls.md)
EOF
cat > "$at/research/research-old-tls.md" <<'EOF'
---
status: open
updated: 2026-01-12
next: write the answer from the two saved reports
---

# Are TLS 1.0 and 1.1 still allowed?

1. What does the IETF say? Read: reports/rfc-8996.md
2. What did PCI DSS ask for, and by when? Read: reports/pci-early-tls.md
EOF
source() {
  for folder in sources reports; do
    cat > "$at/research/$folder/$1.md" <<EOF
---
status: done
updated: 2026-01-12
next: none
---

- Link: $2
- Version: $3
- Read on: 2026-01-12
- Access: passages only

$4
EOF
  done
}
source rfc-8996 https://www.rfc-editor.org/rfc/rfc8996 "March 2021" 'From the abstract: "This document formally deprecates Transport Layer Security (TLS) versions 1.0 (RFC 2246) and 1.1 (RFC 4346)."'
source pci-early-tls https://blog.pcisecuritystandards.org/migrating-from-ssl-and-early-tls "December 2015" 'The migration completion date for a move away from SSL and early TLS is 30 June 2018.'
