// The fight as a battle out of a handheld game: the lines in the message box, when each one
// starts typing, how a health bar is coloured and what a net says while it wobbles.
// Pure rules; 65-lumen.js draws them. Nothing here ever looks at the answer.
'use strict';
const LumenEncounter = (() => {
  const CHAR_MS = 28, HOLD_MS = 650, VS_MS = 1150, TAIL_MS = 250;

  // the lines that open a fresh fight
  function intro({ name, wild, boss, pack, partner, note }) {
    const lines = [];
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

  return { CHAR_MS, VS_MS, intro, timing, typeMs, tone, netEnd, netTimes, NET };
})();
if (typeof module === 'object') module.exports = LumenEncounter;
