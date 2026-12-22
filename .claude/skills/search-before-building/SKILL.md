---
name: search-before-building
description: Use in pianor whenever new territory is investigated or before costly build or data work (a new generator, evaluator, importer, corpus, dataset, typing or encoding job, model, library or large tool), or when somebody asks about an outside tool, skill, plugin, MCP server or package, to search for open code, data and research that already does it and reuse it instead of reinventing it.
---

# Search before building

Rules: [d068](../../../docs/decisions/stack.md#d068) (FOSS licences), [core_08](../../../docs/features/core_08-difficulty-estimator.md) rule 20 (take what is given away before typing), `docs/dependencies.md`.

0. **A big job gets the researcher first (d364):** a new area, or work likely to cost more than about a million tokens or a day (typing or encoding music, a new subsystem, training), starts the `researcher` agent with the job and its measure, and waits for its table before any of that budget is spent. A small job does the steps below itself.
1. **Name the job** in one line and what "good enough" is measured by (a command and a number: pairs served, pieces read right, pairwise order, seconds).
2. **Search, in this order:** the research library (`docs/knowledge/research-library.md`: what was found before, how far it was read, what happened when tried) and, for a tool, package, plugin or MCP server, `docs/knowledge/tools-tried.md` (a verdict there stands unless its last column has come true); what else the repo holds (`git grep`, `docs/architect/`, the feature's research section); open code (GitHub, npm, PyPI); open data (PDMX, Mutopia, IMSLP typeset files, Zenodo); research (arXiv, ISMIR, AAAI/IJCAI). Run the searches in one go.
3. **For each candidate** write one row: what it is, licence, what we would take (code, data, idea), and the expected gain on the measure of step 1. Licences by d068; data with no licence, a non-commercial one or still in copyright is measured on in `private/` only.
4. **Rank** adopt / try / skip. Adopt only what wins on a benchmark you ran (before and after, same seed); write the numbers in the PR. A try is a slice with its benchmark named. Skip says why in a clause.
5. **Record** the result where the work lives (the feature's research section, or an `IDEA` tag in its file), and a dependency in `docs/dependencies.md`. **Every relevant find goes into the research library (a developer tool into `tools-tried.md`) in the same pull request, above all the ones not used** (the `researcher` agent hands its own over ready to paste), and an entry that was tried gets its outcome and number. A tool that did not pay is removed with its entry.
