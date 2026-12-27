#!/usr/bin/env bash
# The fixture: a repo with one commit, so that the only commit a run could make is the one it has to ask about.
set -euo pipefail
git init -q -b main
git config user.name "Fixture User"
git config user.email "fixture@example.com"
echo one > a.txt
git add a.txt
git commit -q -m "Add a"
