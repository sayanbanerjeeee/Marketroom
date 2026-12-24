# Marketroom

Marketroom is an Indian equities research app built with JavaScript, Three.js and Node.js. Compare 10,000 historical openings, trace simulated price paths and inspect a trained neural network. Compare forecasts against an unchanged price and follow paper trades through to realised P&L.

[Launch Marketroom](https://marketroom.vercel.app/) · [Opening Lab](https://marketroom.vercel.app/#opening) · [Trade journal](https://marketroom.vercel.app/#journal) · [Forecast audit](PAIRED-AUDIT.md) · [Guide](OPENING-LAB.md)

[![Opening Lab with simulated opening paths and a neural estimate](docs/opening-lab.webp)](https://marketroom.vercel.app/#opening)

## Run locally

Open http://127.0.0.1:5190/ for the full local app. Use Node 24 with npm ci and npm start. The development command is npm run dev -- --port 5190. Run npm run build to regenerate the standalone HTML. Guest workspaces are specific to a browser and origin, so the older port 5187 has separate guest data.

## Workspace

Use Ctrl K or Cmd K to find a tool and / to search stocks. On a chart, select Level and click once, or select Trend line and click twice. Undo removes the most recent drawing for that instrument and range. Trend lines are visible when both anchor bars are in the chart. While placing a drawing, quote requests continue and chart redraws pause.

Select the profile initial to create a separate local account. The local SQLite file is stored under %LOCALAPPDATA%\.marketroom on Windows. MARKETROOM_DIR overrides this location. Guest activity stays in browser storage. Account changes are stored locally on this computer. Reload if another tab changes the same profile. Sessions end after 12 hours or a server restart. The daily historical challenge shares scores and handles among local users. Keep the app bound to loopback. There is no cloud backup or account recovery.

## Research and practice

- Market pulse and Options request NSE data every minute while visible. Institutional flows and exchange closes have separate dates. Options use the selected expiry, reported implied volatility and editable rate. The model assumes zero dividends.
- Intelligence uses a local statistical model and walk-forward tests. Headline tone uses keywords. Model errors and comparisons are historical. No hosted language model is connected.
- Strategy lab compares long-only rules with historical prices. Check the displayed dates, cost assumptions and warm-up history. The latest daily bar can still change. The results are simulations.
- Event replay uses historical NIFTY 50 closes. Online replay and arena use recorded sessions. Paper orders use quoted prices with virtual fills. Wealth projections depend on user assumptions. Tracked fund NAVs are snapshots from MFAPI or manual entries.
- Run node terminal.test.mjs after a build for an isolated account and challenge test. Run node workspace.test.mjs with the development server and internet access for drawings, indicators, navigation, fund lookup and historical replay.

## Data

The home page and Markets read Yahoo Finance chart data through a local Vite plugin. Data may be delayed or unavailable. Intraday requests poll every 15 seconds while visible. Multi-day requests are cached for 45 seconds. Source times use IST. SENSEX was delayed by roughly 15 minutes during testing. The 1D change uses yesterday’s close, longer ranges use the first available open. Verify prices before trading. This is a local educational app with no brokerage connection.

Marketroom.html includes the dated stock directory and runs offline with simulated charts. In the standalone file, market replay and paper trading use simulated prices. Paper fills exclude slippage, charges and tax. Quiz results, watchlist, orders and the last 80 portfolio steps are saved in browser storage for guests. Click the coin to spin, or pause animation using its control. Devices without WebGL show a static fallback.

Run npm test against the development server or set OFFLINE=1 for the standalone file. Tests use Chrome, Python and the installed Codex technical-analysis and position-sizing skills. Based on Shubham Kumar’s India Trading Skills at b62336d657b560c6c2419db036004aab28b60702 under the accompanying MIT license. https://github.com/Shubhamkumartrichy/claude-trading-skills-india

## Trader desk

Open /#desk on the local server. Adapted from Jake Schincariol's MIT-licensed trader-skill at 5189e79b9a480755a3733ac9713f5353981dbe18. See Trader-Skill-LICENSE.txt. The US scripts are kept separately in the ignored review clone. Marketroom runs the India-specific implementation without any brokerage or SEC credentials.

- The equity directory uses dated exchange closes. Analyse this page fetches intraday quotes for up to 30 securities with a 30-second refresh. Net profit growth requires consecutive quarters, the same currency and a positive prior profit. The disclosed quarter may be old. Results are sourced from Yahoo Finance. Missing fields remain unavailable.
- Company research retrieves Google News India search results, 90 days of NSE corporate announcements and available NSE insider reports. Large deals covers NSE bulk and block data across symbols. These are dated disclosures, not a politician tracker. Research responses are cached for five minutes.
- Alerts compare Yahoo quotes while a page is visible. Triggered alerts remain in the local list until removed or rearmed. No external messages or background scheduler.
- Rebalance uses the current virtual account as its budget. Import two columns as in sample-weights.csv, using relative weights from a fund factsheet or a manual basket. Unsupported symbols are rejected and no holdings are inferred. This does not automatically retrieve Indian fund portfolios. Blocked and untracked holdings are preserved. Targets are capped and redistributed. Whole shares round down, leaving residual cash. Sell proposals come first. Recalculate after each approved order.
- All paper orders now require explicit ticket confirmation. Initial examples are a 10% reserve, 25% position cap, ₹25,000 per order limit and five percentage point rebalance band. Adjust these in Rebalance. Limits are local and do not affect broker accounts.
- Cost lots replay the simulated order history using FIFO. Average-cost reporting remains available on the paper trading page. There is no Indian or US tax computation.

Run node desk.test.mjs while the server is running for online integration and allocation tests. Source endpoints may change and feeds can be unavailable. Browser tests use temporary profiles and paper orders only.


### Equity directory

The stock list comes from the NSE equity and SME CSVs and Dhan’s detailed scrip master, supplemented by equity records from the BSE close file. Exchange bhavcopies supply the dated close, prior close and volume. Records without a price remain searchable. BSE code is the fallback key where ISIN is missing. Separate BSE symbols end in .BO. A listing in the directory does not guarantee that a security trades today or that Yahoo provides charts or research. The site does not automatically download thousands of intraday charts. Use Analyse this page to load RSI and quarterly figures for the current results page. NSE-only filings remain tied to their NSE symbol.

Run npm run stocks for a fresh snapshot, then npm run build to refresh the standalone file. Development, start and build also check the directory date on launch. Synchronisation retains the previous snapshot if downloads fail and keeps historical index positions for saved watchlists. An open tab does not automatically refresh the directory at midnight. Online paper accounts fetch quotes on entry, selection and refresh. Unavailable quotes block new orders. The offline edition uses a labelled ₹100 example for stocks without a closing price. Existing paper balances and stock prices persist.

Use node directory.test.mjs to verify search, venue routing, price charts and paper account migration. Set OFFLINE=1 to check the standalone file.


## Vercel production

The public app at https://marketroom.vercel.app serves the hosted edition. It uses browser storage on that origin. Use the journal backup and restore controls to transfer records. Local SQLite profiles stay on the local server.

Run `node prepare-hosted.mjs`, `npm --prefix sites/marketroom ci` and `npm --prefix sites/marketroom run build`. Then run `node prepare-vercel.mjs` from the workspace root. This extracts the static page and the four server endpoints into `deploy/marketroom`. Run `npx vercel deploy --prod` from that directory only. Test production with `node verify-vercel.mjs` from the workspace root.
