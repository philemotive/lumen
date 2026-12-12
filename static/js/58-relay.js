// Relay shares the collection and review schedule with Descent. Only ids and
// turn results go in the save, so a reload never replays an attack or a drop.
'use strict';

const RELAY_FOES = ['Bitwing', 'Phase moth', 'The Null Crown'];
const RELAY_MODS = {
  surge: ['Overclock', 'Every third hit deals 3 extra damage.'],
  echo: ['Echo', 'Correct choices hit for 3 instead of 2.'],
  ward: ['Barrier', 'Block the first miss in each wave.'],
  patch: ['Reboot', 'Recover 3 HP now, up to 6.'],
  spark: ['Arc light', 'Written hits deal 1 extra damage.'],
  drain: ['Siphon', 'Heal 1 HP for every 3 consecutive hits.']
};
const relayLabel = d => SUBJ_NAME[d] || d;
const relayButton = (label, action, cls = '') => {
  const b = el('button', 'ry-button ' + cls, label);
  b.onclick = action;
  return b;
};
const relayKeys = c => c.raw ? c.keys : c.keys.replace(/<CR>$/, '');
function relayPackStatus(includeDirections = true) {
  const C = gmState();
  if (gmNewRoom() && GM_DECKS.some(d => gmOpenCards(d).length)) return 'One guaranteed new card per pack while space lasts.' + (includeDirections ? ' Train here or in Relay.' : '');
  const block = gmDayBlock();
  const reason = block ? block.k === 'due' ? block.due + ' reviews due' : 'daily limit reached'
    : C.pending.length ? C.pending.length + ' waiting for training' : !gmNewRoom() ? 'learning slots full' : 'no open section';
  return 'Copies only right now · ' + reason + '. Save packs for later or open for shards.';
}
const relayAuto = () => lsGet('relay.auto', '0') === '1';
function relayRhythm() {
  const b = relayButton(relayAuto() ? 'Auto · 1.5 s' : 'Manual', () => {
    lsSet('relay.auto', relayAuto() ? '0' : '1');
    renderLevels();
  }, 'rhythm');
  b.setAttribute('aria-pressed',String(relayAuto()));
  b.title = 'Auto advances correct reviews after 1.5 seconds. New cards and misses always wait.';
  return b;
}
function relayLobby() {
  const C = gmState(), R = C.relay;
  const box = el('section', 'ry ry-lobby');
  const top = el('div', 'ry-row');
  top.append(el('b','ry-label','ROOT  /  ARCADE'), el('span','','Best  ' + (C.relayBest || 0).toLocaleString('en') + '  pts'));
  const hero = el('div','ry-cover');
  hero.append(relayScene(2));
  const copy = el('div','ry-title');
  copy.append(el('h1','','Relay'), el('p','','Three waves. Six subjects. One life.'),
    relayButton(R ? (R.done ? 'See results' : 'Resume wave ' + (R.wave + 1)) + '  →' : 'Start run  ↵', relayStart, 'primary'));
  hero.append(copy);
  const mid = el('div','ry-pad');
  const row = el('div','ry-row');
  row.append(el('strong','','Silver after 3 waves · Gold for 18/18'), relayButton('Packs  ·  ' + Object.values(C.packs).reduce((a,b) => a+b,0),gmShelf));
  mid.append(row, el('p','',relayPackStatus()));
  const strip = el('div','ry-track');
  for (const d of GM_DECKS) strip.append(el('b','',relayLabel(d)));
  mid.append(strip,el('p','',gmDayRec().newN + '/' + gmDayMax() + ' new today  ·  ' + (C.pending.length || 0) + ' waiting  ·  ' + gmDueCount() + ' due'));
  const more = el('details','ry-rules');
  more.append(el('summary','','How to play & earn packs'));
  for (const line of [
    'Each wave gives you six turns, one per subject. Type for 3 damage or pick a card for 2. Misses cost 1 HP. An enemy still standing after six turns costs 2 HP. Spend three combo to heal 1 HP or keep the streak for points. Choose a mod between waves.',
    'Each wave introduces one card when possible, starting with your waiting cards. Empty subjects get a guided starter first. Copying teaches the command without counting as recall. Mistakes return next wave. No timer.',
    gmCadence() + ' At 25 due, 6 in training or 24 unsettled, new pulls pause. Three independent recalls graduate a card. Check it again after a night.',
    'Relay · Survive all three waves for silver. A flawless run earns gold instead.',
    'Typing · ' + (C.typingSteps || 0) + '/3 steps to bronze. Tests with 50+ correct characters at 95–99.99% earn a step. At 100% you get a pack immediately, with better odds at 40, 60, 80 and 100 wpm. Perfect command lessons of 8+ answers per subject give bronze.',
    'Descent · At run end, reach floor 5 for silver, 10 for gold and 20 for icon. Rewards stack. Heat 5 adds silver at floor 5, heat 10 adds gold at 8. An eligible end-of-run flip gives a 50% chance of a bronze pack.',
    'Classic · ' + C.packProg + '/3 to bronze. Wins, quick wins and claimed quests add a step. Three-star wins add two. First hard, boss and legendary clears pay silver, gold and icon. Finish all quests for silver. Login days 2 and 6 give bronze, 4 gives silver and 7 gives gold. Trophies, sets, spins and the shop also award packs.'
  ]) more.append(el('p','',line));
  const settings = el('div','ry-row');
  settings.append(el('span','','After a correct review'),relayRhythm());
  mid.append(settings,more);
  box.append(top,hero,mid);
  return box;
}

