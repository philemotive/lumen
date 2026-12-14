// The fight as a battle out of a handheld game: the lines in the message box, when each one
// starts typing, how a health bar is coloured and what a net says while it wobbles.
// Pure rules; 65-lumen.js draws them. Nothing here ever looks at the answer.
'use strict';
const LumenEncounter = (() => {
  const CHAR_MS = 28, HOLD_MS = 650, VS_MS = 1150, TAIL_MS = 250;

  // the lines that open a fresh fight
  function intro({ name, wild, boss, pack, partner, note, rival }) {
    const lines = [];
    if (rival) {
      // a trainer battle: the challenge, then each creature is sent out
      if ((pack?.n || 1) === 1) lines.push(rival + ' wants to fight!');
      if (note) lines.push(note);
      lines.push(rival + ' sends out ' + name + '!');
      if (partner) lines.push('Go, ' + partner + '!');
      return lines;
    }
    if (wild) lines.push('A wild ' + wild + ' appeared!');
    else if (boss) lines.push('Guardian ' + name.replace(/^the /i, '') + ' blocks the way!');
    else if (pack?.n > 1) lines.push(name + ' swims in from the shoal!');
    else lines.push(name + ' attacks from the dark!');
    if (note) lines.push(note);
    if (partner) lines.push('Go, ' + partner + '!');
    return lines;
  }
  // when each line starts typing, and when the intro hands over to the question (ms after it began)
  function timing(lines, { vs = false, reduced = false } = {}) {
    let t = vs ? (reduced ? 500 : VS_MS) : 0;
    const at = [];
    for (const line of lines) {
      at.push(t);
      t += (reduced ? 0 : line.length * CHAR_MS) + HOLD_MS;
    }
    return { at, end: t + TAIL_MS };
  }
  const typeMs = text => text.length * CHAR_MS;
  // green above half, yellow above a fifth, red below
  const tone = p => (p > 0.5 ? 'high' : p > 0.2 ? 'mid' : 'low');
  // what the box says once the net has stopped wobbling
  const BROKE = ['Oh no! It broke free!', 'Aww! It appeared to be caught! It broke free!', 'Aargh! Almost had it! It broke free!'];
  function netEnd(name, got, wobbles) {
    return got ? 'Gotcha! ' + name + ' was caught!' : BROKE[Math.max(0, Math.min(BROKE.length - 1, wobbles))];
  }
  // the net's timeline: flight, the creature drawn in, the drop, then one beat per wobble
  const NET = { fly: 650, shut: 300, drop: 350, wobble: 850 };
  function netTimes(wobbles) {
    const wob = NET.fly + NET.shut + NET.drop;
    return { shut: NET.fly, wob, beats: Array.from({ length: wobbles }, (_, i) => wob + i * NET.wobble), end: wob + wobbles * NET.wobble + TAIL_MS };
  }

  // ---- moves, type match-ups, critical hits, the faint and the exp lines (pure; nothing here sees an answer)
  // Your partner's moves are named by position in its type's list: the name says nothing about the card.
  const MOVES = [
    ['Pipe Sting', 'Glob Lash', 'Fork Spin', 'Sudo Slam'],
    ['Mode Slash', 'Yank Wave', 'Visual Blink', 'Motion Dash'],
    ['Split Strike', 'Pane Swap', 'Detach Dive', 'Prefix Pulse'],
    ['Ping Dart', 'Route Rush', 'Port Jab', 'Hop Burst'],
    ['Merge Wave', 'Rebase Slash', 'Commit Chop', 'Stash Slam'],
    ['Deref Dart', 'Malloc Coil', 'Free Fall', 'Cast Lash'],
  ];
  // what a creature of a type calls its bite
  const FOE_MOVES = [
    ['Pipe Sting', 'Zombie Touch', 'Fork Bomb'],
    ['Mode Slip', 'Macro Blur', 'Ex Lash'],
    ['Split Bite', 'Detach Snap', 'Pane Crush'],
    ['Packet Storm', 'Ping Flood', 'Timeout'],
    ['Force Push', 'Merge Clash', 'Detach Head'],
    ['Null Strike', 'Dangling Bite', 'Overflow'],
  ];
  // up to four moves from the card families (name -> family) the partner has recalled clean
  function moveSet(sp, cats) {
    const names = MOVES[sp] || MOVES[0];
    return [...new Set(cats)].filter(c => c != null).sort().slice(0, 4).map((cat, i) => ({ cat, name: names[i] }));
  }
  const foeMove = (sp, n = 0) => (FOE_MOVES[sp] || FOE_MOVES[0])[Math.abs(n) % 3];
  const useLine = (who, move) => who + ' used ' + move + '!';
  // 'super' when the attacker's type beats the defender's, 'weak' when it is the other way round
  function effectiveness(att, def, beats) {
    if (att == null || def == null) return null;
    return beats(att, def) ? 'super' : beats(def, att) ? 'weak' : null;
  }
  const EFFECT = { super: "It's super effective!", weak: "It's not very effective..." };
  // a very fast, clean, unaided recall: well under the surge limit
  const CRIT_FRAC = 0.55, CRIT_MULT = 1.5;
  function isCrit({ ms, len, helped = false, cue = false, slack = false }) {
    if (helped || cue) return false;
    return ms <= CRIT_FRAC * (1200 + 150 * len) * (slack ? 1.25 : 1);
  }
  const critDamage = dmg => Math.ceil(dmg * CRIT_MULT);
  const faintLine = (name, wild) => (wild && !/^wild /i.test(name) ? 'Wild ' : '') + name + ' fainted!';
  // the lines after a won battle: exp, then a level, in the message box
  function expLines({ name, got, to, levels }) {
    const out = [];
    if (got > 0) out.push(name + ' gained ' + got + ' EXP!');
    if (levels > 0) out.push(name + ' grew to Lv ' + to + '!');
    return out;
  }
  // the numbers of a bar tick from one value to the next over a short time
  const ticker = (from, to, p) => Math.round(from + (to - from) * Math.max(0, Math.min(1, p)));

  return { CHAR_MS, VS_MS, intro, timing, typeMs, tone, netEnd, netTimes, NET, MOVES, FOE_MOVES, moveSet, foeMove, useLine,
    effectiveness, EFFECT, isCrit, critDamage, CRIT_FRAC, faintLine, expLines, ticker };
})();
if (typeof module === 'object') module.exports = LumenEncounter;
