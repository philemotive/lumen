// A practice session owns its results. It never grades, spends a turn or
// changes which questions the saved dive will ask.
'use strict';
const LumenCoach = (() => {
  const LIMIT = 4;

  function answerKeys(card) {
    return [card.keys, ...(card.altKeys || [])].map(k => {
      // Some equivalent mappings (e.g. Vim's D and d$) live in the
      // shared equivalence table instead of the card itself.
      if (card.deck !== 'c' && typeof gmSameKeys === 'function') k = gmSameKeys(k)[0];
      return k.trim().replace(/\s+/g, ' ');
    });
  }

  // Pass active cards in their playable form (including C quiz prompts).
  function start(cards, C, ready = () => 0) {
    const S = C.lumen || {}, run = S.run?.stats, log = S.log?.stats;
    const recent = new Set(run?.miss);
    const previous = new Set([...(log?.miss || []), ...(S.haunt || []), ...(S.run?.echoes || []).map(x => x.id)]);
    const candidates = [];
    for (const card of cards) {
      const { id } = card, m = C.mem?.[id], record = C.cards?.[id];
      const attempts = Math.max(m?.n || 0, record?.[3] || 0);
      if (C.noask?.[id] || !(m || attempts || S.taught?.[id])) continue;

      // gmReady can migrate old saves through gmMem. Only read an existing
      // memory here, and keep the old right/seen counters useful on their own.
      const due = m ? ready(card) : 0;
      const misses = Math.max(m?.l || 0, (record?.[3] || 0) - (record?.[2] || 0));
      const streak = C.sure3?.[id]?.r || 0;
      const sinceLog = m?.t > (S.log?.at || 0);
      const recovered = run?.recovered?.[id] || (!recent.has(id) && !sinceLog && log?.recovered?.[id]);
      let priority, reason, missed = false;
      if (recent.has(id) && !recovered) {
        priority = 8; reason = 'Missed this dive'; missed = true;
      } else if (previous.has(id) && !recovered && !(sinceLog && streak > 0)) {
        priority = 7; reason = 'Missed on a past dive'; missed = true;
      } else if (m?.lrn?.miss && !recovered) {
        priority = 6; reason = 'Missed while learning'; missed = true;
      } else if (m?.lastCue) {
        priority = 5; reason = 'Needed a hint';
      } else if (C.hard?.[id]) {
        priority = 4; reason = 'Marked hard';
      } else if (misses && !recovered && streak < 3 && !C.known?.[id]) {
        priority = 3; reason = misses + (misses === 1 ? ' miss' : ' misses') + ' in ' + attempts;
      } else if (due >= 1) {
        priority = 2; reason = 'Due for review';
      } else if (m?.lrn || !attempts) {
        priority = 1; reason = m?.lrn ? 'Still learning' : 'Recently studied';
      } else {
        priority = 0; reason = 'Warm-up';
      }
      // Break ties by the frequency of mistakes, discounted after clean
      // recalls. A large lifetime miss count alone should never win.
      const weakness = misses / ((attempts + 2) * (1 + streak));
      candidates.push({ card, reason, missed, priority, weakness, due });
    }
    candidates.sort((a, b) => b.priority - a.priority || b.weakness - a.weakness || b.due - a.due);

    // Two different prompts with the same answer would give away the check.
    const items = [], answers = new Set();
    for (const { card, reason, missed } of candidates) {
      const keys = answerKeys(card);
      if (items.some(i => i.card.id === card.id) || keys.some(k => answers.has(k))) continue;
      for (const k of keys) answers.add(k);
      items.push({ card, reason, missed, first: null, check: null });
      if (items.length === LIMIT) break;
    }
    if (!items.length) return null;
    return { items, index: 0, total: items.length === 1 ? 1 : items.length * 2 };
  }

  function turn(s) {
    if (!s || s.index >= s.total) return null;
    const n = s.items.length, recheck = s.index >= n;
    // Finish on the hardest card. Keep at least two other answers between
    // attempts where possible, or one for pairs. A lone card has no retest.
    const shift = recheck && n >= 4 ? 1 : 0;
    return { item: s.items[(s.index + shift) % n], recheck };
  }
  function current(s) {
    const t = turn(s);
    return t && { ...t.item, recheck: t.recheck };
  }
  function answer(s, right, helped = false) {
    const t = turn(s);
    if (!t) return null;
    const result = !right ? 'miss' : helped ? 'helped' : 'clean';
    t.item[t.recheck ? 'check' : 'first'] = result;
    s.index++;
    return result;
  }
  function summary(s) {
    const total = s.items.length;
    const first = s.items.filter(i => i.first === 'clean').length;
    const checked = s.items.filter(i => i.check !== null).length;
    const recalled = s.items.filter(i => i.check === 'clean').length;
    const recovered = s.items.filter(i => i.check === 'clean' && i.first !== 'clean').length;
    const remaining = total - (total === 1 ? first : recalled);
    return { total, first, checked, recalled, recovered, remaining };
  }
  return { start, current, answer, summary };
})();