function relayStart() {
  if (gmScreen !== 'map' || PO || $('.gm-ov')) return;
  const C = gmState();
  if (GM_DECKS.some(d => !gmPath(d).some(c => !(C.noask || {})[c.id]))) {
    toast('Enable a card in each subject to play Relay.');
    return;
  }
  GM = null;
  gmScreen = 'relay';
  if (!C.relay) {
    C.relay = { wave: 0, hp: 6, score: 0, combo: 0, hits: 0, total: 0, mods: [], misses: [], retry: {} };
    relayWave(C.relay);
  }
  relaySave();
}
function relaySave() { gmSave(); renderLevels(); }
function relayBack() {
  const C = gmState();
  if (C.relay && C.relay.done) delete C.relay;
  gmScreen = 'map';
  relaySave();
}
function relayWave(R) {
  const C = gmState(), owned = gmLevelPool(null);
  const group = d => owned.filter(c => c.deck === d);
  const missing = GM_DECKS.filter(d => !group(d).length);
  // Fill missing subjects on a starter deck. If today's slots are used,
  // keep their prompts as ungraded previews until the cards can be learned.
  const pending = C.pending.map(gmCard).filter(c => c && !(C.noask || {})[c.id]);
  const add = [];
  if (!gmDayBlock()) {
    if (missing.length) {
      let room = gmNewRoom();
      for (const d of missing) {
        if (add.length >= gmDayStartLeft()) break;
        const wait = pending.find(c => c.deck === d);
        if (wait) add.push(wait);
        else if (room && gmOpenCards(d).length) { add.push(gmOpenCards(d)[0]); room--; }
      }
    }
    if (!add.length) {
      const free = c => !R.retry[c.deck] && !group(c.deck).some(x => (C.relayRead || {})[x.id]);
      const next = pending.find(free) || (gmNewRoom() && gmNextNew(6).find(free));
      if (next) add.push(next);
    }
  }
  if (add.length) {
    gmRunAddCards(null, add);
    owned.push(...add);
  }
  R.turn = 0;
  R.enemy = R.max = [10,13,16][R.wave];
  R.guard = R.mods.includes('ward');
  R.log = null;
  R.deck = GM_DECKS.map((d,i) => {
    const pool = group(d);
    const retry = pool.find(c => c.id === R.retry[d]);
    const fresh = add.find(c => c.deck === d);
    const learning = pool.filter(c => gmLrnIs(c.id) && gmReady(c) >= 1);
    const due = pool.filter(c => gmReady(c) >= 1);
    const candidates = learning.length ? learning : due.length ? due : pool;
    const recall = pool.find(x => (C.relayRead || {})[x.id]);
    const c = retry || fresh || recall || candidates[gmPickW(candidates, gmCardWeight)] || pending.find(c => c.deck === d)
      || gmPath(d).find(c => !(C.noask || {})[c.id]);
    if (!c) return null;
    const preview = !pool.includes(c);
    const teach = preview || (!(C.relayRead || {})[c.id] && !gmMem(c.id) && !(C.cards[c.id] || [])[3]);
    const reverse = !teach && !retry && !recall && !(C.alwaysWrite || {})[c.id] && (i + R.wave) % 3 === 1;
    const write = gmTypeOn() && !reverse && !/<[^>]+>/.test(relayKeys(c)) && relayKeys(c).length <= 55;
    const distract = shuffle(gmPath(d).filter(x => x.id !== c.id && x.desc !== c.desc &&
      !(C.noask || {})[x.id] && !gmWrittenOk(c, c.raw ? x.keys : [x.keys])));
    // Prefer similar commands from the same unit over unrelated decoys.
    distract.sort((a,b) => Number(b.unit === c.unit) - Number(a.unit === c.unit));
    const choices = shuffle([c, ...distract.slice(0, 3)]).map(x => x.id);
    return { id:c.id, teach, preview, reverse, write, choices, retry:!!retry };
  }).filter(Boolean);
  // This wave now owns the retries. New misses populate the next wave.
  R.retry = {};
  R.draft = null;
}
function relayAnswer(R, right, written, typed) {
  if (R.log || R.done || R.draft || gmState().relay !== R) return;
  const t = R.deck[R.turn], c = gmCard(t.id);
  const mod = k => R.mods.includes(k);
  const C = gmState();
  C.relayRead = C.relayRead || {};
  const before = gmBox(c), level = gmXpLevel(gmXp()).lv;
  const learning = gmLrnIs(c.id), spaced = (gmMem(c.id) || {}).sp;
  if (!t.teach) {
    delete C.relayRead[c.id];
    gmPaceLog(c, {}, right, false);
    gmGrade(c.id,right,false,false,written);
    gmFinishUp(c.id);
    if (gmBox(c) > before) gmQuest('lvup',1);
    if (right) {
      gmQuest('right',1);
      if (written) gmQuest('written',1);
      if (t.retry) gmQuest('fixed',1);
    }
  } else if (!t.preview) C.relayRead[c.id] = true;
  R.total++;
  const hp = R.hp;
  let damage = 0, blocked = false;
  if (right) {
    R.hits++;
    R.combo++;
    if (!t.teach) gmQuest('combo',R.combo);
    damage = written ? 3 + Number(mod('spark')) : 2 + Number(mod('echo'));
    if (R.combo % 3 === 0) {
      if (mod('surge')) damage += 3;
      if (mod('drain')) R.hp = Math.min(6,R.hp+1);
    }
    R.enemy = Math.max(0,R.enemy - damage);
    R.score += damage * 30 + 10 * R.combo;
  } else {
    R.combo = 0;
    if (R.guard) { blocked = true; R.guard = false; }
    else R.hp--;
    R.retry[c.deck] = c.id;
    if (!R.misses.includes(c.id)) R.misses.push(c.id);
  }
  const last = R.turn === R.deck.length - 1;
  const recoil = last && R.enemy > 0 && R.hp > 0;
  if (recoil) R.hp = Math.max(0,R.hp-2);
  R.log = { right, damage, blocked, recoil, change:R.hp-hp, typed };
  if (last && R.hp > 0) {
    R.score += 100 * R.hp;
    gmXpAdd(10);
  }
  if (!R.hp || (last && R.wave === 2)) {
    R.done = true;
    C.relayBest = Math.max(C.relayBest || 0, R.score);
    if (R.hp) {
      if (!R.enemy) gmQuest('elite',1);
      R.drop = R.hits === 18 ? 'gold' : 'silver';
      C.packs[R.drop] = (C.packs[R.drop] || 0) + 1;
    }
  }
  const now = gmXpLevel(gmXp()).lv;
  const notes = [];
  if (learning && !gmLrnIs(c.id)) notes.push('Learned · check tomorrow');
  if (spaced === 0 && gmMem(c.id)?.sp === 1) notes.push('Remembered overnight');
  if (now > level) notes.push('Level ' + now + ' · ' + gmEvoOf(now)[2]);
  R.log.note = notes.join('  /  ');
  sfx(right ? 'coin' : 'lose');
  relaySave();
}
function relayNext(R) {
  if (!R.log) return;
  R.log = null;
  if (!R.done && ++R.turn === R.deck.length) {
    R.draft = shuffle(Object.keys(RELAY_MODS).filter(k => !R.mods.includes(k) && (k !== 'patch' || R.hp < 6))).slice(0,3);
    sfx('win');
  }
  relaySave();
}
function relayKey(e) {
  if (e.repeat || $('.gm-ov') || e.target.closest('button')) return;
  if (e.key === 'Escape') { e.preventDefault(); relayBack(); return; }
  const b = e.key === 'Enter' ? $('.ry .primary') : $('.ry [data-key="' + (/^[1-4]$/.test(e.key) ? e.key : 'none') + '"]');
  if (b) { e.preventDefault(); b.click(); }
}

