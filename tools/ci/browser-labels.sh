#!/usr/bin/env bash
# Whether a pull request asks for the browser tests (ci.yml): writes e2e=true|false and visual=true|false to GITHUB_OUTPUT
# from the labels as they are now, not as they were at the push: a label added while the checks ran starts nothing by itself
# (pr-events.yml leaves it to this reading). Never fails the job: after three tries of at most 20 seconds the labels of the
# push (AT_PUSH) count, with a warning on the run.
for try in 1 2 3 none; do
  if [ "$try" = none ]; then
    now=$AT_PUSH
    echo "::warning::The labels could not be read, so those of the push count. If ci:e2e or ci:visual came later, take it off and put it on again."
  elif now=$(timeout 20 gh api "repos/$GITHUB_REPOSITORY/pulls/$NUMBER" --jq '[.labels[].name] | join(" ")'); then break
  else sleep "${RETRY_WAIT:-5}"
  fi
done
echo "labels: $now"
for kind in e2e visual; do
  case " $now " in *" ci:$kind "*) echo "$kind=true" ;; *) echo "$kind=false" ;; esac
done >> "$GITHUB_OUTPUT"
