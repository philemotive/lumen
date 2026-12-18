#!/usr/bin/env node
// Checks the Lumen question variants in static/asks/<deck>.js against the real cards.
//   node tools/check_asks.cjs [deck ...]      prints every problem, exits 1 if there is one
// Rules: every card has at least 4 exam tasks (p: a short situation, c: material such as a screen,
// a file or code), no reworded theory (t), no question contains its answer, a task with its own answer (a)
// never asks for another card's answer, no duplicates, no keys without a card, short texts.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const STATIC = path.join(__dirname, '..', 'static');
const DECKS = ['linux', 'nvim', 'tmux', 'net', 'git', 'c'];
// Exam-style targets (q 110, s 180) are not enforced yet: the current questions were written for these.
const LIMIT = { q: 170, s: 260, code: 400 };
const LINES = 8;
// Real code (a statement, a call with arguments, an assignment, an array access) stands in the code block, never in the sentence.
const CODE = /\);|["\d];|\w\((?!s\))[^)\s][^)]*\)|\w+ (?:=|==|[-+*|&]=) \S|\w\[[^\]]*\]|#define \w+ \w|<\w+>/;
// A question never names the tool of its answer: "use dig" is half of the answer.
const TOOLS = /(?<![\w./-])(dig|curl|wget|nc|lsof|netstat|scp|nmap|openssl|iperf3|tcpdump|mtr|traceroute|nslookup|dscacheutil|networksetup|awk|sed|grep|xargs|cut|uniq|jq|rsync|chmod|chown|systemctl|journalctl|crontab|nohup|pkill|gzip|ssh)(?![\w-])/gi;
const ARGUMENT = new Set(['history | grep ssh']);   // here the word is what you look for
const namesTool = (key, a) => (ARGUMENT.has(key) ? null : [...((a.s || '') + ' ' + a.q).matchAll(TOOLS)].map(m => m[0].toLowerCase()).find(t => (key.toLowerCase().match(TOOLS) || []).includes(t)));

// What you have to know yourself never stands in the question, even when it looks like a name or a number.
const KNOW = {
  'curl ifconfig.me': /ifconfig/i, 'cat /etc/hosts': /\/etc|hosts\b/i, 'ipconfig getifaddr en0': /\ben0/i, 'ifconfig en0': /\ben0/i,
  'sudo tcpdump -i en0 port 53': /\ben0|\b53\b/i, 'openssl s_client -connect example.org:443': /\b443\b/, 'nc -zv server 443': /\b443\b/,
  "curl -H 'Accept: application/json' https://api.example.org": /Accept:|application\//i, "curl -X POST -d 'name=ada' https://example.org/form": /\bPOST\b/,
  'ssh -D 1080 you@server': /SOCKS/i, 'chmod -R 755 public': /\b755\b/, 'chmod 644 notes.txt': /\b644\b/, 'chmod 600 id_rsa': /\b600\b/,
  'ssh-keygen -t ed25519': /ed25519/i, 'export EDITOR=nvim': /\bEDITOR\b/, 'source ~/.bashrc': /bashrc/i, "alias ll='ls -la'": /\bls\b/, 'watch -n 2 df -h': /\bdf\b/,
  'tmux source-file ~/.tmux.conf': /tmux\.conf/, 'bind r source-file ~/.tmux.conf': /tmux\.conf/, "tmux display -p '#S'": /#S/,
  'echo ".env" >> .gitignore': /gitignore/i, 'git remote add origin git@github.com:you/app.git': /\borigin\b/, 'git push -u origin main': /\borigin\b/,
  'git push origin v1.0': /\borigin\b/, 'git stash apply stash@{1}': /stash@|\bstash\b/i, 'git update-ref refs/heads/test HEAD': /refs\/|update-ref/, 'cat .git/HEAD': /\.git\/HEAD/,
  'git log --pretty=format:"%h %an %s"': /%[a-z]/, ':%norm A;<CR>': /\bA;|norm/,
};

function load() {
  const noop = () => {};
  const ctx = vm.createContext({
    window: {}, document: { addEventListener: noop, body: { append: noop } }, el: () => ({ remove: noop }),
    DB: { cards: [] }, view: 'lumen', hero: () => ({}), saveHero: noop, SFX: {}, TideLab: { voices: Array(6).fill([]) },
    grooveStart: noop, grooveStop: noop, grooveSet: noop, sfx: noop, gmXpAdd: noop, toast: noop, gmQuest: noop,
    lsGet: (_, v) => v, clearInterval: noop, setInterval: noop, addEventListener: noop, sent: s => s,
    shuffle: a => a.slice(), pick: a => a[0], rand: () => 0, performance: { now: () => 0 }, setTimeout: noop,
  });
  const files = ['vim.js', 'linux.js', 'c.js', 'c-dive.js', 'git.js', 'tmux.js', 'net.js', 'path.js', 'world.js',
    'concepts.js', ...DECKS.map(d => 'asks/' + d + '.js').filter(f => fs.existsSync(path.join(STATIC, f))),
    'js/04-decks.js', 'js/23-levels.js', 'js/26-packs.js', 'js/31-confuse.js', 'js/35-run.js', 'js/42-learn.js',
    'js/43-flow.js', 'js/45-time.js', 'js/57-pace.js', 'js/58-relay.js', 'js/64-lumen-tactics.js',
    'js/64-lumen-missions.js', 'js/64-lumen-coach.js', 'js/64-lumen-training.js', 'js/64-lumen-intents.js', 'js/64-lumen-relics.js', 'js/65-lumen.js'];
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(STATIC, f), 'utf8'), ctx, { filename: f });
  return vm.runInContext(`buildDecks(); ({ cards: gmPool().map(gmDiveCard), Lumen, asks: window.TA_ASKS || {},
    said: c => [c.keys, ...(c.altKeys || [])].map(k => relayKeys({ ...c, keys: k }).trim().replace(/\\s+/g, ' ')) })`, ctx);
}

