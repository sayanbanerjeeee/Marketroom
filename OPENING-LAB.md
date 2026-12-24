# Marketroom · Opening Lab

[Hosted workspace](https://marketroom.vercel.app/#opening) · [Local workspace](http://127.0.0.1:5190/#opening)

[Read the historical audit](OPENING-AUDIT.md) · [Inspect all 3,600 scored sessions](opening-audit.csv)

The default-rule audit found no initial filter fills across 3,600 stock sessions and a slightly higher average opening error than an unchanged forecast. It does not establish a trading edge. Use the practice exercise to study counterfactual outcomes.

## Morning workflow

1. Select a stock or index in Opening Lab. Check the reference close date and the feed status.
2. Choose the risk budget, stop, target, cost and maximum absolute opening gap. Run the simulation.
3. Inspect the gap distribution, forecast scorecard, decision, sensitivity grid and historical matches. Use Opening comparison for the NSE basket, your watchlist, open trades or a custom list of symbols and ISINs. The scan processes up to 20 symbols per page.
4. Save the estimate to the journal. Save one result or the complete scan page. A saved estimate never submits an order. A record saved after the opening timestamp or without a timestamp is excluded from the forward averages.
5. Once the next daily bar is complete, check Forecast review in the journal. Historical exercises are excluded from forward statistics.
6. For a separate practice exercise choose an earlier forecast origin, run the simulation and reveal the hidden next session.

## Exploring the openings

**Price paths** plots opening prices for ten sessions. Hover or use the arrow keys for percentile values. Each draw starts with the selected historical gap, then follows that instrument’s actual consecutive sessions, chaining each intraday return into the following gap. If the next session lies beyond the cutoff, another eligible match starts the next block. All draws contribute to the lines and the CSV. Only 100 background traces are drawn. The decision and sizing use the first open.

**Neural network** shows the trained 7 → 15 → 1 model and its biases. Select a node to inspect it. The inputs are open, high and low relative to prior close, close and five-day mean relative to a twenty-day average, log relative volume and the daily close return. Training standardises inputs, clips them at five standard deviations and uses 12 epochs of Adam with Huber loss to predict the next opening gap in percentage points. At least 201 bars are required. Up to 800 examples are used. The last 60 are held out chronologically for a frozen-model comparison with zero gap, then the model refits on all eligible examples for the displayed estimate. Test predictions are downloadable. This comparison cannot establish future accuracy. Paper decisions are independent of the neural estimate.

## What 10,000 means

The comparison set contains the latest 10,000 eligible stock sessions ending on or before the forecast origin. It covers a fixed basket of 12 NSE stocks plus the selected instrument when outside that basket. Some observations share a trading date. Several stocks can react to the same market event. The sample is correlated and subject to survivorship and selection bias. This is not 10,000 independent dates.

Each historical observation pairs features at one close with outcomes from the following session. Features include the 1-, 5- and 20-session log returns divided by recent volatility and the square root of elapsed sessions, the close's location in the day's range and log volatility. Volatility uses the root mean square of the 20 latest daily log returns with a 0.2% floor. Squared distance gives the last two features weights of 2 and 3.

The nearest 250 observations are sampled with replacement 1,000 times by default or 10,000 times on request. The deterministic seed depends on the instrument and reference date. Each draw keeps the observed gap and intraday high, low and closing returns together. The median and 10th and 90th percentiles describe this empirical distribution. More draws do not generate new evidence.

## Rule and scoring

The long-only simulation ignores openings beyond the absolute gap limit. Fills occur at the open. A bar hitting both limits counts as a stop. Otherwise the first applicable limit wins, with remaining positions closed at that day's close. Returns subtract the user-entered round-trip percentage. Real fills, fees, taxes, slippage, price limits, dividends and corporate actions can differ. The strategy has no brokerage connection.

The eligibility screen requires at least 50% of draws filled, at least 50% profitable fills, more than 0.10% mean net return, and capacity for a whole unit. A separate walk-forward check evaluates the prior 60 origins with the original nearest observations, avoiding random resampling. The same fill, win and mean-return thresholds select test signals. At least 10 qualifying fills and positive mean return are required. Missing current feeds or substantially dated reference prices block a new setup. These cutoffs are illustrative and have no guarantee of profit.

The scorecard evaluates the unconditional gap forecast, including sessions skipped by the trading rule. It compares average absolute error in percentage points with an unchanged opening price. Historical direction matches and percentile-band coverage are diagnostics. Intelligence evaluates separate closing-price models over 1, 5 and 20 sessions. The two screens answer different questions.

## Matched comparison

[Read the matched audit](PAIRED-AUDIT.md) · [Inspect the matched rows](paired-audit.csv)

The same-date comparison in Opening Lab uses the intersection of the two historical audits. Only 3,492 stock sessions have matches in both samples. The overnight estimate has a slightly lower observed error. The central 90% range of 10,000 resampled differences includes zero, so a reliable advantage has not been established. Use `node audit-paired.mjs` after refreshing both component audits.

## Overnight comparison

[Read the overnight audit](OVERNIGHT-AUDIT.md) · [Download the matched observations](overnight-audit.csv)

The overnight estimate is separate from the simulation. For the Indian close on day D, the corresponding US market close usually comes later. The app waits until 22:00 UTC on D, or 03:30 IST the next day, and requires a matching S&P 500 daily bar. It never uses a later date to fill a missing US close. A linear regression uses 252 prior matched returns and opening gaps. The panel's historical tests use each prediction only after all earlier training outcomes were available.

Use `node audit-overnight.mjs` to rerun the retrospective comparison. Use `node audit-overnight.mjs --update` to replace the snapshot with newly fetched US data. Schedules can change for holidays and special sessions. [NYSE trading hours](https://www.nyse.com/markets/hours-calendars) and [NSE trading hours](https://www.nseindia.in/static/market-data/market-timings) provide exchange schedules.

## Data and privacy

Daily bars are admitted from 16:00 IST to reduce partial-bar leakage. A current reported open, when available, is labelled as an observation. Replays mask the next outcome until reveal. Data can be delayed, revised, missing or thin. Price histories are from Yahoo Finance. The opening basket is RELIANCE, TCS, HDFCBANK, INFY, ICICIBANK, SBIN, ITC, WIPRO, BHARTIARTL, MARUTI, AXISBANK and LT.

The hosted site is owner-private. Journal data, guest trades and saved forecasts stay in browser storage on that origin. Browser storage may be cleared and does not synchronise across devices. The local edition supports optional local SQLite profiles separately. Download a journal backup before changing devices. The JSON backup covers journal trades and opening plans. It excludes the separate simulator account, price alerts and Intelligence forecast history. The backup contains unencrypted financial information.

Marketroom never asks for your broker password. Do not put passwords, API keys or account identifiers in trade notes.

## Journal

Use the CSV template under Import trades from CSV. Enter ISO dates, positive whole-share quantities, INR prices, total fees and optional protective levels. Leave both exit fields empty while a position is open. A closed position records net P&L as quantity × (exit − entry) − fees. Partial exits can be entered as separate rows with apportioned costs. Invalid batches do not write any entries. Identical rows are skipped. Use different notes to distinguish identical fills.

The journal's chart uses cumulative closed P&L. The drawdown is measured from the previous peak of that curve. The risk multiple is net P&L divided by quantity × (entry − stop) + fees. Open positions use the latest available mark and display its timestamp. The chart overlay averages entries for open records across books. A single position can display stop and target levels. These are annotations. Alerts require the app to be visible and quotes to be recent. No alert or protective level submits an order.

## Verification

Run the local app on port 5190. Use Node 24 and Chrome.

- `node opening.test.mjs` checks date cutoffs, no future observations, gap exclusions, the stop-first rule, the 10,000-row download, simulation replay, the stock scan, alert creation and cancellation, journal arithmetic, backup restoration and a forced data outage.
- `node prediction.test.mjs` checks all forecast horizons, stored estimates, stock search and the sensitivity grid.
- `node import.test.mjs` checks CSV validation, duplicates, fees and chart integration.
- `node terminal.test.mjs` uses a temporary local account database.
- `node release.test.mjs` checks 16 pages at 12 viewport widths. `node refresh.test.mjs` exercises an old quote followed by two fresh marks over two 15-second refresh cycles.
- `node test-hosted.mjs` exercises the packaged Worker on a temporary loopback server. Build the hosted checkout first.

The hosted checkout is under `sites/marketroom`. The preparation script copies selected project sources only. It excludes local databases, cookies, test screenshots, Git configuration and credentials. Refresh the hosted sources with `node prepare-hosted.mjs` and build in that checkout with `npm run build`. The checked-in daily and intraday fallback data are dated snapshots. Refresh them with `node snapshot.mjs` and `node intraday-cache.mjs` against the local server after market close.
