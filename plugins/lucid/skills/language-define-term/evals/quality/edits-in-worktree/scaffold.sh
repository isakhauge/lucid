#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/GLOSSARY.md <<'EOF'
# Glossary

**Booking**:
A seat that a guest has paid for.
_Avoid_: reservation
EOF
cat > shop/notes.md <<'EOF'
The waitlist is the line of guests who get a seat when one is freed.
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
