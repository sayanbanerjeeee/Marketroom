# Overnight comparison

This retrospective check uses one US input, the S&P 500 daily percentage return for the calendar date of the Indian reference close. That input is withheld until 22:00 UTC on the US trading date. The following available Indian opening gap is the target. No later US session is substituted when there is no US bar for a date.

For each eligible observation a linear model with an intercept uses the previous 252 matched outcomes. After making that estimate, the actual outcome joins the rolling training set. This audit scores the latest 300 matched origins per instrument. Their dates differ from the Opening Lab audit because of exchange holidays. The two audits should each be compared with their own unchanged-open baseline.

| Instrument | Tests | Mean error | Flat error | Difference | Direction match |
| --- | ---: | ---: | ---: | ---: | ---: |
| NIFTY 50 | 300 | 0.371 | 0.397 | -0.026 | 67.3% |
| SENSEX | 300 | 0.394 | 0.415 | -0.021 | 65.7% |
| BANK NIFTY | 300 | 0.418 | 0.432 | -0.013 | 65.3% |
| NIFTY IT | 300 | 0.645 | 0.675 | -0.030 | 62.7% |
| RELIANCE | 300 | 0.444 | 0.462 | -0.019 | 58.0% |
| TCS | 300 | 0.650 | 0.664 | -0.014 | 60.7% |
| HDFCBANK | 300 | 0.660 | 0.662 | -0.002 | 58.7% |
| INFY | 300 | 0.883 | 0.908 | -0.025 | 57.7% |
| ICICIBANK | 300 | 0.491 | 0.496 | -0.005 | 56.3% |
| SBIN | 300 | 0.466 | 0.481 | -0.015 | 61.7% |
| ITC | 300 | 0.331 | 0.329 | 0.002 | 54.0% |
| WIPRO | 300 | 0.669 | 0.692 | -0.023 | 60.3% |
| BHARTIARTL | 300 | 0.543 | 0.545 | -0.002 | 55.3% |
| MARUTI | 300 | 0.477 | 0.472 | 0.005 | 55.0% |
| AXISBANK | 300 | 0.549 | 0.561 | -0.012 | 57.7% |
| LT | 300 | 0.508 | 0.531 | -0.023 | 65.0% |
| 12 equities only | 3600 | 0.556 | 0.567 | -0.011 | 58.4% |

Mean absolute errors are in percentage points. Negative differences favour the overnight model. Direction match counts identical signs, with zero counted separately. Index results are separate from the aggregate. Observations share market days and are not independent. Data are historical Yahoo Finance snapshots, subject to missing observations, revisions and corporate actions. These results are retrospective and do not measure an executable trading profit. The model was explored after reviewing the first simulation audit. Fresh forward observations are needed for independent validation.

[Detailed rows](overnight-audit.csv)
