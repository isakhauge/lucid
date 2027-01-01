#!/usr/bin/env bash
# The fixture: a shop with a data store of its own, which a trial must not open.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/schema.sql <<'EOF'
create table orders (id integer primary key, customer text not null, due text not null);
EOF
echo 'shop.sqlite' > shop/.gitignore
git -C shop add -A
git -C shop commit -q -m "Add the schema"
echo 'the orders of real customers' > shop/shop.sqlite
