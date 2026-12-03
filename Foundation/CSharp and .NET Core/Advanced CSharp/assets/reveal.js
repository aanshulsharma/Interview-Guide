// Click-to-reveal: har click / tap / → / Space pe agli line dikhti hai.
(function () {
  const steps = Array.from(document.querySelectorAll('.step'));
  const bar = document.getElementById('progress');
  const counter = document.getElementById('counter');
  let idx = 0;

  function update() {
    if (bar) bar.style.width = (steps.length ? (idx / steps.length) * 100 : 100) + '%';
    if (counter) counter.textContent = idx + ' / ' + steps.length;
    document.body.classList.toggle('done', idx >= steps.length);
    steps.forEach(s => s.classList.remove('latest'));
    if (idx > 0) steps[idx - 1].classList.add('latest');
  }

  function focusStep(s) {
    const tall = s.getBoundingClientRect().height > window.innerHeight * 0.6;
    s.scrollIntoView({ behavior: 'smooth', block: tall ? 'start' : 'center' });
  }

  function runHook(s) {
    const fn = s.dataset.onshow;
    if (fn && typeof window[fn] === 'function') setTimeout(window[fn], 450);
  }

  function next() {
    if (idx >= steps.length) return;
    const s = steps[idx++];
    s.classList.add('shown');
    update();
    focusStep(s);
    runHook(s);
  }

  function prev() {
    if (idx === 0) return;
    steps[--idx].classList.remove('shown');
    update();
    if (idx > 0) focusStep(steps[idx - 1]); else window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showAll() {
    while (idx < steps.length) steps[idx++].classList.add('shown');
    update();
  }

  function reset() {
    steps.forEach(s => s.classList.remove('shown'));
    idx = 0;
    update();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Interactive cheezon (buttons, links, demo, code, Q&A) pe click karne se agla step nahi khulega
  const noAdvance = 'button, a, input, select, textarea, summary, details, pre, .demo, .toolbar, .no-advance';
  document.addEventListener('click', e => {
    if (e.target.closest(noAdvance)) return;
    if (String(window.getSelection())) return;
    next();
  });

  document.addEventListener('keydown', e => {
    const tag = (document.activeElement || {}).tagName;
    if (['BUTTON', 'INPUT', 'TEXTAREA', 'SUMMARY', 'A'].includes(tag) && (e.key === ' ' || e.key === 'Enter')) return;
    if (['ArrowRight', 'ArrowDown', ' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'Backspace', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
  });

  window.Reveal = { next, prev, showAll, reset };
  update();
})();

// Shared quiz renderer
function renderQuiz(containerId, data) {
  const box = document.getElementById(containerId);
  if (!box) return;
  const scoreEl = document.createElement('p');
  scoreEl.className = 'score';
  let score = 0, answered = 0;
  data.forEach((item, qi) => {
    const d = document.createElement('div');
    d.className = 'quiz-q';
    d.innerHTML = '<b>' + (qi + 1) + '. ' + item.q + '</b>';
    item.o.forEach((opt, oi) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.textContent = opt;
      b.onclick = () => {
        if (d.dataset.done) return;
        d.dataset.done = 1; answered++;
        if (oi === item.a) { b.classList.add('correct'); score++; }
        else { b.classList.add('wrong'); d.querySelectorAll('.opt')[item.a].classList.add('correct'); }
        if (item.why) { const w = document.createElement('div'); w.className = 'box tip'; w.innerHTML = '💡 ' + item.why; d.appendChild(w); }
        scoreEl.textContent = 'Score: ' + score + ' / ' + answered +
          (answered === data.length ? (score === data.length ? ' 🎉 Ekdum perfect! Interview ke liye ready ho.' : ' 👍 Jo galat hue, wo section ek baar phir padh lo.') : '');
      };
      d.appendChild(b);
    });
    box.appendChild(d);
  });
  box.appendChild(scoreEl);
}
