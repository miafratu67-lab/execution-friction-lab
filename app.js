import {simulate, synthetic, parseCsv} from './model.js';
import {setup, metrics, fmt, series, css} from './lab.js';

const upload = document.querySelector('#csv');
const source = document.querySelector('#data-source');
let bars = synthetic();
let pending = 0;
const lab = setup({
  id:'market', controls:[['fast','Fast window',2,28,1,8,' bars'],['slow','Slow window',10,70,1,26,' bars'],
    ['fee','Fee per fill',0,50,1,8,' bps'],['slippage','Slippage per fill',0,100,1,12,' bps'],
    ['lag','Execution lag',1,5,1,1,' bars']],
  reset() {pending++; bars = synthetic(); upload.value = ''; source.textContent = 'Synthetic prices';}
}, values => {
  const result = simulate(bars,values);
  return {...result,csv:result.trace};
}, result => {
  metrics([['Net return',fmt(100*result.net)+'%'],['Maximum drawdown',fmt(100*result.maxDrawdown)+'%'],['Fills',result.fills]]);
  const prices = result.trace.flatMap(row=>[row.equity,row.benchmark]);
  const min = Math.min(1,...prices);
  const max = Math.max(1,...prices);
  series(document.querySelector('#a'),result.trace,[['equity','accent'],['benchmark','other']],[min*.985,max*1.015]);
  const chart = series(document.querySelector('#b'),result.trace,[['position','accent']],[-.1,1.1],
    undefined,{yLabels:['','Cash','','Long','']});
  for (let i=0;i<result.trace.length;i++) {
    const current = result.trace[i].position;
    const previous = result.trace[i-1]?.position ?? 0;
    if (current !== previous) chart.line([[i,0],[i,1]],css('other'),1);
  }
  document.querySelector('#dates').textContent =
    result.trace[0].date + ' to ' + result.trace.at(-1).date;
});
upload.addEventListener('change', async () => {
  if (!upload.files.length) return;
  const request = ++pending;
  try {
    const file = upload.files[0];
    if (file.size > 2_000_000) throw Error('CSV exceeds 2 MB.');
    const imported = parseCsv(await file.text());
    if (request !== pending) return;
    bars = imported;
    source.textContent = 'Imported CSV · ' + bars.length + ' bars';
    lab.run();
  } catch (error) {
    if (request === pending) lab.note.textContent = error.message;
  }
});
