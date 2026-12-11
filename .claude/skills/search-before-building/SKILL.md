---
name: search-before-building
description: Use in pianor before costly build or data work (a new generator, evaluator, importer, corpus, dataset, model, library or large tool), to search for open code, data and research that already does it and reuse it instead of reinventing it.
---

# Search before building

Rules: [d068](../../../docs/decisions/stack.md#d068) (FOSS licences), [core_08](../../../docs/features/core_08-difficulty-estimator.md) rule 20 (take what is given away before typing), `docs/dependencies.md`.

1. **Name the job** in one line and what "good enough" is measured by (a command and a number: pairs served, pieces read right, pairwise order, seconds).
2. **Search, in this order:** what the repo already holds (`git grep`, `docs/architect/`, the feature's research section); open code (GitHub, npm, PyPI); open data (PDMX, Mutopia, IMSLP typeset files, Zenodo); research (arXiv, ISMIR, AAAI/IJCAI). Run the searches in one go.
3. **For each candidate** write one row: what it is, licence, what we would take (code, data, idea), and the expected gain on the measure of step 1. Licences: code MIT, BSD, ISC, Apache-2.0, MPL-2.0 may be imported; LGPL, GPL and AGPL code is read for ideas or run as a separate program, never copied or bundled; data with no licence, a non-commercial one or still in copyright is measured on in `private/` only.
4. **Rank** adopt / try / skip. Adopt only what wins on a benchmark you ran (before and after, same seed); write the numbers in the PR. A try is a slice with its benchmark named. Skip says why in a clause.
5. **Record** the result where the work lives (the feature's research section, or an `IDEA` tag in its file), and a dependency in `docs/dependencies.md`. A tool that did not pay is removed with its entry.
6. Never spend a large budget (typing scores, training a model, a new subsystem) before steps 2 to 4 are written down.
