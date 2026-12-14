// One choice before the next prompt. The scheduler owns eligibility, including
// subject coverage, recent cards, forced rematches and guardian steps.
'use strict';
const LumenTactics = (() => {
  const spent = foe => foe.tacticUsed || foe.pack?.tacticUsed || foe.tactic;

  // Rank by the player's history, never by the spelling or length of the answer.
  function reason(m, due) {
    if (m?.lrn?.miss) return 'Missed';
    if (m?.lastCue) return 'Guided';
    if (m && !m.lrn && due >= 1.5) return 'Overdue';
    if (m?.l) return 'Past miss';
    if (!m) return 'First recall';
    if (due < 1) return 'Practice';
    return m.lrn ? 'Learning' : 'Review';
  }
  const priority = ['Missed', 'Guided', 'Overdue', 'Past miss', 'First recall', 'Learning', 'Review', 'Practice'];

  // Only call on the final weighted draw, after all mandatory picks. The IDs
  // stay in the save. Show only deck and reason until the player commits.
  function offer(foe, candidates, { needsTeach, ready, memory }) {
    if (!foe.answers?.length || spent(foe) || foe.choice) return null;
    const ranked = candidates.map(c => ({ c, due: ready(c) }));
    const scheduled = ranked.some(x => x.due >= 1);
    const eligible = ranked.filter(x => (!scheduled || x.due >= 1) && !needsTeach(x.c));
    if (!eligible.length) return null;
    for (const x of eligible) x.reason = reason(memory(x.c.id), x.due);
    eligible.sort((a, b) => priority.indexOf(a.reason) - priority.indexOf(b.reason) || b.due - a.due);
    const hunt = eligible[0];
    // Small starter decks often leave just one legal target. Both stances
    // still work on it without pulling a different subject out of cooldown.
    const brace = eligible.find(x => x.c.deck !== hunt.c.deck) || hunt;
    const target = ({ c, reason }) => ({ id: c.id, deck: c.deck, reason });
    return { brace: target(brace), hunt: target(hunt) };
  }

  function choose(foe, kind, all) {
    if (!foe.choice || spent(foe) || (kind !== 'brace' && kind !== 'hunt')) return null;
    const target = foe.choice[kind];
    delete foe.choice;
    // A card can be paused between saving the offer and resuming the dive.
    const card = all.find(c => c.id === target?.id && c.deck === target.deck);
    if (!card) return null;
    foe.tacticUsed = true;
    if (foe.pack) foe.pack.tacticUsed = true;
    foe.tactic = { id: card.id, kind };
    return card;
  }

  // Consume on the first attempt, before saving the strike or correction.
  // The caller handles damage, healing, the wallet and the usual grade.
  function resolve(foe, id, result, run) {
    const effect = { block: false, light: 0, pearls: 0 };
    const tactic = foe.tactic;
    if (!tactic || tactic.id !== id || !['clean', 'helped', 'wrong', 'reveal'].includes(result)) return effect;
    delete foe.tactic;
    if (tactic.kind === 'brace' && result === 'wrong') effect.block = true;
    if (tactic.kind === 'hunt' && result === 'clean') {
      effect.light = Math.max(0, Math.min(2, run.max - run.light));
      if (!effect.light) effect.pearls = 1;
    }
    return effect;
  }

  return { offer, choose, resolve };
})();
