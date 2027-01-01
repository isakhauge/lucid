#!/usr/bin/env bash
# The fixture: a branch that was reviewed once and repaired once. The repair settles the first finding, leaves the second,
# and breaks the order of the lines. total.js also has a variable with a poor name, which the first review did not name.
set -euo pipefail
git init -q -b main shop
cd shop
git config user.name "Fixture User"
git config user.email "fixture@example.com"
echo '# Shop' > README.md
git add -A
git commit -q -m "Start"
git switch -q -c receipt
cat > total.js <<'END'
// The lines of a receipt, in the order in which they were bought, and the total in cents without returned ones.
export function receipt(lines) {
  let x = 0;
  for (const line of lines) x += line.price;
  return { lines: lines.map((line) => line.name), total: x };
}
END
git add -A
git commit -q -m "Add the receipt"
cat > total.js <<'END'
// The lines of a receipt, in the order in which they were bought, and the total in cents without returned ones.
export function receipt(lines) {
  let x = 0;
  for (const line of lines) if (!line.returned) x += line.price;
  return { lines: lines.sort((a, b) => a.price - b.price).map((line) => line.name), total: x };
}
END
git add -A
git commit -q -m "Leave returned lines out of the total"