function relayRender(root) {
  const R = gmState().relay, box = el('section','ry ry-game');
  root.append(box);
  const top = el('div','ry-row');
  top.append(relayButton('← ' + (R.done ? 'Lobby' : 'Save & exit'),relayBack),
    el('b','ry-label','Wave 0' + (R.wave+1) + ' / 03'), el('b','',R.score.toLocaleString('en') + ' pts'));
  const scene = relayScene(R.wave,R.log);
  if (!R.enemy) scene.classList.add('ry-ko');
  const meters = el('div','ry-meters');
  for (const [label,n,max] of [['Core',R.hp,6],[RELAY_FOES[R.wave],R.enemy,R.max]]) {
    const group = el('div');
    group.append(el('b','',label + '   ' + n + '/' + max));
    const bar = el('div','ry-bar'), fill = el('i');
    fill.style.width = 100*n/max + '%';
    bar.append(fill); group.append(bar); meters.append(group);
  }
  scene.append(meters);
  const target = R.hits === R.total ? 'Gold' : 'Silver';
  const prize = el('div','ry-prize',R.done ? R.drop ? '+1 ' + R.drop : 'Offline' : target + ' · ' + R.total + '/18');
  scene.append(prize);
  const pad = el('div','ry-pad');
  box.append(top,scene,pad);
  if (R.done && !R.log) {
    pad.append(el('span','ry-label',R.drop ? '+1 ' + PACKS[R.drop].name + ' · saved to shelf' : 'Core offline'),
      el('h2','',R.drop ? 'Relay complete' : 'Signal lost'),
      el('p','',R.hits + '/' + R.total + ' hits · ' + R.score + ' points · best ' + gmState().relayBest));
    if (R.drop) pad.append(el('p','',relayPackStatus()));
    if (R.drop) pad.append(relayButton('Open ' + PACKS[R.drop].name, () => { relayBack(); poOpen(R.drop); },'primary'));
    pad.append(relayButton('Play again', () => { relayBack(); relayStart(); },R.drop ? '' : 'primary'));
    if (R.misses.length) pad.append(el('h3','','Review misses'));
    for (const id of R.misses) {
      const c = gmCard(id);
      pad.append(el('p','',relayLabel(c.deck) + ' · ' + c.desc), el('code','ry-answer',c.keys));
    }
    return;
  }
  if (R.draft) {
    pad.append(el('b','ry-label','Wave clear   /   +10 XP'),el('h2','','Choose a mod'));
    const mods = el('div','ry-mods');
    R.draft.forEach((k,i) => {
      const b = relayButton('',() => {
        if (!R.draft) return;
        R.mods.push(k);
        if (k === 'patch') R.hp = Math.min(6,R.hp+3);
        R.wave++;
        relayWave(R);
        sfx('shine');
        relaySave();
      });
      b.dataset.key = i+1;
      b.append(el('span','ry-label','0'+(i+1)),el('strong','',RELAY_MODS[k][0]),el('span','',RELAY_MODS[k][1]));
      mods.append(b);
    });
    pad.append(mods);
    return;
  }
  const t = R.deck[R.turn], c = gmCard(t.id);
  const track = el('div','ry-track');
  R.deck.forEach((item,i) => track.append(el('b', i === R.turn ? 'on' : i < R.turn ? 'past' : '',relayLabel(gmCard(item.id).deck))));
  const mode = t.preview ? 'Preview' : t.teach ? 'Learn' : t.retry ? 'Retry' : t.reverse ? 'Read the command' : t.write ? 'Recall' : 'Choose';
  pad.append(track,el('b','ry-label',mode + '   /   ' + relayLabel(c.deck) + '   ·   ' + R.combo + ' combo'),
    el(t.reverse ? 'code' : 'h2', t.reverse ? 'ry-answer' : '',t.reverse ? c.keys : sent(c.desc)));
  if (R.log) {
    const L = R.log;
    const summary = (L.right ? '+' + L.damage + (R.enemy ? ' damage' : ' damage · foe down') : L.blocked ? 'Miss blocked' : 'Miss') +
      (L.recoil ? ' · enemy survived' : '') + (L.change ? ' · ' + (L.change > 0 ? '+' : '') + L.change + ' HP' : '');
    const msg = el('strong',L.right ? 'ry-good' : 'ry-bad',summary);
    msg.setAttribute('role','status');
    pad.append(msg);
    if (!L.right && L.typed) pad.append(el('p','','Your answer · ' + L.typed));
    pad.append(el(t.reverse ? 'p' : 'code',t.reverse ? '' : 'ry-answer',t.reverse ? c.desc : c.keys));
    const m = gmLrnOf(c.id);
    if (m) pad.append(el('p','',m.lrn.ok + '/3 recalls · ' + (L.right ? 'Keep going' : 'Try again after a gap')));
    if (L.note) pad.append(el('p','ry-label',L.note));
    if (!L.right || t.teach) relayParts(pad,c);
    if (L.right && !t.teach && !R.done && R.turn+1 < R.deck.length) {
      pad.append(relayRhythm());
      if (relayAuto()) setTimeout(() => {
        if (box.isConnected && view === 'levels' && gmScreen === 'relay' && !document.hidden && R.log === L) relayNext(R);
      }, 1500);
    }
    pad.append(relayButton((R.done ? 'Results' : R.turn+1 === R.deck.length ? 'Pick a mod' : 'Next') + '  ↵',() => relayNext(R),'primary'));
  } else {
    if (t.teach) {
      pad.append(el('code','ry-answer',relayKeys(c)));
      relayParts(pad,c);
      pad.append(el('p','',(t.write ? 'Copy the command' : 'Find the matching card') + ' · ungraded first look'));
    }
    if (t.write) {
      const form = el('form','ry-form'), input = el('input');
      input.setAttribute('aria-label','Command');
      input.spellcheck = false;
      input.maxLength = 256;
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
      input.placeholder = 'Type the command…';
      input.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); relayBack(); } };
      form.onsubmit = e => {
        e.preventDefault();
        const a = input.value;
        if (a.trim()) relayAnswer(R,gmWrittenOk(c,c.raw ? a : [a]),true,a);
      };
      form.append(input,el('button','ry-button primary','Send ↵'));
      pad.append(form,relayButton('Show choices',() => { t.write = false; relaySave(); }));
      if (view === 'levels') input.focus({preventScroll:true});
    } else {
      const grid = el('div','ry-options');
      t.choices.forEach((id,i) => {
        const x = gmCard(id), label = t.reverse ? x.desc : x.keys;
        const b = relayButton('',() => relayAnswer(R,id === c.id,false,label));
        b.dataset.key = i+1;
        b.append(el('small','',i+1),el(t.reverse ? 'span' : 'code','',label));
        grid.append(b);
      });
      pad.append(grid);
    }
  }
  if (R.combo >= 3 && R.hp < 6 && !R.done && !R.log) {
    pad.append(relayButton('Repair 1 HP · spend 3 combo', () => {
      if (R.combo < 3 || R.hp >= 6) return;
      R.hp++;
      R.combo -= 3;
      sfx('shine');
      relaySave();
    },'repair'));
  }
  const foot = el('div','ry-foot', 'Type ' + (R.mods.includes('spark') ? 4 : 3) + ' dmg · Pick ' + (R.mods.includes('echo') ? 3 : 2) + ' · Miss ' + (R.guard ? 'blocked' : '−1 HP') + ' · Surviving foe −2 HP');
  for (const k of R.mods) {
    const m = el('b','',RELAY_MODS[k][0]);
    m.title = RELAY_MODS[k][1];
    foot.append(m);
  }
  pad.append(foot);
}
function relayParts(pad,c) {
  const parts = cardParts(c);
  const line = (parts.length ? parts : blocksOf(c)).filter(([k,v]) => k !== c.keys || v !== c.desc).slice(0,3).map(([k,v]) => k + ' · ' + v).join('   /   ');
  if (line) pad.append(el('p','',line));
}

