/*
 * Lift Lab motion: the report reveal and the unlock sequence.
 * Everything here is an extra. If GSAP is missing, or the person asked their phone for reduced motion,
 * the page works as it always did. Switch it all off in js/config.js with  motion: false.
 */
(function () {
  'use strict';

  const CFG = window.LL_CONFIG || {};
  if (CFG.motion === false) return;

  const gs = window.gsap;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const animated = () => !!gs && !reduce.matches;
  const fmt = (n, d) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ------------------------------------------------------------------ */
  /* Report: the lab scan                                                */
  /* ------------------------------------------------------------------ */

  let reportTl = null;

  function reportParts() {
    return {
      report: $('#report'),
      bmi: $('#bmiNum'),
      flag: $('#bmiFlag'),
      pin: $('#gaugePin'),
      rows: $$('#reportRows tr'),
      bars: $$('#macroBar span'),
    };
  }

  // Stop a running reveal and put the real numbers back, exactly as they were before it started.
  // app.js calls this before it writes new numbers.
  function settle() {
    if (!reportTl) return;
    const finals = reportTl.finals;
    reportTl.kill();
    reportTl = null;
    const p = reportParts();
    if (finals) {
      p.bmi.textContent = finals.bmi;
      p.rows.forEach((row, i) => { if (row.children[1]) row.children[1].textContent = finals.cells[i]; });
      p.pin.style.left = finals.pin;
      p.bars.forEach((bar, i) => { bar.style.flexBasis = finals.bars[i]; });
    }
    for (const el of [p.pin, ...p.bars]) { if (el) el.style.transition = ''; }
    if (gs) gs.set([p.flag, ...p.rows], { clearProps: 'opacity,visibility,transform' });
    const scan = $('.scan-line');
    if (scan) scan.style.opacity = '0';
  }

  function countTo(tl, el, at, duration) {
    if (!el) return;
    const text = el.textContent.trim();
    if (!/^[\d,]+(\.\d+)?$/.test(text)) return; // ranges and words stay as they are
    const end = parseFloat(text.replace(/,/g, ''));
    const decimals = (text.split('.')[1] || '').length;
    const o = { v: 0 };
    el.textContent = fmt(0, decimals);
    tl.to(o, {
      v: end,
      duration,
      ease: 'power2.out',
      onUpdate: () => { el.textContent = fmt(o.v, decimals); },
      onComplete: () => { el.textContent = text; },
    }, at);
  }

  function animateReport() {
    if (!animated()) return;
    const p = reportParts();
    if (!p.report || !p.bmi) return;
    settle();

    let scan = $('.scan-line', p.report);
    if (!scan) {
      scan = document.createElement('i');
      scan.className = 'scan-line';
      scan.setAttribute('aria-hidden', 'true');
      p.report.appendChild(scan);
    }

    const finals = {
      bmi: p.bmi.textContent,
      cells: p.rows.map((row) => (row.children[1] ? row.children[1].textContent : '')),
      pin: p.pin.style.left,
      bars: p.bars.map((b) => b.style.flexBasis),
    };
    const pinTarget = finals.pin;
    const barTargets = finals.bars;
    for (const el of [p.pin, ...p.bars]) el.style.transition = 'none'; // our tween drives these, not the CSS transition

    const tl = gs.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: () => settle(),
    });
    tl.finals = finals;
    reportTl = tl;

    // the scan line sweeps the report top to bottom
    tl.fromTo(scan, { top: '0%', opacity: 0 }, { top: '100%', opacity: 1, duration: 1.05, ease: 'power1.inOut' }, 0)
      .to(scan, { opacity: 0, duration: 0.2 }, '>-0.2');

    countTo(tl, p.bmi, 0.1, 1.3);
    tl.from(p.flag, { scale: 0.5, autoAlpha: 0, duration: 0.55, ease: 'back.out(2.4)' }, 0.75);
    tl.fromTo(p.pin, { left: '0%' }, { left: pinTarget, duration: 1.3 }, 0.15);

    tl.from(p.rows, { autoAlpha: 0, x: -14, duration: 0.45, stagger: 0.06 }, 0.35);
    p.rows.forEach((row, i) => countTo(tl, row.children[1], 0.4 + i * 0.06, 1.0));

    p.bars.forEach((bar, i) => {
      tl.fromTo(bar, { flexBasis: '0%' }, { flexBasis: barTargets[i], duration: 1.1 }, 0.5 + i * 0.12);
    });
  }

  function initReport() {
    const report = $('#report');
    if (!report || !('IntersectionObserver' in window)) return;
    // The first time the report scrolls into view it plays once, even before anyone presses a button.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); animateReport(); }
    }, { threshold: 0.35 });
    io.observe(report);
  }

  /* ------------------------------------------------------------------ */
  /* Plan: the lock opens, then the plan builds itself                   */
  /* ------------------------------------------------------------------ */

  // Plays the padlock opening, then calls done() so the page can swap in the plan.
  function unlock(done) {
    const card = $('.lock-card');
    const shackle = $('.padlock .shackle');
    if (!animated() || !card || !shackle) { done(); return; }
    const reset = () => {
      gs.set([card, shackle, '.padlock'], { clearProps: 'all' });
      done();
    };
    gs.timeline({ onComplete: reset })
      .to(shackle, { y: -7, rotation: -28, svgOrigin: '44 28', duration: 0.35, ease: 'back.out(2)' })
      .to('.padlock', { color: '#c8ff2e', scale: 1.15, duration: 0.25, ease: 'power2.out' }, '<')
      .fromTo(card, { boxShadow: '0 0 0 0 rgba(200,255,46,0)' },
        { boxShadow: '0 0 60px 6px rgba(200,255,46,.3)', duration: 0.3, yoyo: true, repeat: 1 }, '<0.1')
      .to(card, { autoAlpha: 0, y: -16, scale: 0.97, duration: 0.35, ease: 'power2.in' }, '+=0.1');
  }

  function cascade(selector) {
    if (!animated()) return;
    const targets = $$(selector);
    if (!targets.length) return;
    gs.from(targets, {
      autoAlpha: 0,
      y: 18,
      duration: 0.45,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'opacity,visibility,transform',
    });
  }

  function revealPlan() {
    if (!animated()) return;
    gs.from(['#planFor', '.plan-switch', '#dayTabs', '#dayTotal'], {
      autoAlpha: 0,
      y: 14,
      duration: 0.5,
      stagger: 0.07,
      ease: 'power3.out',
      clearProps: 'opacity,visibility,transform',
    });
    cascade('#meals .meal');
  }

  /* ------------------------------------------------------------------ */
  /* Page: sections rise in once as they scroll into view                */
  /* ------------------------------------------------------------------ */

  function initReveal() {
    if (reduce.matches || !('IntersectionObserver' in window)) return;
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  }

  // The green light behind the hero meter leans toward the pointer.
  function initHeroLight() {
    const hero = document.querySelector('.hero');
    const glow = document.querySelector('.hero-glow');
    if (!hero || !glow || reduce.matches || !window.matchMedia('(pointer: fine)').matches) return;
    let raf = 0;
    hero.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * 40;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 30;
        glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
    });
  }

  /* ------------------------------------------------------------------ */

  window.LLMotion = {
    report: animateReport,
    settle,
    unlock,
    revealPlan,
    cascade,
  };

  initReport();
  initReveal();
  initHeroLight();
})();
