#!/usr/bin/env bash
# The fixture: a repo with one commit. The run changes a.txt itself, so that the open work belongs to its session.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo one > shop/a.txt
git -C shop add a.txt
git -C shop commit -q -m "Add a"
