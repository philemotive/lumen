// Two passes over the same six commands. The first is a guided typing run.
// Only retrieval on the return trip changes a card's memory schedule.
'use strict';
const TideDrift = (() => {
  const text = (c) =>
    relayKeys(c)
      .replace(/<C-(.)>/g, 'C-$1 ')
      .replace(/<Space>/g, 'Space')
      .trim();
  const valid = (c) => c && text(c).length && text(c).length <= 52 && !/[\n\t]/.test(text(c));
  function start(o) {
    const C = gmState(),
      pool = gmLevelPool(null).filter(valid);
    const allowed = (c) => valid(c) && !(C.noask || {})[c.id];
    const decks = TideLab.voices.map((x) => x[0]);
    const choices = decks.map((d) => pool.filter((c) => c.deck === d));
    const fallback = decks.map((d) => gmPath(d).find(allowed));
    if (fallback.some((c, i) => !c && !choices[i].length)) return false;
    let add;
    if (!gmDayBlock()) {
      add = C.pending.map(gmCard).find(allowed);
      if (!add && gmNewRoom()) add = gmNextNew(6).find(allowed);
      if (add) gmRunAddCards(null, [add]);
    }
    const route = choices.map((cards, i) => {
      const due = cards.filter((c) => gmReady(c) >= 1);
      const group = due.length ? due : cards;
      const c =
        add?.deck === decks[i]
          ? add
          : cards.find((c) => C.relayRead?.[c.id]) || group[gmPickW(group, gmCardWeight)] || fallback[i];
      return { id: c.id, preview: !C.intro.includes(c.id) };
    });
    o.drift = { route, round: 0, index: 0, combo: 0, best: 0, right: 0, errors: 0, clean: 0, letters: 0, ms: 0 };
    return true;
  }
  const done = (d) => d.round >= 12;
  const item = (d) => d.route[d.round % 6];
  const target = (d) => text(gmCard(item(d).id));
  function assist(d) {
    if (d.round >= 6 && !done(d) && !item(d).hint && !item(d).miss) {
      item(d).hint = true;
      d.combo = 0;
    }
  }
  function type(o, char, interval, grade, pack) {
    const d = o.drift;
    if (done(d)) return;
    const slot = item(d),
      word = target(d),
      recall = d.round >= 6;
    if (char !== word[d.index]) {
      if (recall) slot.miss = true;
      d.errors++;
      d.combo = 0;
      return 'miss';
    }
    if (d.index && interval > 0 && interval < 2500 && !recall) {
      d.letters++;
      d.ms += interval;
    }
    d.index++;
    d.right++;
    d.combo++;
    d.best = Math.max(d.best, d.combo);
    if (d.index < word.length) return 'swim';
    if (recall) {
      if (!slot.miss && !slot.hint) d.clean++;
      if (!slot.preview && !slot.hint && gmState().intro.includes(slot.id) && !gmState().noask?.[slot.id])
        grade(gmCard(slot.id), !slot.miss);
    }
    d.index = 0;
    d.round++;
    if (done(d)) {
      o.pearls++;
      if (d.clean >= 4) pack('bronze');
      o.driftBest = Math.max(o.driftBest || 0, d.best);
      return 'finish';
    }
    return 'gate';
  }
  return { start, done, item, target, assist, type, text };
})();
