export const css = name => getComputedStyle(document.body).getPropertyValue('--' + name).trim();
export const fmt = (number, digits = 2) => number == null ? '—' : number.toFixed(digits);

export function plane(canvas, xmax, ymin, ymax, xmin = 0, config = {}) {
  const scale = Math.min(2, devicePixelRatio || 1);
  const {width, height} = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const left = config.unframed ? 0 : 46;
  const top = config.unframed ? 0 : 12;
  const right = width - (config.unframed ? 0 : 15);
  const bottom = height - (config.unframed ? 0 : 26);
  const x = val => left + (val - xmin) / (xmax - xmin || 1) * (right - left);
  const y = val => bottom - (val - ymin) / (ymax - ymin || 1) * (bottom - top);
  if (!config.unframed) {
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = css('muted');
    ctx.strokeStyle = css('line');
    for (let step = 0; step <= 4; step++) {
      const a = xmin + (xmax - xmin) * step / 4;
      const b = ymin + (ymax - ymin) * step / 4;
      ctx.beginPath();
      ctx.moveTo(left, y(b)); ctx.lineTo(right, y(b)); ctx.stroke();
      ctx.fillText(config.yLabels?.[step] ?? String(+b.toFixed(2)), 3, y(b) + 3);
      const label = String(+a.toFixed(2));
      ctx.fillText(label, Math.min(x(a) - 4, width - ctx.measureText(label).width), height - 5);
    }
  }
  function line(values, color, weight = 2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    let previous = false;
    for (const [a, b] of values) {
      if (!Number.isFinite(b)) { previous = false; continue; }
      if (previous) ctx.lineTo(x(a), y(b));
      else ctx.moveTo(x(a), y(b));
      previous = true;
    }
    ctx.stroke();
  }
  return {ctx, width, height, x, y, line};
}

export function saveCsv(rows, file) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const data = [keys.join(','), ...rows.map(row => keys.map(k => row[k] ?? '').join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([data], {type: 'text/csv'}));
  const link = Object.assign(document.createElement('a'), {href: url, download: file});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function setup(config, calculate, render) {
  const fields = document.querySelector('.fields');
  const note = document.querySelector('.error');
  const controls = new Map();
  const key = 'fieldwork.v1.' + config.id;
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch {}
  for (const [id, label, min, max, step, initial, suffix = ''] of config.controls) {
    const input = Object.assign(document.createElement('input'), {
      type: id === 'seed' ? 'number' : 'range', id, min, max, step, value: initial
    });
    const recovered = Number(stored[id]);
    if (Number.isFinite(recovered) && recovered >= min && recovered <= max) input.value = recovered;
    const wrap = Object.assign(document.createElement('div'), {className:'field'});
    const caption = document.createElement('label');
    caption.htmlFor = id;
    caption.textContent = label;
    const output = document.createElement('output');
    output.htmlFor = id;
    caption.append(output);
    wrap.append(caption, input);
    fields.append(wrap);
    controls.set(id, {input, initial, output, suffix});
  }
  let result;
  const state = {step:0};
  const playback = document.querySelector('#play');
  const scrub = document.querySelector('#step');
  let timer;
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    if (playback) playback.textContent = 'Play';
  };
  function draw() {
    if (!result) return;
    if (scrub) {
      scrub.value = state.step;
      document.querySelector('#step-value').value = state.step;
    }
    render(result, state);
  }
  function run() {
    const values = {};
    for (const [id, {input, initial, output, suffix}] of controls) {
      const number = input.valueAsNumber;
      values[id] = Number.isFinite(number) ? Math.max(+input.min, Math.min(+input.max, number)) : initial;
      output.value = values[id] + suffix;
    }
    stop();
    try {
      result = calculate(values);
      note.textContent = '';
      if (scrub) {
        scrub.max = result.frames;
        state.step = config.startAtEnd ? result.frames : 0;
      }
      try { localStorage.setItem(key, JSON.stringify(values)); } catch {}
      draw();
    } catch (error) {
      note.textContent = error.message;
    }
  }
  for (const {input} of controls.values()) input.addEventListener('change', run);
  document.querySelector('#run').addEventListener('click', run);
  document.querySelector('#reset').addEventListener('click', () => {
    for (const {input, initial} of controls.values()) input.value = initial;
    config.reset?.();
    run();
  });
  document.querySelector('#export').addEventListener('click', () => {
    if (result) saveCsv(result.csv, config.id + '-results.csv');
  });
  if (scrub) {
    scrub.addEventListener('input', () => { stop(); state.step = Number(scrub.value); draw(); });
    playback.addEventListener('click', () => {
      if (timer) { stop(); return; }
      if (state.step >= Number(scrub.max)) state.step = 0;
      playback.textContent = 'Pause';
      draw();
      timer = setInterval(() => {
        state.step++;
        draw();
        if (state.step >= Number(scrub.max)) stop();
      }, config.interval ?? 150);
    });
  }
  let frame;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  });
  run();
  return {run, note};
}

export function metrics(values) {
  const parent = document.querySelector('.metrics');
  parent.replaceChildren();
  for (const [label, value] of values) {
    const item = Object.assign(document.createElement('div'), {className:'metric'});
    item.append(Object.assign(document.createElement('b'), {textContent:value}),
      Object.assign(document.createElement('span'), {textContent:label}));
    parent.append(item);
  }
}

export function series(canvas, rows, fields, range, index = i => i, config) {
  const coordinate = rows.map((row, i) => index(i, row));
  const chart = plane(canvas, coordinate.at(-1), range[0], range[1], coordinate[0], config);
  for (const [field, color] of fields) {
    chart.line(rows.map((row, i) => [coordinate[i], row[field]]), css(color));
  }
  return chart;
}
