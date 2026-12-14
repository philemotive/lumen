// Short jobs and personal recall checks share the dive's input conventions,
// creatures and save. No shell is run and no practice answer calls gmGrade.
'use strict';
const LumenTraining = (() => {
  function plan(cards, C, day, ready) {
    const S = C.lumen || {}, record = S.training || {};
    const routes = LumenMissions.routes(cards);
    const completed = job => record.best?.[job.id] === job.steps.length;
    const mistakes = new Set((S.run?.stats?.miss || []).filter(id => !S.run.stats.recovered?.[id]));
    const relevant = job => job.steps.some(s => mistakes.has(s.id));
    routes.sort((a, b) => Number(completed(a)) - Number(completed(b)) || Number(relevant(b)) - Number(relevant(a)));
    // Rotate out today's successful checks. A new missed dive answer removes
    // this marker, so it can be worked on again straight away.
    const remaining = cards.filter(c => record.checked?.[c.id] !== day);
    const coach = LumenCoach.start(remaining, C, ready) || LumenCoach.start(cards, C, ready);
    const draft = record.draft;
    let resume;
    if (draft) {
      const job = routes.find(x => x.id === draft.job);
      const items = draft.items?.map(i => ({ ...i, card: cards.find(c => c.id === i.id) }));
      if (job && draft.history.length < job.steps.length) {
        resume = { job, history: draft.history.slice(), mark: draft.mark };
      } else if (items?.length && items.every(i => i.card)) {
        const session = check(items);
        for (const result of draft.history) LumenCoach.answer(session, result !== 'miss', result === 'helped');
        if (LumenCoach.current(session)) resume = { coach: session, history: draft.history.slice(), mark: draft.mark };
      }
    }
    return { coach, routes, resume, completed, relevant, paid: record.pingDay === day,
      shortcutEarned: record.shortcutDay === day, shortcutBanked: !!record.shortcut, best: record.best || {} };
  }

  function check(items) {
    return { items: items.map(i => ({ ...i, first: null, check: null })), index: 0,
      total: items.length === 1 ? 1 : items.length * 2 };
  }
  function checkpoint(S, round) {
    const record = S.training ||= {};
    // Save only question IDs and outcomes. Never store what the player typed.
    record.draft = {
      job: round.job?.id, history: round.history.slice(), mark: round.mark,
      items: round.coach?.items.map(i => ({ id: i.card.id, reason: i.reason, missed: i.missed })),
    };
  }
  function finish(S, round, day) {
    const record = S.training ||= {};
    const { job, coach, history } = round;
    const total = job ? job.steps.length : coach.total;
    if (history.length !== total || round.finished) return;
    round.finished = true;
    delete record.draft;
    let clean = history.filter(x => x === 'clean').length;
    let won = clean === total;
    if (coach) {
      const result = LumenCoach.summary(coach);
      clean = result.recalled;
      won = result.checked === result.total && result.remaining === 0;
      const verified = coach.items.filter(i => i.check === 'clean');
      const checked = record.checked ||= {};
      for (const item of verified) checked[item.card.id] = day;
    } else {
      const best = record.best ||= {};
      best[job.id] = Math.max(best[job.id] || 0, clean);
    }
    const earned = won && record.pingDay !== day;
    if (earned) {
      record.pingDay = day;
      if (S.run) S.run.sonar = (S.run.sonar || 0) + 1;
      else record.banked = (record.banked || 0) + 1;
    }
    // Reveal the crown and offer a direct route. The guardian still requires
    // a full battle. A dive that is already at its guardian gets the next route.
    const shortcut = won && total > 1 && record.shortcutDay !== day && !record.shortcut;
    if (shortcut) {
      record.shortcutDay = day;
      const R = S.run;
      if (R?.map && !R.descend && !R.foe?.boss && !R.map.shortcut) R.map.shortcut = true;
      else record.shortcut = true;
    }
    return { clean, won, earned, shortcut };
  }

  function mount(api) {
    const { btn, ico, micro, topic, voice, names, labels, correct, text, confusedWith, save, state, snd, ui, stage } = api;
    let round;
    const title = r => r.job?.title || (r.coach.items.some(i => i.missed) ? 'Recover missed commands' : 'Recall check');
    const total = r => r.job?.steps.length || r.coach.total;
    const count = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's');
    const reviewed = r => LumenCoach.summary(r.coach);
    const actions = (...buttons) => {
      const row = el('div', 'lm-row');
      row.append(...buttons);
      return row;
    };
    function options() {
      const cards = api.cards().map(gmDiveCard);
      return plan(cards, gmState(), gmDayNow(), gmReady);
    }
    function first(p) {
      if (p.resume) return p.resume;
      if (p.coach?.items.some(i => i.missed) || (!p.routes.length && p.coach)) return { coach: p.coach };
      return p.routes.length ? { job: p.routes[0] } : null;
    }
    function feature() {
      const p = options(), r = first(p);
      if (!r) return null;
      const b = el('button', 'lm-feature');
      b.type = 'button';
      const n = r.history?.length || 0;
      const label = micro(p.resume ? 'Resume practice' : r.coach ? 'Personal practice' : 'Field mission');
      label.prepend(ico(r.coach ? 'wave' : 'anchor'));
      b.append(label, el('b', '', title(r)), el('span', '', r.coach ?
        count(r.coach.items.length, 'skill') + ' · ' + count(total(r) - n, 'turn') :
        r.job.decks.map(d => names[d]).join(' + ') + ' · ' + count(total(r) - n, 'step')), ico('right'));
      b.onclick = () => launch(r);
      return b;
    }
    function board(card, close) {
      const p = options(), preferred = first(p);
      const header = el('div', 'lm-jobs-head');
      const heading = el('div');
      heading.append(micro('Practice · no light or grades at stake'), el('h2', '', 'Missions'));
      header.append(heading, btn('Close', close, 'lm-ghost small', null, 'Esc'));
      card.append(header);
      const bonus = el('p', 'lm-job-bonus', p.shortcutBanked ?
        'A guardian shortcut is ready for your next floor. Press G on the map to select the crown.' : p.shortcutEarned ?
        'You earned today’s guardian shortcut and sonar ping. Keep practising for a better score.' :
        'Open a guardian shortcut once a day. Solve a multi-step mission unaided or recall every answer on the second pass.' +
        (p.paid ? '' : ' Earn a ping, too.'));
      bonus.prepend(ico('crown'));
      card.append(bonus);
      const list = el('div', 'lm-job-list');
      let primary;
      function option(r, resume = false) {
        const job = r.job;
        const b = el('button', 'lm-job' + (r.coach ? ' personal' : ''));
        b.type = 'button';
        const n = r.history?.length || 0;
        const label = resume ? 'Resume · ' + n + '/' + total(r) :
          job ? job.decks.map(d => names[d]).join(' + ') + ' · ' + count(total(r), 'step') :
          total(r) === 1 ? 'One recall' : '2 rounds · ' + total(r) + ' turns';
        const stamp = micro(label);
        stamp.prepend(ico(resume ? 'play' : r.coach ? 'wave' : p.completed(job) ? 'check' : 'anchor'));
        const goal = job?.goal || (total(r) === 1 ? 'Revisit your first skill. A second check opens after you learn another.' :
          'Try ' + r.coach.items.length + ' skills from your history. Correct mistakes and try again after other questions.');
        const tail = el('div', 'lm-job-foot');
        tail.append(el('span', '', r.coach ? [...new Set(r.coach.items.map(i => names[i.card.deck]))].join(' · ') :
          p.completed(job) ? 'Solved unaided' : p.best[job.id] != null ? 'Best · ' + p.best[job.id] + '/' + total(r) + ' unaided' :
          p.relevant(job) ? 'Uses a command you missed' : 'Try mission'));
        if (!primary) {
          primary = b;
          b.classList.add('first');
          tail.append(el('kbd', '', 'Enter'));
        } else tail.append(ico('right'));
        b.append(stamp, el('b', '', title(r)), el('span', '', goal), tail);
        b.onclick = () => launch(r);
        list.append(b);
      }
      const choices = preferred ? [preferred] : [];
      if (p.coach && !preferred?.coach) choices.push({ coach: p.coach });
      for (const job of p.routes) if (preferred?.job !== job) choices.push({ job });
      if (!choices.length) {
        card.append(el('p', '', 'Study a card in the dive to open your first recall check.'));
        return;
      }
      const includes = (r, d) => r.job ? r.job.decks.includes(d) : r.coach.items.some(i => i.card.deck === d);
      const filters = el('div', 'lm-job-filters');
      function show(deck) {
        for (const b of filters.children) b.setAttribute('aria-pressed', String(b.dataset.deck === deck));
        list.replaceChildren();
        primary = null;
        for (const r of choices) if (!deck || includes(r, deck)) option(r, r === p.resume);
        list.scrollTop = 0;
      }
      const decks = Object.keys(names).filter(d => choices.some(r => includes(r, d)));
      if (decks.length > 1) {
        for (const d of ['', ...decks]) {
          const b = btn(names[d] || 'All', () => {
            show(d);
            card.focus({ preventScroll: true });
          }, 'lm-ghost small');
          b.dataset.deck = d;
          filters.append(b);
        }
        card.append(filters);
      }
      card.append(list);
      show('');
      const solved = p.routes.filter(p.completed).length;
      card.append(el('small', 'lm-job-note', solved + ' of ' + p.routes.length +
        ' missions solved unaided · More open as you collect cards. All commands are simulated.'));
      return () => primary?.click();
    }

    function launch(r) {
      round = { ...r, history: r.history?.slice() || [], phase: 'ask', typed: '' };
      if (r.coach && !r.history) round.coach = check(r.coach.items);
      round.v = voice[r.job?.steps[0].deck || round.coach.items[0].card.deck];
      api.start();
      snd.start();
      ask();
    }
    function ask() {
      const r = round;
      if (r.history.length === total(r)) return complete();
      const item = r.coach && LumenCoach.current(r.coach);
      const card = item?.card;
      const situation = item?.recheck && LumenMissions.situation(api.cards(), card.id, text(card), gmDayNow());
      r.step = r.job ? r.job.steps[r.history.length] : {
        id: card.id, deck: card.deck, prompt: situation?.prompt || card.desc, context: situation?.context || card.quiz?.code,
        answer: text(card), result: situation?.result || card.w, reason: item.reason, recheck: item.recheck, card, situation,
      };
      r.typed = '';
      r.phase = 'ask';
      checkpoint(state(), r);
      save();
      render();
    }
    function quit(board) {
      round = null;
      api.exit(board);
    }
    function hint() {
      if (!round || round.phase !== 'ask' || round.mark || !round.step.hint) return;
      round.mark = 'helped';
      checkpoint(state(), round);
      save();
      snd.flare();
      render();
    }
    function submit(reveal = false) {
      const r = round;
      if (!r || r.phase !== 'ask') return;
      const s = r.step, typed = r.typed;
      if (!typed.trim() && !reveal) return;
      const right = !reveal && (r.job ? LumenMissions.correct(s, typed) :
        correct(s.card, typed) || LumenMissions.correct(s.situation, typed));
      const result = right ? r.mark || 'clean' : 'miss';
      r.phase = right ? 'hit' : 'miss';
      if (r.coach) LumenCoach.answer(r.coach, right, r.mark === 'helped');
      if (r.job && !right) r.mark = 'miss'; // fix the current step before moving on
      else {
        r.history.push(result);
        r.mark = null;
      }
      if (r.history.length < total(r)) checkpoint(state(), r);
      else {
        r.result = finish(state(), r, gmDayNow());
        // The last outcome is durable even if the player leaves on impact.
      }
      save();
      render();
      if (!right) {
        stage.shatter();
        snd.wrong();
        return;
      }
      const charged = r.history.length === total(r) && r.result.won;
      const ms = stage.release(1.15, labels[voice[s.deck]][3], false, false, { charged });
      snd.launch(1.15, charged);
      api.later(() => {
        if (round !== r || r.step !== s) return;
        snd.contact(1.15, 0, false, false, charged);
        if (charged) r.struck = true;
        if (charged) stage.finish({ v: r.v, color: labels[r.v][3] });
      }, ms);
      api.later(() => {
        if (round === r && r.step === s && r.phase === 'hit') ask();
      }, ms + (charged ? 640 : 310));
    }
    function complete() {
      const r = round;
      r.phase = 'done';
      if (r.result.won) snd.victory();
      else snd.collect();
      render();
    }
    function scene() {
      const r = round, s = r.step;
      const end = r.phase === 'done';
      return { mode: end ? 'over' : 'fight', hue: 0, seed: 1, dark: .08, light: 1, color: '#89f4ea', pilot: 1,
        foe: end || (r.result?.won && r.phase === 'hit' && r.struck) ? null :
          { v: r.v, color: labels[r.v][3], charge: 1 },
        orb: end || !s ? null : { n: r.typed.length, phase: r.phase === 'ask' ? 'ask' : 'done',
          color: labels[voice[s.deck]][3], combo: 0, ready: r.history.length + 1 === total(r) } };
    }

    function field(r, box) {
      const s = r.step, input = el('input', 'lm-task-input');
      input.spellcheck = false;
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
      input.maxLength = 100;
      input.setAttribute('aria-label', s.prompt);
      input.placeholder = s.deck === 'c' ? 'Type your answer' : 'Type the command';
      input.value = r.typed;
      const send = btn(r.job ? 'Run' : 'Check', () => submit(), 'lm-primary', 'play', 'Enter');
      send.disabled = !r.typed.trim();
      const canHint = s.hint && !r.mark;
      const helper = btn(canHint ? 'Clue' : 'Show answer', () => canHint ? hint() : submit(true), 'lm-ghost', 'lamp', '↓');
      const changed = () => {
        if (input.value.length > r.typed.length) {
          stage.mote(labels[voice[s.deck]][3]);
          snd.key(input.value.length);
        } else stage.unmote();
        r.typed = input.value;
        send.disabled = !r.typed.trim();
      };
      input.oninput = changed;
      input.onkeydown = e => {
        if (e.isComposing || e.metaKey) return;
        const k = e.key;
        const add = value => {
          e.preventDefault();
          input.setRangeText(value, input.selectionStart, input.selectionEnd, 'end');
          changed();
        };
        if (k === 'Enter' || k === 'ArrowDown') {
          e.preventDefault();
          if (!e.repeat) (k === 'Enter' ? send : helper).click();
        } else if (k === 'Escape') {
          if (!e.shiftKey && s.answer === 'Esc') add('Esc');
          else { e.preventDefault(); quit(true); }
        } else if (e.ctrlKey && !e.altKey && /^[a-z]$/i.test(k) &&
          s.answer.startsWith('C-')) add('C-' + k.toLowerCase() + ' ');
        else if (k === ' ' && (/C-[a-z] $/.test(input.value) ||
          (s.deck === 'nvim' && /^[\\[\\]]$/.test(input.value)))) add('Space');
      };
      if (r.mark === 'helped') box.append(el('div', 'lm-task-clue', s.hint));
      if (r.mark === 'miss') box.append(el('div', 'lm-task-clue', 'Try that step again from memory.'));
      box.append(input, actions(send, helper));
      input.focus({ preventScroll: true });
    }
    function render() {
      const r = round;
      ui.replaceChildren();
      if (r.phase === 'done') return recap(r);
      const s = r.step, n = total(r);
      const header = el('div', 'lm-task-head');
      const back = btn('Missions', () => quit(true), 'lm-ghost small', 'back',
        s.answer === 'Esc' && r.phase === 'ask' ? 'Shift+Esc' : 'Esc');
      const dots = el('div', 'lm-turns');
      for (let i = 0; i < n; i++) {
        const mark = r.history[i];
        dots.append(el('i', mark || (i === r.history.length ? 'current' : '')));
      }
      dots.append(el('b', '', r.history.length + '/' + n));
      header.append(back, dots, el('span', '', 'Practice · no light lost'));
      const main = el('div', 'lm-fightpage lm-task');
      const question = el('div', 'lm-q');
      const lab = r.job ? 'Step ' + (r.history.length + (r.phase === 'hit' ? 0 : 1)) + ' of ' + n :
        n === 1 ? 'Warm-up' : s.recheck ? 'Recall check' : 'First pass';
      const tag = micro((s.card ? topic(s.card) : names[s.deck]) + ' · ' + lab, 'lm-tag');
      tag.style.color = labels[voice[s.deck]][3];
      question.append(tag, el('h2', '', s.prompt));
      if (s.context) question.append(el('pre', 'lm-task-code', s.context));
      const brief = el('aside', 'lm-brief');
      brief.append(micro(r.job ? 'Your objective' : 'Your practice'), el('b', '', title(r)));
      if (r.job) {
        const last = r.job.steps[r.history.length - 1];
        brief.append(el('span', '', r.job.goal));
        if (last) brief.append(micro('Last result'), el('code', '', last.result));
      } else {
        const n = r.coach.items.length;
        brief.append(el('span', '', n === 1 ? 'One familiar question.' : s.recheck ?
          'Use the same skills again without help. The situation may change.' :
          'You’ll use these ' + n + ' skills again after other questions.'));
        if (!s.recheck) brief.append(micro('Why this one'), el('span', '', s.reason));
      }
      const box = el('div', 'lm-task-box');
      box.setAttribute('role', 'group');
      main.append(question, brief, box);
      ui.append(header, main);
      if (r.phase === 'ask') {
        field(r, box);
        return;
      }
      box.setAttribute('role', 'status');
      if (r.phase === 'hit') {
        const label = r.job ? s.result : s.recheck ? 'Recalled without help' : 'Correct';
        box.append(el('b', 'lm-task-good', '✓  ' + r.typed), el('span', '', label));
      } else {
        const compare = el('div', 'lm-task-compare');
        if (r.typed) compare.append(el('s', '', r.typed), ico('right'));
        compare.append(el('code', '', s.answer));
        box.append(compare);
        const card = s.card || gmCard(s.id);
        const why = card && confusedWith(card, r.typed);
        const explanation = why || (r.job ? s.hint : s.result);
        if (explanation) box.append(el('span', '', explanation));
        box.append(btn(r.job ? 'Try this step again' : r.result ? 'See results' : 'Next question',
          ask, 'lm-primary', 'right', 'Enter'));
      }
      api.focus();
    }

    function recap(r) {
      const { clean, earned, won, shortcut } = r.result;
      const box = el('section', 'lm-mission-result');
      box.setAttribute('aria-live', 'polite');
      box.append(micro(r.job ? r.job.title : 'Recall check', 'gold'));
      if (r.coach) {
        const report = reviewed(r);
        const score = report.checked ? report.recalled : report.first;
        box.append(el('h2', '', score + ' of ' + report.total + ' from memory'));
        if (report.checked) {
          box.append(el('p', '', report.first + ' right on the first pass · ' + report.recovered +
            ' recovered · ' + report.remaining + ' to revisit'));
        } else box.append(el('p', '', 'One practice turn. A later check needs another skill.'));
      } else {
        box.append(el('h2', '', 'Mission complete'), el('p', '', r.job.outcome));
        box.append(el('strong', '', clean + ' of ' + count(total(r), 'step') + ' unaided'));
      }
      const rows = el('div', 'lm-task-rows');
      const items = r.job ? r.job.steps : r.coach.items;
      items.forEach((item, i) => {
        const row = el('div');
        const status = r.job ? r.history[i] === 'clean' ? 'Unaided' : r.history[i] === 'miss' ? 'Corrected' : 'Clue used' :
          item.check === 'clean' ? item.first === 'clean' ? 'Twice' : 'Recovered' :
          item.check === null && item.first === 'clean' ? 'Once' : 'Revisit';
        const clean = r.job ? r.history[i] === 'clean' : (item.check || item.first) === 'clean';
        row.classList.toggle('clean', clean);
        row.append(ico(clean ? 'check' : 'reset'), el('code', '', r.job ? item.answer : text(item.card)),
          el('span', '', r.job ? item.prompt : item.card.desc), el('small', '', status));
        rows.append(row);
      });
      box.append(rows);
      if (earned || shortcut) {
        const rewards = [];
        if (shortcut) rewards.push(state().training.shortcut ? 'Guardian shortcut on your next floor' : 'Guardian shortcut open');
        if (earned) rewards.push('+1 sonar ping');
        if (shortcut) rewards.push('Press G on the map to select the crown');
        else rewards.push(state().run ? 'Ready on the map' : 'Ready for your next dive');
        const reward = el('strong', 'lm-task-prize', rewards.join(' · '));
        reward.prepend(ico(shortcut ? 'crown' : 'sonar'));
        box.append(reward);
      }
      box.append(el('small', '', 'Practice only · Your scheduled reviews are unchanged.'));
      const more = btn('More missions', () => quit(true), 'lm-ghost', 'anchor', 'M');
      const back = btn(api.returnLabel(), () => quit(false), 'lm-primary', 'back', 'Enter');
      box.append(actions(back, btn(won ? 'Play again' : 'Retry', retry, 'lm-ghost', 'reset', 'R'), more));
      ui.append(box);
      api.focus();
    }
    function retry() {
      launch(round.job ? { job: round.job } : { coach: round.coach });
    }
    function key(e) {
      if (e.defaultPrevented || e.target?.tagName === 'INPUT' || e.repeat) return;
      if (e.target?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.key === 'Escape' || (round.phase === 'done' && e.key.toLowerCase() === 'm')) {
        e.preventDefault();
        quit(round.phase !== 'done' || e.key !== 'Escape');
      } else if (round.phase === 'done' && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        retry();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (round.phase === 'done') quit(false);
        else if (round.phase === 'miss') ask();
        else if (round.phase === 'ask') ui.querySelector('input')?.focus();
      } else if (round.phase === 'ask' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.isComposing) {
        const input = ui.querySelector('input');
        if (!input) return;
        e.preventDefault();
        input.focus();
        if (input.value.length < input.maxLength) {
          input.setRangeText(e.key, input.selectionStart, input.selectionEnd, 'end');
          input.dispatchEvent(new Event('input'));
        }
      }
    }
    return { board, render, feature, key, scene, stop() { round = null; } };
  }
  return { mount, plan, finish, checkpoint };
})();
