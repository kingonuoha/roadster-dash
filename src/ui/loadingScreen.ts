export function initLoadingScreen(): void {
  const fill = document.getElementById('loading-fill');
  const pct = document.getElementById('loading-pct');
  const stage = document.getElementById('loading-stage');
  const screen = document.getElementById('loading');
  if (!fill || !pct || !screen) return;

  const bar = fill.parentElement;
  const pips = Array.from(screen.querySelectorAll<HTMLElement>('.ls-pip'));
  const start = performance.now();
  let target = 0;
  let shown = 0;
  let files = 0;
  let done = false;
  let lastStageText = '';
  let lastStageIdx = -1;

  const stages = [
    'BOOTING RENDER PIPELINE',
    'COMPILING HIGHWAY SPLINES',
    'CALIBRATING BOOSTER & FLEET',
    'WARMING SHOWROOM SHADERS',
    'LAUNCH PAD ARMED // ONLINE',
  ];

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const res = entry as PerformanceResourceTiming;
        if (/script|link|other|fetch/.test(res.initiatorType)) {
          files++;
        }
      }
    }).observe({ type: 'resource', buffered: true });
  } catch {
    // Fallback to time-based smoothing if PerformanceObserver is unavailable
  }

  const paint = (progress: number): void => {
    fill.style.transform = `scaleX(${progress.toFixed(3)})`;
    const percent = Math.round(progress * 100);
    pct.textContent = `${percent}%`;
    bar?.setAttribute('aria-valuenow', String(percent));

    const stageIdx =
      percent >= 98 ? 4 : percent >= 76 ? 3 : percent >= 48 ? 2 : percent >= 22 ? 1 : 0;
    if (stageIdx !== lastStageIdx) {
      lastStageIdx = stageIdx;
      const msg = stages[stageIdx];
      if (stage && msg !== lastStageText) {
        lastStageText = msg;
        stage.textContent = msg;
      }
      pips.forEach((pip, idx) => {
        pip.classList.toggle('lit', idx <= Math.min(3, stageIdx));
        pip.classList.toggle('ready', stageIdx >= 4);
      });
    }
  };

  const tick = (now: number): void => {
    const elapsed = (now - start) / 1000;
    const goal = Math.max(
      target,
      0.88 * (1 - Math.exp(-elapsed / 0.85)),
      Math.min(0.88, files * 0.04)
    );
    shown = Math.max(shown, shown + (goal - shown) * (done ? 0.65 : 0.22));
    if (done && 1 - shown < 0.02) shown = 1;
    paint(shown);
    if (shown < 1) requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);

  window.__loading = (progress: number) => {
    target = Math.max(target, progress);
  };

  window.__loadingDone = (hide: () => void) => {
    target = 1;
    done = true;
    shown = 1;
    paint(1);
    screen.classList.add('done');
    setTimeout(hide, 150);
  };
}
