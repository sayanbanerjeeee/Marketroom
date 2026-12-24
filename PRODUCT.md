# Marketroom

Marketroom combines Indian market research, historical tests, paper exercises and a trade journal. It is a learning and portfolio project. There is no order routing or broker sign-in.

## Explore the app

- **Markets** displays intraday quotes with timestamps, overlays, technical measures and saved drawing tools.
- **Opening Lab** compares 10,000 historical stock sessions, samples 1,000 or 10,000 paths from 250 matches, trains a neural network, tests an overnight estimate and records forecasts.
- **Trade journal** tracks recorded positions, fees, net outcomes, stops, calendar statistics and forecast performance. CSV imports and JSON backups use the browser.
- **Intelligence** compares closing-price models over matched historical intervals. Save estimates before the outcome and review them later.
- **Trader desk** includes the equity directory, filings, analysis, alerts, rebalancing and cost lots.
- **Strategy lab** backtests trading rules against a benchmark. **Options** explores index option contracts. **Wealth** covers scenarios and personal records.
- **Paper trading**, **Replay**, **Event replay**, **Daily arena**, **Risk calculator**, **Market pulse** and **Learn** provide practice and context.

## Engineering

The front end uses JavaScript modules, Vite, CSS, SVG, Canvas, Three.js and Lucide. Hash routes keep each tool directly linkable. The local Node 24 server normalises data from external providers and serves local account profiles from SQLite. The hosted edition uses a private Worker and browser-local records. Test accounts use a separate temporary database.

The server never places orders. Quotes and public disclosures may be stale, revised or unavailable. The offline page combines simulated price charts and trading with dated reference data for the opening study. When current data cannot be obtained, the app identifies cached prices and unavailable fields. A stock appearing in the directory does not imply uninterrupted market coverage.

## Reproduce the research

See [Opening Lab](OPENING-LAB.md) for assumptions and [the same-date comparison](PAIRED-AUDIT.md) for performance. The measured error difference is small and uncertain. Historical tests cannot establish future profitability.
