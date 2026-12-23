(() => {
  const { CARDS, PUZZLES, runCode, show } = globalThis;
  const $ = id => document.getElementById(id);
  const KEY = 'kod-v2';
  const LIVES = 3;

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const state = { index: 0, tries: 0, card: 0, solved: {}, ...load() };
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  const call = (p, args) => `${p.task}(${args.map(show).join(', ')})`;

  // zwraca pierwszy test, który nie przeszedł (albo null)
  function failure(p, card) {
    for (const t of p.tests) {
      const r = runCode(p.code, p.task, CARDS[card - 1].frag, t.args);
      if (r.error || show(r.value) !== show(t.out)) return { ...t, ...r };
    }
    return null;
  }

  function render() {
    const p = PUZZLES[state.index];
    const fail = state.card ? failure(p, state.card) : null;
    const won = state.card && !fail;
    const lost = !won && state.tries >= LIVES;

    $('title').textContent = `Poziom ${p.level} · zadanie ${state.index + 1}/${PUZZLES.length}${state.solved[state.index] ? ' ✓' : ''}`;
    $('goal').textContent = p.goal;
    $('example').textContent = p.tests.slice(0, 2).map(t => `${call(p, t.args)} → ${show(t.out)}`).join('\n');

    const [before, after] = p.code.split('___');
    const blank = document.createElement('span');
    blank.className = 'blank' + (won ? ' ok' : state.card ? ' bad' : '');
    blank.textContent = state.card ? CARDS[state.card - 1].frag : '?';
    // linie pomocnicze typu "const x = y;" nie są częścią zadania
    $('code').replaceChildren(before, blank, after.replace(/\nconst \w+ = \w+;$/, ''));

    let msg = 'Przyłóż kartę';
    if (won) msg = 'Działa! ' + '★'.repeat(LIVES - state.tries);
    else if (fail) {
      msg = fail.error ? `Nie działa: ${fail.error}.` : `${call(p, fail.args)} dało ${show(fail.value)}, a miało ${show(fail.out)}.`;
      msg += lost ? '\nKoniec prób.' : `\nZostało prób: ${LIVES - state.tries}`;
    }
    $('msg').textContent = msg;

    $('actions').replaceChildren();
    if (won || lost) {
      const b = document.createElement('button');
      b.textContent = won ? 'Następne zadanie' : 'Od nowa';
      b.onclick = () => go(state.index + (won ? 1 : 0));
      $('actions').append(b);
    }

  }

  function scan(card) {
    const p = PUZZLES[state.index];
    const over = state.tries >= LIVES || (state.card && !failure(p, state.card));
    if (over) return;
    state.card = card;
    if (failure(p, card)) state.tries++;
    else state.solved[state.index] = true;
    navigator.vibrate?.(60);
    save();
    render();
  }

  function go(index) {
    Object.assign(state, { index: (index + PUZZLES.length) % PUZZLES.length, tries: 0, card: 0 });
    save();
    render();
  }

  // Tag może otworzyć stronę (?c=kod) albo być czytany wprost na stronie (Chrome, Android).
  function scanCode(text) {
    let code;
    try { code = new URL(text, location.href).searchParams.get('c'); } catch { return; }
    const card = CARDS.find(c => c.code === code);
    if (card) scan(card.n);
  }

  // Skaner włącza się sam, gdy zgoda na NFC już jest. Bez niej Chrome czeka na dotknięcie ekranu.
  let scanning = false, attempt = null;
  async function startScanner(tapped) {
    const status = $('nfc');
    if (!('NDEFReader' in window)) { status.textContent = 'Brak skanera w tej przeglądarce (potrzebny Chrome na Androidzie).'; return; }
    if (scanning) return;
    const askTap = 'DOTKNIJ TUTAJ, aby włączyć skaner NFC';
    if (!tapped) {
      let permission;
      try { permission = (await navigator.permissions.query({ name: 'nfc' })).state; } catch {}
      if (permission !== 'granted') { if (!attempt) status.textContent = askTap; return; }
    }
    attempt?.abort(); // dotknięcie zawsze może ponowić próbę, która utknęła
    const current = attempt = new AbortController();
    status.textContent = 'Włączam skaner NFC…';
    const slow = setTimeout(() => { if (!scanning) status.textContent = askTap; }, 4000);
    try {
      const reader = new NDEFReader();
      reader.onreading = e => e.message.records.forEach(r => scanCode(new TextDecoder().decode(r.data)));
      await reader.scan({ signal: current.signal });
      scanning = true;
      status.textContent = 'Skaner NFC włączony';
    } catch (err) {
      if (current !== attempt) return; // zastąpiona nowszą próbą
      status.textContent = !tapped ? askTap
        : err.name === 'NotAllowedError' ? 'Brak zgody na NFC. Zezwól w ustawieniach strony.'
        : `Nie udało się włączyć skanera (${err.name}). Sprawdź, czy NFC w telefonie jest włączone.`;
    } finally {
      clearTimeout(slow);
    }
  }
  document.addEventListener('click', () => startScanner(true));
  startScanner(false);
  $('prev').onclick = () => go(state.index - 1);
  $('next').onclick = () => go(state.index + 1);
  render();
  if (new URLSearchParams(location.search).has('c')) {
    const url = location.href;
    history.replaceState(null, '', location.pathname);
    scanCode(url);
  }
})();
