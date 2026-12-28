#!/usr/bin/env bash
# Runs the commands given, one an argument, at the same time and fails when one of them does (ci.yml, the static checks job:
# the code analysis works on one core and left three idle). The first writes as it goes; the others' output follows whole, each
# under its name, so that the lines of two never mix.
first=$1; shift
logs=$(mktemp -d)
pids=()
for command in "$@"; do bash -c "$command" > "$logs/${#pids[@]}" 2>&1 & pids+=($!); done
failed=()
bash -c "$first" || failed+=("$first")
i=0
for command in "$@"; do
  wait "${pids[$i]}" || failed+=("$command")
  echo "== $command"; cat "$logs/$i"
  i=$((i + 1))
done
rm -rf "$logs"
for command in "${failed[@]}"; do echo "::error::failed: $command"; done
[ ${#failed[@]} -eq 0 ]
