// Motion for the home page. Everything here is an extra: with JavaScript off,
// or with "reduce motion" on, the page looks finished and stands still.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Run a function each time an element scrolls into view.
function whenSeen(element, enter, { once = true, threshold = 0.35 } = {}) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    enter();
    if (once) observer.disconnect();
  }, { threshold });
  observer.observe(element);
}

// ── The 28-day ruler: always show the cycle we are in ──
(() => {
  const DAY = 86400000;
  const KNOWN_START = Date.UTC(2026, 11, 24); // an AIRAC effective date
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cycle = KNOWN_START + Math.floor((today - KNOWN_START) / DAY / 28) * 28 * DAY;
  const start = cycle - 28 * DAY;
  const ruler = document.querySelector('.ruler');
  const format = (time, month) =>
    new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month, timeZone: 'UTC' });

  ruler.querySelectorAll('.ruler-dates span').forEach((label, i) => {
    label.textContent = format(start + i * 28 * DAY, 'short');
  });
  const passed = (today - start) / DAY;
  ruler.querySelectorAll('rect').forEach((tick, day) => {
    tick.style.setProperty('--day', day);
    if (day % 28 && day <= passed) tick.classList.add('passed');
  });
  ruler.querySelector('figcaption').textContent =
    `One tick a day, bright up to today. On the long ones, new aviation data takes effect. The next is ${format(cycle + 28 * DAY, 'long')}.`;

  if (calm.matches) return;
  ruler.classList.add('ruler-waiting');
  whenSeen(ruler, () => ruler.classList.replace('ruler-waiting', 'ruler-drawing'));
})();

// ── Headings and the poem rise into place ──
if (!calm.matches) {
  document.querySelectorAll('.section-title').forEach((title) => {
    title.classList.add('rise');
    whenSeen(title, () => title.classList.add('risen'));
  });
  const stanza = document.querySelector('.stanza');
  stanza.querySelectorAll('.stanza-line').forEach((line, i) => {
    line.classList.add('rise', 'rise-slow');
    line.style.setProperty('--order', i);
  });
  whenSeen(stanza, () => stanza.querySelectorAll('.rise').forEach((line) => line.classList.add('risen')));
}

// ── SENTINEL: a weather front crosses the 748 dots; a tap sends a ripple ──
(() => {
  const COLUMNS = 34;
  const ROWS = 22;
  const FRONT_SECONDS = 4.5;
  const RIPPLE_SECONDS = 1.8;
  const picture = document.querySelector('.dots-svg');
  const caption = document.querySelector('.dots .dots-caption');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context || calm.matches) return;

  canvas.className = 'dots-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  picture.classList.add('dots-replaced');
  picture.after(canvas);
  caption.textContent += ' Tap them.';

  let front = -Infinity; // when the current front started, in seconds
  let ripples = [];
  let running = false;

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.width * ROWS / COLUMNS);
    draw(performance.now() / 1000);
  }

  function draw(time) {
    const cell = canvas.width / COLUMNS;
    const age = time - front;
    const frontAt = age < FRONT_SECONDS ? -10 + (age / FRONT_SECONDS) * (COLUMNS + 20) : null;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLUMNS; x++) {
        let lift = 0;
        if (frontAt !== null) {
          const bend = 3.5 * Math.sin(y * 0.33 + age * 0.9) + 1.5 * Math.sin(y * 0.8 - age);
          lift = Math.exp(-(((x + bend - frontAt) / 3) ** 2));
        }
        for (const ripple of ripples) {
          const t = time - ripple.start;
          const distance = Math.hypot(x - ripple.x, y - ripple.y) - t * 15;
          lift = Math.max(lift, Math.exp(-((distance / 1.7) ** 2)) * (1 - t / RIPPLE_SECONDS));
        }
        // Yellow #F5A800 at rest, towards white as the weather passes
        context.fillStyle = `rgb(${245 + 10 * lift}, ${168 + 87 * lift}, ${235 * lift})`;
        context.beginPath();
        context.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * (0.29 + 0.17 * lift), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function frame(now) {
    const time = now / 1000;
    ripples = ripples.filter((ripple) => time - ripple.start < RIPPLE_SECONDS);
    draw(time);
    running = ripples.length > 0 || time - front < FRONT_SECONDS;
    if (running) requestAnimationFrame(frame);
  }
  function play() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect();
    ripples = [...ripples.slice(-4), {
      x: ((event.clientX - box.left) / box.width) * COLUMNS - 0.5,
      y: ((event.clientY - box.top) / box.height) * ROWS - 0.5,
      start: performance.now() / 1000,
    }];
    play();
  });
  whenSeen(canvas, () => {
    if (performance.now() / 1000 - front < FRONT_SECONDS) return;
    front = performance.now() / 1000;
    play();
  }, { once: false });
  new ResizeObserver(resize).observe(canvas);
})();
