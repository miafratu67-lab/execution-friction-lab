import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate as market, synthetic, parseCsv} from './model.js';

test('historical CSV validates input and market signals predate execution', () => {
  const bars=synthetic();
  const csv=['date,close',...bars.map(r=>r.date+','+r.close)].join('\n');
  assert.deepEqual(parseCsv(csv),bars);
  assert.throws(()=>parseCsv(csv.replace('2024-01-01','2024-02-30')),/Invalid date/);
  assert.throws(()=>parseCsv(csv.replace('2024-01-02','2024-01-01')),/ascending/);
  const p={fast:8,slow:26,fee:8,slippage:12,lag:1};
  const base=market(bars,p);
  assert.equal(base.start,252);
  assert(base.trace.every(r=>r.signalDate<r.date));
  assert(base.net < market(bars,{...p,fee:0,slippage:0}).net);
  assert.throws(()=>market(bars,{...p,lag:0}),/lookback|window/);
});
