---
title: Data, numbers and trust
description: Showing figures, money, rates, dates, tables and charts clearly and honestly, with disclaimers where needed.
read_when: Showing any number, price, rate, return, balance, date, table, chart or comparison.
---

# Data, numbers and trust

## Numbers

- Locale formats from PRODUCT.md for currency, decimals, dates and percentages. Never mix formats on one page.
- Units and periods always: "% per year", "/month", "in 12 months". A number without its period is misleading.
- Align numbers to the right in tables and use tabular figures so columns line up.
- Round for reading, keep precision where money changes hands (summaries "$1.2k", statements "$1,234.56").
- Positive/negative: sign + text or icon, not color only.
- Format with the platform's locale APIs (`Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat`), never by hand-built strings.
- Long values never break the layout: truncate or line-clamp with the full value available (title or detail), and let flex children shrink (`min-width: 0`).

## Honesty

- Show costs, fees and conditions next to the benefit, with the same visibility.
- Past performance, simulations and estimates are labeled as such, with the disclaimer directly under the figure.
- Never round in the product's favor or hide the denominator ("up to 200%" needs the condition next to it).
- Data has a source and a time when it can change.

## Tables

- Use a table when users compare items across the same attributes; cards when each item is read alone.
- Headers say the unit; the first column identifies the row; sort by the most useful column by default.
- On mobile: horizontal scroll inside the table wrapper with the first column fixed, or switch to stacked rows; never shrink text.

## Charts

- One message per chart, written as its title ("Your net worth grew 12% in 2026").
- Pick the simplest form: line for time, bar for comparison, avoid pies beyond 3 slices. Label directly instead of legends when possible.
- Every chart has its numbers available as text or table for accessibility.
- Chart colors are distinguishable with color blindness (vary lightness, add labels or patterns); never rely on red vs green alone.
