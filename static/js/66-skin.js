// The Lumen look outside the game. Every section is a place in the deep, with its own water and its
// own light, so you always see where you are: a main screen at the top (like the Lumen lobby) and a
// way back to the dashboard. The water is painted once per place as a still image (no animation loop
// while you read or type) and repainted only when the window changes size a lot.
'use strict';

// key: [title, zone, water hue (as in Lumen's zones), accent, what it is for]
const SECT = {
  home: ['Dashboard', 'Sunlit Shallows', 0, '#89f4ea', ''],
  nvim: ['Neovim', 'Glow Gardens', -30, '#7cf2de', 'Motions, operators and text objects, until your hands edit faster than you think.'],
  linux: ['Linux', 'Ember Vents', -150, '#ffb691', 'The shell: files, pipes, processes and permissions, the commands you use every day.'],
  tmux: ['tmux', 'Midnight Zone', 34, '#dfb4ff', 'Sessions, windows and panes that survive a dropped connection.'],
  net: ['Network', 'Twilight Reef', 12, '#ffda7c', 'From the IP address to DNS, ports and HTTP: what happens between two machines.'],
  git: ['Git', 'Abyssal Plain', 56, '#9ac6ff', 'From the first commit through branches, rebase and the reflog to the objects inside .git.'],
  c: ['C', 'Hadal Trench', 80, '#ff96bb', 'Types, pointers and memory: read code and know what it does.'],
  typing: ['Typing', 'Sunlit Shallows', 0, '#89f4ea', 'Clean first, then fast: the road to 120 words a minute.'],
  plan: ['Coach', 'Kelp Forest', -62, '#b6f59a', 'Your day, built from what your results say: typing, recall, real use and a break.'],
  saga: ['Night Shift', 'Moon Pool', 100, '#c9b6ff', 'A story you type instead of read. It only moves on when you have practised today.'],
  lab: ['Lab', 'Wreck Site', 22, '#ffc58f', 'Real work: an assignment a day and short cards for your own terminal and editor.'],
  learn: ['Paths', 'Coral Shelf', -14, '#89f4ea', 'Every path and every command, with its state, its example and its look-alikes.'],
  skills: ['Skills', 'Pearl Beds', 44, '#ffd36e', 'One skill in training at a time. A full bar is the level up.'],
  story: ['City', 'Neon Reef', 122, '#ff9ecf', 'Night jobs on a map whose buildings rise with your stars.'],
  base: ['Base', 'Seabed Camp', -118, '#ffcf8a', 'Buildings from the materials your practice drops. They make skills train faster.'],
  arcade: ['Arcade', 'Lantern Bay', 140, '#ff8fd8', 'Games built from what you practise, with a little pressure on top.'],
  coach: ['Report', 'Survey Station', 28, '#b9d3de', 'The coaching report: priorities, trends and where your mistakes come from.'],
  stats: ['Stats', 'Sonar Room', 62, '#8fd0ff', 'Speed and accuracy per day, slow pairs, missed keys and slow words.'],
  info: ['Info', 'Logbook', 0, '#f6faf4', 'Every rule in detail: scheduling, xp and what unlocks when.'],
  lean: ['Lean back', 'Still Water', 88, '#ffd9a8', 'Learning without typing: read, think, tap.'],
};
// the sections the dashboard links to, in the order of the nav
const SECT_HUB = ['plan', 'saga', 'lab', 'learn', 'skills', 'story', 'base', 'arcade', 'coach', 'stats', 'info'];

const skinCache = new Map();
let skinTimer = 0;
let skinNow = 'home';
function skinSize() {
  // a coarse size is enough: the water is soft, and the image is scaled to cover
  const w = Math.min(1800, Math.max(640, Math.round(window.innerWidth / 160) * 160));
  const h = Math.min(1200, Math.max(480, Math.round(window.innerHeight / 120) * 120));
  return [w, h];
}
function lumenSkin() {
  const body = document.body;
  if (!body.classList.contains('look-lumen') || typeof TideOcean === 'undefined') return;
  const s = SECT[skinNow] || SECT.home, [w, h] = skinSize(), key = s[2] + ':' + w + 'x' + h;
  let url = skinCache.get(key);
  if (!url) {
    try {
      url = 'url(' + TideOcean.sea(w, h, 0, s[2]).toDataURL('image/jpeg', 0.86) + ')';
      skinCache.set(key, url);
    } catch (e) {
      return;   // the gradient underneath still carries the look
    }
  }
  body.style.setProperty('--lumen-sea', url);
}
window.addEventListener('resize', () => {
  clearTimeout(skinTimer);
  skinTimer = setTimeout(lumenSkin, 400);
});

// which place a view belongs to: practice belongs to its subject, the subject page to the subject
function sectOf(v, nav) {
  if (v === 'subject') return SUBJ;
  if (v === 'test' || v === 'result') return SECT[nav] ? nav : 'typing';
  return SECT[v] ? v : 'home';
}
// called by showView after every change of view
function skinView(v, nav) {
  if (v === 'lumen') return;
  const key = sectOf(v, nav), s = SECT[key], body = document.body;
  skinNow = key;
  body.dataset.sect = key;
  body.style.setProperty('--sect', s[3]);
  body.classList.toggle('in-sect', v !== 'home');
  $('#sect-tag').textContent = v === 'home' ? '' : s[0];
  lumenSkin();
  // the main screen: a title for the place, above the page itself (not over practice, it would be in the way)
  const sec = $('#view-' + v);
  let hero = sec.querySelector(':scope > .sect-hero');
  if (v === 'home' || v === 'test' || v === 'result') { if (hero) hero.remove(); return; }
  if (!hero) { hero = el('header', 'sect-hero'); sec.prepend(hero); }
  hero.innerHTML = '';
  const kick = el('div', 'sect-kick');
  kick.appendChild(el('i'));
  kick.appendChild(document.createTextNode(s[1]));
  hero.appendChild(kick);
  hero.appendChild(el('h1', 'sect-title', s[0]));
  if (s[4]) hero.appendChild(el('p', 'sect-copy', s[4]));
}
// the dashboard: every place in one row of tiles, each in its own light
function sectHub() {
  const box = el('div', 'sect-hub');
  for (const k of SECT_HUB) {
    const s = SECT[k], b = el('button', 'sect-tile');
    b.style.setProperty('--sect', s[3]);
    b.appendChild(el('span', 'sect-zone', s[1]));
    b.appendChild(el('b', '', s[0]));
    b.onclick = () => showView(k);
    box.appendChild(b);
  }
  return box;
}
