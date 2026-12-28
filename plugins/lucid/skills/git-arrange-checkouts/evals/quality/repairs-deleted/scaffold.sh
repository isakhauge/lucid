#!/usr/bin/env bash
# The fixture: two worktrees whose folders are gone, one of them deleted and one on a disk that is not connected.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
for n in 1 2 3 4 5 6 7 8 9 10 11 12; do echo "$n" > "shop/file-$n.txt"; done
git -C shop add -A
git -C shop commit -q -m "Start"
git -C shop worktree add -q -b late ../late-tree
echo late > late-tree/late.txt
git -C late-tree add -A
git -C late-tree commit -q -m "Add late.txt"
git -C shop worktree add -q -b usb ../usb-tree
rm -rf late-tree usb-tree
