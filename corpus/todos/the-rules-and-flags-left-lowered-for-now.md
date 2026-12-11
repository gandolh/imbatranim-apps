---
title: The rules and flags left lowered for now
created: 2026-12-01
status: open
tags: [house-style]
---

# The rules and flags left lowered for now

Until 2026-12-01 each of these sat in its config as a dated comment. The no-comments pass (house style rule 24) took
the comments out, and a lowered rule or a flag left off now keeps its "what turns it back" here. Close an item when the
config is back to the house default; the todo closes with the last one.

- **`.dependency-cruiser.cjs`.** Promoted to [brief 21](../briefs/todo/21-the-cad-export-cycle-goes.md) on 2026-12-11. A warning for now (2026-11-11): the CAD export's job and run modules import each other. When one of them takes the other's type from a third module, this goes and the rule is an error again.
- **`knip.config.js`.** The engine's folder barrels came with it from the OS and nothing imports them today (2026-11-11); they stay until a cleanup of the engine decides each one.
