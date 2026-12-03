# Bug Fix Report — ClientDesk

## Summary Metrics

- **Total Bugs Identified**: 13
- **Bugs Investigated**: 13
- **Bugs Reproduced / Verified**: 13
- **Bugs Fixed**: 10 completely fixed (`BUG-01`, `BUG-02`, `BUG-05`, `BUG-07`, `BUG-08`, `BUG-09`, `BUG-10`, `BUG-11`, `BUG-12`, `BUG-13`), 1 partially mitigated (`BUG-04` stale-entry pruning)
- **Bugs Remaining Unresolved / Awaiting Approval**: 2 (`BUG-03` transactional DB driver change, `BUG-06` `esbuild` dev-dependency upgrade; plus `BUG-04` external rate-limit store for multi-instance serverless)

## Key Fixes Applied

1. **HIGH (`BUG-01`)**: Fixed `updateSettings()` in `src/actions/settings.ts` to pass all 7 workspace fields to `settingsSchema.safeParse(...)`.
2. **MEDIUM (`BUG-02`, `BUG-08`)**: Configured HTTP security headers and `poweredByHeader: false` in `next.config.ts`.
3. **MEDIUM (`BUG-05`)**: Created `tests/regression.mjs` (`pnpm test`) with 10 automated unit/regression tests.
4. **MEDIUM (`BUG-07`)**: Added `<main>` landmark in `AuthShell` and keyboard focus trap + focus restoration in `Modal`.
5. **LOW (`BUG-09`–`BUG-13`)**: Added `clientId` scoping in child mutations, filtered CSV export `paid` by `kind === "invoice"`, added `logAudit` to export routes, excluded `pdfBase64` from `getDashboardData()`, added `send` icon on dashboard, and added `src/app/robots.ts`.