function check(decks = DECKS) {
  const { cards, Lumen, asks, said } = load();
  const problems = [];
  const stats = {};
  for (const deck of decks) {
    const own = cards.filter(c => c.deck === deck);
    const table = asks[deck];
    stats[deck] = { cards: own.length, done: 0, questions: 0, transfer: 0 };
    const owner = new Map();
    for (const c of own) for (const k of said(c)) if (!owner.has(k)) owner.set(k, c);
    if (!table) { problems.push(`${deck}: static/asks/${deck}.js is missing or does not set TA_ASKS.${deck}`); continue; }
    const keys = new Set(own.flatMap(c => [(c.base || c).keys, (c.base || c).keys + '@' + c.ctx]));
    for (const k of Object.keys(table)) if (!keys.has(k)) problems.push(`${deck} '${k}': no card has these keys`);
    const shared = k => own.filter(x => (x.base || x).keys === k).length > 1;
    for (const c of own) {
      // Cards sharing their keys need their own 'keys@mode' list, except one of them may keep the plain key.
      const plain = (c.base || c).keys, k = table[plain + '@' + c.ctx] ? plain + '@' + c.ctx : plain;
      const raw = table[k] || [], at = `${deck} '${k}'`;
      if (shared(plain) && k === plain && own.some(x => x !== c && (x.base || x).keys === plain && !table[plain + '@' + x.ctx]))
        problems.push(`${at} (${c.ctx}): shares its keys with another card; give one of them its own '${plain}@<mode>' list`);
      if (!raw.length) { problems.push(`${at}: no questions`); continue; }
      const ok = Lumen.asksOf(c);
      stats[deck].questions += raw.length;
      if (ok.length < raw.length) {
        for (const a of raw.filter(a => !ok.includes(a))) problems.push(`${at}: dropped (answer leaks or bad shape): ${JSON.stringify(a)}`);
      }
      if (ok.length < 4) problems.push(`${at}: only ${ok.length} usable questions, needs 4`);
      if (ok.filter(a => a.k !== 't').length < 2) problems.push(`${at}: needs at least 2 practice tasks (p or c)`);
      const seen = new Set([String(c.desc).trim().toLowerCase()]);
      for (const a of raw) {
        const q = String(a.q || '').trim();
        const full = ((a.s || '') + ' ' + q).trim().toLowerCase();   // the situation makes the difference, not only the last sentence
        if (seen.has(full) || (!a.s && seen.has(q.toLowerCase()))) problems.push(`${at}: duplicate or same as the card task: ${q}`);
        seen.add(full);
        if (a.k === 't') problems.push(`${at}: textbook question, it needs a real situation: ${q}`);
        else if (!a.s) problems.push(`${at}: no situation: ${q}`);
        if ((a.code ? /\);|#define \w+ \w/ : CODE).test((a.s || '') + ' ' + a.q)) problems.push(`${at}: code in the sentence, it belongs in the code block: ${q}`);
        for (const f of ['q', 's', 'code']) if (a[f] && a[f].length > LIMIT[f]) problems.push(`${at}: ${f} longer than ${LIMIT[f]}: ${a[f].slice(0, 60)}…`);
        if (deck !== 'c' && namesTool(plain, a)) problems.push(`${at}: names the tool of its answer (${namesTool(plain, a)}): ${q}`);
        if (KNOW[plain]?.test((a.s || '') + ' ' + a.q)) problems.push(`${at}: tells something you have to know: ${q}`);
        if (a.k === 'p' && !a.s) problems.push(`${at}: practice question without a situation: ${q}`);
        if (a.k === 'c' && !a.code) problems.push(`${at}: code question without code: ${q}`);
        if (a.code && a.code.split('\n').length > LINES) problems.push(`${at}: code longer than ${LINES} lines: ${q}`);
        if (a.a) {
          stats[deck].transfer++;
          const other = [a.a, ...(a.alt || [])].map(k => said({ ...c, keys: k, altKeys: [] })[0])
            .map(k => owner.get(k)).find(x => x && x !== c);
          if (other) problems.push(`${at}: its answer ${a.a} is the answer of another card (${other.keys})`);
        }
      }
      if (ok.length >= 4) stats[deck].done++;
    }
  }
  return { problems, stats };
}

module.exports = { check, DECKS };

if (require.main === module) {
  const want = process.argv.slice(2);
  const { problems, stats } = check(want.length ? want : DECKS);
  for (const p of problems) console.log(p);
  for (const [d, s] of Object.entries(stats)) console.log(`${d}: ${s.done}/${s.cards} cards complete, ${s.questions} questions, ${s.transfer} with their own answer`);
  process.exit(problems.length ? 1 : 0);
}
