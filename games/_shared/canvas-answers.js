// Keyboard and assistive controls for choices drawn on a game canvas.
// Pointer players keep the game's original hit areas.
window.createCanvasAnswers = function (width, height) {
  const group = document.getElementById('answers');
  group.style.width = width + 'px';
  group.style.height = height + 'px';
  let round = '';
  const metric = outcome => window.KiddoMetrics?.event(round + outcome);

  group.addEventListener('keydown', event => {
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
    if (!step) return;
    const buttons = Array.from(group.children);
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    buttons[(index + step + buttons.length) % buttons.length].focus();
  });
  document.addEventListener('keydown', event => {
    if (event.repeat && ['Enter', ' '].includes(event.key) && event.target instanceof HTMLButtonElement)
      event.preventDefault();
  }, true);

  return {
    enableMenu() {
      const start = document.getElementById('start-btn');
      start.textContent = '▶ START';
      start.disabled = false;
      for (const mode of document.querySelectorAll('#title [data-mode]')) mode.disabled = false;
    },
    layout(x, y, scale) {
      group.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    },
    show(mode, number, prompt, choices, choose) {
      const keepFocus = group.contains(document.activeElement);
      round = 'answer-v1.' + mode + '.r' + number + '.';
      group.setAttribute('aria-label', prompt);
      const buttons = choices.map(({label, x, y, w, h}, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', label);
        Object.assign(button.style, {left: x+'px', top: y+'px', width: w+'px', height: h+'px'});
        button.addEventListener('click', () => choose(index));
        return button;
      });
      group.replaceChildren(...buttons);
      group.hidden = false;
      if (keepFocus) buttons[0].focus();
      metric('enter');
    },
    focus() { group.firstElementChild?.focus(); },
    hide() { group.hidden = true; },
    attempt(correct, source) {
      metric(source);
      metric(correct ? 'hit' : 'miss');
      if (correct) metric('solve');
    },
    exhausted() { metric('out-of-tries'); }
  };
};