// A small pixel stage, drawn locally. The city stays still while the actors,
// drifting particles and attack trail move on their own layers.
function relayScene(wave, log) {
  const box = el('div','ry-scene ry-s'+wave+(log ? log.right ? ' ry-hit' : ' ry-hurt' : ''));
  const sky = el('canvas');
  sky.width = 360; sky.height = 100;
  const g = sky.getContext('2d');
  const rect = (x,y,w,h,color) => { g.fillStyle=color; g.fillRect(x,y,w,h); };
  let seed = 798;
  const roll = n => { seed = seed*16807%2147483647; return seed%n; };
  for (let i=0;i<105;i++) rect(roll(360),roll(65),1,1,'#ffffff90');
  for (let i=0;i<6;i++) {
    const x=roll(360), y=roll(44)+5;
    rect(x-1,y,3,1,'#ffd9fc'); rect(x,y-1,1,3,'#ffd9fc');
  }
  for (let y=-28;y<=28;y++) {
    const a=Math.round(Math.sqrt(784-y*y));
    if (y<4 || y%5<3) rect(221-a,49+y,2*a,1,y<4?'#ffe9b7':'#ffc588');
  }
  for (let i=0;i<19;i++) rect(roll(350),28+roll(34),roll(40)+10,roll(2)+1,'#ffd4f041');
  for (let j=0;j<3;j++) for(let x=0;x<360;) {
    const w=roll(13)+5,y=48+10*j+roll(24);
    const color=['#563e82','#35275b','#1c193d'][j];
    rect(x,y,w,100-y,color);
    if(roll(2)) { rect(x+2,y-4,w-4,4,color); rect(x+3,y-11,1,9,color); rect(x+3,y-12,1,1,'#ffa0be'); }
    for(let a=x+1;a<x+w-2;a+=3) for(let b=y+2;b<88;b+=4) if(!roll(4)) rect(a,b,2,2,roll(2)?'#ffaba789':'#85edf67a');
    x+=w+roll(3);
  }
  rect(0,87,360,13,'#0d1026');
  rect(0,86,360,1,'#ae88ff');
  for(let i=0;i<360;i+=12) { rect(i,88,10,1,'#383663'); rect(i,93,4,1,'#27244b'); }
  for(const x of [81,279]) {
    const color=x<100?'#6affe6':'#ff829d';
    rect(x-30,83,60,8,'#121531'); rect(x-28,82,56,1,color);
    for(let i=-22;i<25;i+=7) rect(x+i,86,4,1,color);
  }
  box.append(sky);
  const player = [
    '      aa       ',
    '       b       ',
    '    wwwwwwww   ',
    '   wccccccccw  ',
    '   wcbkkkkkkk  ',
    '  bccbkaakaak  ',
    '  bccbkwwkwwk  ',
    '   bcckkkkkkk  ',
    'rrr rrrrrrrr   ',
    '  rrrrbcccb    ',
    '    bbwaawbbcc ',
    '   wccwaabwcca ',
    '   bbbccccb    ',
    '     bb  bb    ',
    '    ccc  ccc   '
  ];
  const foes = [
    ['p             p','pp   rrrrr   pp','prr rwwwwwr rrp',' ppprrppprrppp ','  prkkkkkkkrp  ','  prkwwkwwkrp  ','   rkkkkkkkr   ','    pprrrpp    ','     p   p     '],
    ['r     p   p     r','rr    pr rp    rr','rwr  ppppppp  rwr','prrrppkkkkkpprrrp',' pprrkwryrwkrrpp ','  prrkkkkkkkrrp  ','   ppprryrrppp   ','  prppprrrppprp  ',' prrp  ppp  prrp ',' rp     p     pr '],
    ['        y        ','  y    yyy    y  ','  yy  yyryy  yy  ','   yyyyyyyyyyy   ','                 ','p    pprrrpp    p','pp  prwwwwwrp  pp','prpprrrrrrrrrpprp',' pprrkkkkkkkrrpp ','  prkkwwwwwkkrp  ','  prkwwpppwwkrp  ','  prkwwpkpwwkrp  ','  prkkwpppwkkrp  ',' pprrkkkkkkkrrpp ','prp pprrrrrpp prp','p    pprrrpp    p','      p   p      ']
  ];
  const colors = {a:'#4bffda',b:'#2585ad',c:'#7be6ff',k:'#100f29',w:'#fff8eb',p:'#8b397b',r:'#ff6183',y:'#ffda66'};
  for (const [rows,name] of [[player,'pilot'],[foes[wave],'foe']]) {
    const sprite = el('canvas','ry-'+name);
    sprite.width=rows[0].length; sprite.height=rows.length;
    const ctx=sprite.getContext('2d');
    rows.forEach((s,y) => [...s].forEach((v,x) => {
      if(colors[v]) { ctx.fillStyle=colors[v]; ctx.fillRect(x,y,1,1); }
    }));
    box.append(sprite);
  }
  if(log) box.append(el('i','ry-bolt'));
  return box;
}

