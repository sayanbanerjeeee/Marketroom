# Comparing forecasts on the same stock sessions

This retrospective audit matched **3,492 stock sessions** across 291 trading dates from 2025-10-07 through 2026-12-23. It excludes unmatched sessions and the four indices. Each pair uses the same observed opening gap. The overnight approach has an information advantage because the corresponding US close arrives later.

| Stock | Sessions | Unchanged | Historical matches | Overnight | Overnight improvement |
| --- | ---: | ---: | ---: | ---: | ---: |
| All stocks | 3492 | 0.575 | 0.579 | 0.564 | 0.011 |
| AXISBANK | 291 | 0.569 | 0.578 | 0.558 | 0.011 |
| BHARTIARTL | 291 | 0.549 | 0.556 | 0.545 | 0.004 |
| HDFCBANK | 291 | 0.667 | 0.676 | 0.666 | 0.001 |
| ICICIBANK | 291 | 0.501 | 0.514 | 0.495 | 0.005 |
| INFY | 291 | 0.923 | 0.923 | 0.900 | 0.023 |
| ITC | 291 | 0.334 | 0.336 | 0.336 | -0.002 |
| LT | 291 | 0.540 | 0.537 | 0.516 | 0.023 |
| MARUTI | 291 | 0.475 | 0.483 | 0.480 | -0.005 |
| RELIANCE | 291 | 0.470 | 0.475 | 0.452 | 0.018 |
| SBIN | 291 | 0.492 | 0.491 | 0.475 | 0.017 |
| TCS | 291 | 0.674 | 0.679 | 0.662 | 0.012 |
| WIPRO | 291 | 0.705 | 0.707 | 0.683 | 0.022 |

## Reading the results

All errors are mean absolute differences in percentage points. Smaller is better. Improvement is the unchanged error minus overnight error. The aggregate improvement was 0.011 percentage points.

The central 90% of resampled differences ran from -0.005 to 0.027 percentage points. This interval includes zero. The direction of the difference is uncertain. This measures opening errors only. No profitability claim follows.

## Method

The model selection and exploration were retrospective. A session is eligible only when the two historical audits contain the same symbol and Indian opening date and agree on its realised gap. The nearest-observation estimate is the median from 250 neighbours in a 10,000-record comparison pool. The overnight estimate uses a linear fit on the 252 earlier matched US/India observations.

For uncertainty, each date receives the average improvement across that date's stock observations. The script samples blocks of five consecutive dates, wrapping at the end, until it has as many dates as the original series. All stocks on a date stay together. It repeats that procedure 10,000 times with a fixed seed. The 5th and 95th percentiles describe the resampled distribution. The underlying basket and market period are fixed and do not represent all future regimes.

[Paired data](paired-audit.csv) · [Opening Lab audit](OPENING-AUDIT.md) · [Overnight audit](OVERNIGHT-AUDIT.md)
