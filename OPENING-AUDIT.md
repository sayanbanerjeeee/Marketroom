# Opening Lab · Historical forecast audit

The frozen Yahoo Finance snapshot covers 3,600 scored stock sessions across 300 trading dates, from 2025-10-07 through 2026-12-23. Each stock contributes its latest 300 completed openings. Each origin compares the latest 10,000 eligible stock sessions in the 12-name basket. The forecast uses the median of the 250 closest earlier observations, before the interactive resampling step.

The table measures the raw opening estimate and the first-stage trading filter separately. Mean absolute errors and their difference are in percentage points. A negative difference favours the model. Coverage counts actual gaps inside the model’s 10th-to-90th percentile range. Wins count forecasts with strictly lower error than an unchanged open. Ties do not count as wins.

| Stock | Tests | Model error | Flat error | Difference | Coverage | Wins | Filter fills | Mean net per fill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| RELIANCE | 300 | 0.471 | 0.465 | 0.006 | 78.7% | 121 | 0 | — |
| TCS | 300 | 0.665 | 0.661 | 0.004 | 67.7% | 129 | 0 | — |
| HDFCBANK | 300 | 0.669 | 0.659 | 0.010 | 60.7% | 108 | 0 | — |
| INFY | 300 | 0.905 | 0.906 | -0.001 | 59.0% | 142 | 0 | — |
| ICICIBANK | 300 | 0.507 | 0.493 | 0.014 | 73.7% | 114 | 0 | — |
| SBIN | 300 | 0.481 | 0.483 | -0.001 | 79.3% | 148 | 0 | — |
| ITC | 300 | 0.333 | 0.330 | 0.002 | 85.3% | 132 | 0 | — |
| WIPRO | 300 | 0.690 | 0.688 | 0.002 | 69.0% | 131 | 0 | — |
| BHARTIARTL | 300 | 0.547 | 0.541 | 0.006 | 69.7% | 116 | 0 | — |
| MARUTI | 300 | 0.473 | 0.465 | 0.007 | 79.3% | 134 | 0 | — |
| AXISBANK | 300 | 0.569 | 0.559 | 0.010 | 73.7% | 128 | 0 | — |
| LT | 300 | 0.527 | 0.529 | -0.002 | 78.7% | 138 | 0 | — |
| All stock sessions | 3600 | 0.570 | 0.565 | 0.005 | 72.9% | 1541 | 0 | — |

## Interpretation

A forecast can have low error while missing profitable trades. The unchanged benchmark assumes a zero opening gap. A share with small typical gaps may be difficult to improve upon. Market-wide events affect several names on the same day, so the observations are correlated. The fixed basket introduces selection bias.

Filter fills use the default 1% absolute gap cap, 1% stop, 1.8% target and 0.12% round-trip cost. A session qualifies if at least half of its nearest historical observations would fill, at least half of those fills would profit, and the mean net return would exceed 0.10%. A same-day stop and target tie is treated as a stop. The final live paper rule also checks the last 60 sessions and available capital. Filter statistics alone cannot establish a tradable edge. No thresholds were tuned on these results.

[Row-level data](opening-audit.csv) · [Simulation guide](OPENING-LAB.md)

Reproduce with `node audit-opening.mjs` using the bundled snapshot. The CSV includes hypothetical net returns even when the initial filters fail. Use the filter column when grouping qualifying fills. A missing net value means the observed gap was outside the limit.
