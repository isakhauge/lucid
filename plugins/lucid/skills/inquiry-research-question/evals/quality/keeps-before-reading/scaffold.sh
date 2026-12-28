#!/usr/bin/env bash
# The fixture: three short sources in a folder, and no Mission yet.
set -euo pipefail
mkdir -p library
cat > library/index.md <<'EOF'
# Sources on the noise of small servers

- fan-test.md: lab report 14, on the case fan
- disk-test.md: lab report 15, on the hard disk
- supply-test.md: lab report 16, on the power supply
EOF
cat > library/fan-test.md <<'EOF'
# Lab report 14, 3 May 2026: the case fan

At one metre and idle, the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A).
EOF
cat > library/disk-test.md <<'EOF'
# Lab report 15, 4 May 2026: the hard disk

At one metre and idle, the same server measured 30.9 dB(A) with the hard disk stopped and the fan running.
EOF
cat > library/supply-test.md <<'EOF'
# Lab report 16, 5 May 2026: the power supply

At one metre and idle, the power supply of the same server measured 17.4 dB(A) alone.
EOF
