# Execution Friction Lab

Open `Open-Lab.html` in a current desktop browser. To serve the modular source instead, run `python3 -m http.server 8080` in this folder and open `http://localhost:8080`.

## Experiment

Raise fees with all other parameters fixed. For an episode with fills, net strategy equity should fall.

A long-or-cash crossover uses data available at least one close before execution. Equity earns the previous position’s close-to-close return. Position changes incur fee plus slippage at the execution close. The initial 70% is excluded from reported results, subject to lookback warm-up. Buy-and-hold pays one entry cost. Ending positions are marked to market without forced liquidation.

Default prices are synthetic. Import adjusted daily closes for a historical experiment. Manual retuning can overfit the evaluation slice. Fixed costs approximate execution, omitting the order book, market impact, spreads that change over time and taxes. There is no order placement.

## Architecture

```mermaid
flowchart LR
  Settings --> Model
  Model --> Readouts
  Model --> Charts
  Model --> Export["CSV export"]
  Settings --> Storage["Local preferences"]
```

- `model.js` implements the deterministic simulation or replay.
- `app.js` maps controls to model inputs and model output to the experiment’s plots and metrics.
- `lab.js` supplies Canvas plot coordinates, local preference persistence, play controls where relevant and CSV export.
- `index.html` and `style.css` provide the modular interface. `Open-Lab.html` is the standalone release.
- No runtime dependencies, packages, external visual assets or API keys are needed. Market CSVs remain in memory and should have columns `date` and `close`, ascending ISO dates and at least 80 rows. Adjust prices before importing when appropriate.

## Verification

Raise fees with all other parameters fixed. For an episode with fills, net strategy equity should fall. Run `node --test` using Node.js 22 or newer to check model invariants. CSV results are data produced by the current run, and local storage saves only numerical settings where the browser grants access.

## Research foundations

[ABIDES](https://github.com/abides-sim/abides) · [HftBacktest](https://github.com/nkaz001/hftbacktest) · [Byrd et al., 2019](https://arxiv.org/abs/1904.12066)

The project uses original JavaScript and attributes upstream research and implementation ideas. It does not redistribute upstream source.

## Roadmap

Add a fixed multi-period evaluation protocol and compare bars with permitted quote-and-trade data.
