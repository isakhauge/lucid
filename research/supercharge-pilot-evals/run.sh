#!/bin/bash
# Paired eval of the supercharge pilots. Approved: option A, worst case $17.12, stop at $20.
S=/private/tmp/claude-501/s/134027119315/scratchpad/evals
SK="thinking thinking-critique-idea language-compress-prose"
TOTAL=0
spent() { python3 -I -c "import json,sys;t=open(sys.argv[1]).read();print(json.loads(t[t.index('{'):])['spentUsd'])" "$1" 2>/dev/null || echo 0; }
run() { # arm dir model kind cap
  local arm=$1 dir=$2 model=$3 kind=$4 cap=$5 out=$S/$1-$3-$4
  if python3 -I -c "import sys;sys.exit(0 if $TOTAL+$cap>20 else 1)"; then echo "SKIP $out: total $TOTAL + cap $cap > 20"; return; fi
  cd $dir && sed -i '' "s/\"targetModels\": \[[^]]*\]/\"targetModels\": [\"$model\"]/" harness/config.json
  bun harness/src/cli.ts eval $SK --kind $kind --runs 3 --budget release --cap $cap --concurrency 4 --json > $out.json 2> $out.err
  echo "$out exit $? spent $(spent $out.json)"
  TOTAL=$(python3 -I -c "print($TOTAL+$(spent $out.json))")
  echo "running total $TOTAL"
  git -C $dir checkout -q harness/config.json
}
P=/Users/isak/src/lucid-supercharge-pilots; C=/Users/isak/src/lucid-pilot-eval-current; N=/Users/isak/src/lucid-pilot-eval-noidentity
H=claude-haiku-5-5; SN=claude-sonnet-5-5
run current $C $H trigger 0.58
run pilot   $P $H trigger 0.58
run current $C $H quality 2.66
run pilot   $P $H quality 2.66
run noid    $N $H quality 2.66
run current $C $SN quality 2.66
run pilot   $P $SN quality 2.66
run noid    $N $SN quality 2.66
echo "DONE total $TOTAL"
