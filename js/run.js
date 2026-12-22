// Uruchamia kod zadania z wstawioną kartą. Używane przez grę i generator.
globalThis.runCode = (code, name, frag, args) => {
  // licznik w każdej pętli, żeby pętla bez końca nie zawiesiła strony
  // until (x) { … } to „aż x”, czyli while (!(x)) { … }
  const src = code.replace('___', () => frag).replace(/\buntil\s*\((.*)\)\s*\{/g, 'while (!($1)) {').replace(/\b(for|while)\b.*\)\s*\{/g, m => m + ' __t();');
  let steps = 0;
  const tick = () => { if (++steps > 2000) throw new Error('loop'); };
  try {
    const fn = new Function('__t', `${src}\nreturn ${name};`)(tick);
    return { value: fn(...structuredClone(args)) };
  } catch (e) {
    return { error: e.message === 'loop' ? 'pętla bez końca' : 'błąd w kodzie' };
  }
};
globalThis.show = v => (v === undefined ? 'nic' : JSON.stringify(v));
