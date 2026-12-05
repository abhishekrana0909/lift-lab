/*
 * Hero meter: two sliders (height, weight) drive a live BMI dial and a quick calorie, protein and
 * water estimate. "Get my full report" carries the height and weight down into the real form.
 */
(function () {
  'use strict';

  const L = window.LiftLab;
  const $ = (id) => document.getElementById(id);
  const meter = $('heroMeter');
  if (!L || !meter) return;

  const hIn = $('hmH');
  const wIn = $('hmW');
  const fill = $('dialFill');
  const bmiEl = $('hmBmi');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MIN = 15;
  const MAX = 35;
  const CX = 120;
  const CY = 120;
  const SVG = 'http://www.w3.org/2000/svg';

  // The arc runs 270 degrees, from bottom-left round the top to bottom-right.
  const angle = (bmi) => (135 + 270 * ((bmi - MIN) / (MAX - MIN))) * (Math.PI / 180);
  const at = (a, r) => [CX + r * Math.cos(a), CY + r * Math.sin(a)];

  // Tick marks: one per BMI point, longer at 15/20/25/30/35, plus the Asian cut-offs 18.5 and 23.
  const ticks = $('dialTicks');
  const add = (name, attrs) => {
    const el = document.createElementNS(SVG, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    ticks.appendChild(el);
    return el;
  };
  for (let b = MIN; b <= MAX; b += 1) {
    const major = b % 5 === 0;
    const a = angle(b);
    const [x1, y1] = at(a, 113);
    const [x2, y2] = at(a, major ? 122 : 118);
    add('line', { x1, y1, x2, y2, class: major ? 'major' : '' });
  }
  for (const b of [18.5, 23]) {
    const a = angle(b);
    const [x1, y1] = at(a, 111);
    const [x2, y2] = at(a, 124);
    add('line', { x1, y1, x2, y2, class: 'major' });
    const [tx, ty] = at(a, 86);
    add('text', { x: tx, y: ty + 3 }).textContent = String(b);
  }

  let shown = null;
  let raf = 0;

  function showBmi(target) {
    cancelAnimationFrame(raf);
    if (shown === null || reduce.matches) {
      shown = target;
      bmiEl.textContent = target.toFixed(1);
      return;
    }
    const from = shown;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 450);
      shown = from + (target - from) * (1 - Math.pow(1 - t, 3));
      bmiEl.textContent = shown.toFixed(1);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function track(input) {
    const p = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--p', `${p}%`);
  }

  function update() {
    const height = Number(hIn.value);
    const weight = Number(wIn.value);
    const r = L.analyse({ sex: 'male', age: 25, height, weight, activity: 'moderate', goal: 'lose' });
    $('hmHo').textContent = `${height} cm`;
    $('hmWo').textContent = `${weight} kg`;
    showBmi(r.bmi);
    const t = Math.max(0, Math.min(1, (r.bmi - MIN) / (MAX - MIN)));
    fill.style.strokeDasharray = `${(t * 100).toFixed(2)} 100`;
    const cat = $('hmCat');
    cat.textContent = r.category.label;
    cat.dataset.cat = r.category.key;
    $('hmCal').textContent = r.target.toLocaleString('en-IN');
    $('hmPro').textContent = r.protein;
    $('hmWat').textContent = r.water.toFixed(1);
    track(hIn);
    track(wIn);
  }

  hIn.addEventListener('input', update);
  wIn.addEventListener('input', update);

  // Carry height and weight into the full form; the person still adds age and sex there.
  $('hmGo').addEventListener('click', () => {
    const cm = document.getElementById('hunit-cm');
    const hBox = document.getElementById('heightCm');
    const wBox = document.getElementById('weight');
    if (!hBox || !wBox) return;
    if (cm && !cm.checked) { cm.checked = true; cm.dispatchEvent(new Event('change', { bubbles: true })); }
    hBox.value = hIn.value;
    wBox.value = wIn.value;
    hBox.dispatchEvent(new Event('input', { bubbles: true }));
    wBox.dispatchEvent(new Event('input', { bubbles: true }));
    if (window.LLSteps) window.LLSteps.go(0, { focus: false });
    setTimeout(() => { const age = document.getElementById('age'); if (age && !age.value) age.focus({ preventScroll: true }); }, 700);
  });

  // The arc draws in from zero on first paint.
  fill.style.strokeDasharray = '0 100';
  requestAnimationFrame(() => requestAnimationFrame(update));
})();
