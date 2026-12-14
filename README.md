# Accounting Migration Validator

**Live demo:** https://mzainulhassan.github.io/accounting-migration-validator/

![Comparison of an old and a new export](docs/02-results.png)

Moved to a new accounting system? **Compare an export from the old system with the same export from the new one.**
Finds records that went missing, records that appeared from nowhere, duplicates, changed amounts, changed names and dates,
and shows exactly how the old total turns into the new total, to the cent.

Everything runs in your browser. Files are never uploaded, and the build ships with a Content-Security-Policy that blocks
requests to other sites.

> **Disclaimer.** This tool compares two files you provide. It knows nothing about your chart of accounts, tax rules or how the
> new system works, so a clean result does not prove a migration is right and a difference is not always an error. Check
> findings against the source systems.

## What it finds

| Finding | Meaning |
| --- | --- |
| Missing in the new file | A key that is in the old export only |
| Extra in the new file | A key that is in the new export only |
| Possibly renumbered | One missing and one extra record with identical amounts. Suggested only when exactly one of each matches, never a guess between several |
| Amount differences | Same key, different amount. Includes **sign flipped** (new = minus old). Differences up to a tolerance (default 0.01) are counted as rounding |
| Duplicates and row counts | The same key appears a different number of times (for example an invoice imported twice) |
| Text and date differences | Name, currency, status or date changed. Dates written 04/03/2026 and 2026-03-04 count as equal |
| Unreadable amounts, empty keys | Never hidden: they are listed, and rows without a key still count in the totals |

**Totals bridge.** For each amount column: old total, minus missing, plus extra, plus listed differences, plus rounding, plus rows
without a key, equals the new total. If a cent is not explained, it is shown in red as "Not explained".

## Features

- Two files (CSV or Excel .xlsx), report presets (open invoices, trial balance, customer or supplier balances), automatic column guessing that you can change.
- Composite keys (up to 3 columns), several amount columns, text and date columns.
- Key matching rules you can switch: ignore case, spaces and punctuation (`INV-12` = `INV12`), leading zeros (`INV-0012` = `INV-12`).
- Number formats `1,234.56` and `1.234,56`, brackets `(12.00)` and trailing minus `12.00-` as negatives. An unclear `1,234` is **reported, not guessed**, until you choose the number format.
- All amounts are handled as whole cents, so totals add up exactly.
- Downloads: all findings (.csv), each list (.csv), a printable report (.html). CSV cells that start with `= + - @` are prefixed with an apostrophe so spreadsheets do not run them as formulas.
- Two fake demo data sets with typical migration mistakes.

## Limits you should know

- Matching is by key. If the key itself changed in the migration (a new numbering scheme), use the "possibly renumbered" list or choose another key.
- For keys that appear more than once, amounts are added up per key, and text and dates are compared on the first row of each file.
- It does not read accounting rules, such as what should have been converted or revalued. It only compares.
- Very large files (hundreds of thousands of rows) work but may take a few seconds. Everything is held in memory in the browser tab.

## Run it

```bash
npm install
npm run dev
npm test        # 31 tests
npm run build
```

Node 22 or newer. To publish a demo on GitHub Pages, push to `main` and set Settings, Pages, Source to GitHub Actions.
Before publishing set your contact link in `src/config.ts` and your name in `LICENSE`.

## Layout

```
src/engine   number and key handling, comparison, column detection, views
src/export   CSV and HTML report
src/ui       screens
tests        engine and export tests
```

MIT licence.
