export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const fields = line => line.split(/[,;]/).map(value => value.trim().replace(/^"|"$/g, ""));
  const header = fields(lines.shift()).map(value => value.toLowerCase().replace(/^\uFEFF/, ""));
  const dateColumn = header.indexOf("date");
  const closeColumn = header.indexOf("close");
  if (dateColumn < 0 || closeColumn < 0) throw Error("CSV requires date and close columns.");
  const bars = lines.filter(line => line.trim()).map((line, index) => {
    const row = fields(line);
    const date = row[dateColumn];
    const close = Number(row[closeColumn]);
    const timestamp = Date.parse(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp)
        || new Date(timestamp).toISOString().slice(0, 10) !== date
        || !Number.isFinite(close) || close <= 0) throw Error("Invalid date or price on line " + (index + 2) + ".");
    return {date, close};
  });
  if (bars.length < 80 || bars.length > 10000) throw Error("Use 80–10,000 daily observations.");
  for (let index = 1; index < bars.length; index++) {
    if (bars[index].date <= bars[index - 1].date) throw Error("Sort by ascending date and remove duplicate dates.");
  }
  return bars;
}

export function synthetic(seed = 13) {
  let state = seed >>> 0;
  let price = 100;
  return Array.from({length: 360}, (_, i) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const regime = [0.0022, -0.0027, 0.003, -0.0012, 0.002][Math.floor(i / 72)];
    price *= Math.exp(regime + (state / 2 ** 32 - 0.5) * 0.045);
    return {date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10), close: price};
  });
}

export function simulate(bars, {fast, slow, fee, slippage, lag}) {
  if (!(fast < slow && slow < bars.length && lag >= 1)) throw Error("Fast window must be shorter than slow window.");
  const cumulative = [0];
  for (const bar of bars) cumulative.push(cumulative.at(-1) + bar.close);
  const signal = (index, window) => (cumulative[index + 1] - cumulative[index + 1 - window]) / window;
  const start = Math.max(slow - 1 + lag, Math.floor(bars.length * 7 / 10));
  if (start >= bars.length - 1) throw Error("Use a shorter lookback or execution delay.");
  const unitCost = (fee + slippage) / 10000;
  let equity = 1;
  let peak = 1;
  let position = 0;
  let fills = 0;
  let maxDrawdown = 0;
  const trace = [];
  for (let index = start; index < bars.length; index++) {
    const bar = bars[index];
    if (position) equity *= bar.close / bars[index - 1].close;
    const known = index - lag;
    const target = Number(signal(known, fast) > signal(known, slow));
    if (target !== position) {
      fills++;
      equity *= 1 - unitCost;
      position = target;
    }
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, 1 - equity / peak);
    trace.push({...bar, equity, benchmark: (1 - unitCost) * bar.close / bars[start].close,
      position, signalDate: bars[known].date});
  }
  return {trace, fills, maxDrawdown, net: equity - 1, start};
}
