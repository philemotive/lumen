// Undertone's instruments are small state machines. They accept only the syntax
// below, never pass text to a shell, a compiler, the network or eval.
'use strict';
const TideLab = (() => {
  const regions = [
    // name, depth, position on chart, routes back toward the surface, musical root, hue shift
    ['Opal Shallows', 18, 12, 49, [], 50, 0],
    ['Glass Gardens', 64, 34, 24, [0], 53, -30],
    ['Ember Strait', 103, 34, 74, [0], 48, 34],
    ['The Blue Vault', 260, 55, 48, [1, 2], 55, 12],
    ['Singing Spires', 504, 71, 20, [3], 51, 56],
    ['Velvet Trench', 920, 71, 77, [3], 46, -47],
    ['Midnight Bloom', 2048, 86, 49, [4, 5], 45, 80],
  ].map(([name, depth, x, y, parents, root, hue]) => ({ name, depth, x, y, parents, root, hue }));
  const voices = [
    // topic, species, instrument, color
    ['linux', 'Sunbell', 'Bells', '#ffb691'],
    ['nvim', 'Silk ray', 'Lead', '#7cf2de'],
    ['tmux', 'Mirror squid', 'Chords', '#dfb4ff'],
    ['net', 'Lantern shoal', 'Echo', '#ffda7c'],
    ['git', 'Cloud whale', 'Bass', '#9ac6ff'],
    ['c', 'Ribbon eel', 'Drums', '#ff96bb'],
  ];
  const topics = ['Linux', 'Neovim', 'tmux', 'Network', 'Git', 'C'];
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const rotate = (a, n) => a.slice(n % a.length).concat(a.slice(0, n % a.length));
  const mask = (hits) =>
    range(16)
      .map((i) => (hits.includes(i) ? '1' : '0'))
      .join('');
  const beat = (start, step, end = 16) =>
    mask(range(16).filter((i) => i >= start && i < end && (i - start) % step === 0));
  const dirs = ['lagoon', 'kelp', 'vents', 'caves', 'shelf', 'dunes', 'ruins'];
  const notes = ['do', 're', 'mi', 'sol', 'la'];
  const base = (j, v) =>
    rotate(
      [
        '1001001010100010',
        '1010100100101000',
        '1000000010000000',
        '0000100100001001',
        '1000001000100010',
        '1000100010001000',
      ][v],
      (j * (v + 1)) % 5
    );
  function seed(j, v) {
    const s = { bar: base(j, v), moves: 0 };
    if (v === 0) Object.assign(s, { dir: '', seen: false, heard: '', file: j % 2 ? 'tide' : 'dawn' });
    if (v === 1) {
      const phrase = rotate(['do', 'mi', 'sol', 're', 'la'], j);
      phrase.splice(1 + (j % 4), 0, j < 3 ? 'hiss' : 'buzz');
      if (j >= 3) phrase.splice(j % 2 ? 0 : 5, 0, 'hiss');
      const line = phrase.join(' ');
      Object.assign(s, { line, target: phrase.filter((n) => notes.includes(n)).join(' '), pos: 0, undo: [] });
    }
    if (v === 2) {
      // A leaf is a single pane. Preorder % or " splits it into two children.
      const goals = ['%..', '"..', '%"...', '"%...', '%."..', '"%..%..', '%"..%..'];
      Object.assign(s, { layout: '.', active: 0, goal: goals[j] });
    }
    if (v === 3) {
      const ip = '192.0.2.' + (24 + 7 * j),
        host = dirs[j] + '.test';
      Object.assign(s, {
        ip,
        host,
        count: 2 + ((j + 1) % 4),
        resolved: false,
        reverse: j === 2 || j === 4,
        pulses: 0,
      });
    }
    if (v === 4) {
      const side = ['song', 'vine', 'spark', 'blue', 'bell', 'dusk', 'glow'][j];
      Object.assign(s, {
        side,
        on: j === 0 ? 'main' : side,
        staged: false,
        commit: '',
        merged: false,
        dirty: j >= 3,
      });
    }
    if (v === 5) {
      const [a, d, n] = [
        [0, 4, 16],
        [1, 4, 16],
        [2, 3, 16],
        [0, 2, 12],
        [3, 4, 15],
        [1, 2, 14],
        [2, 3, 13],
      ][j];
      Object.assign(s, { a, d, n, goal: beat(a, d, n), bar: beat(0, 1), start: 0, stride: 1, end: 16 });
    }
    return s;
  }

  // Every instrument exposes a live objective, an optional next move, and
  // a manual of usable operations. An operation is valid even off the route.
  function guide(j, v, s) {
    let title, goal, next, keys;
    if (v === 0) {
      const here = s.dir === dirs[j],
        file = s.file + '.seq';
      title = [
        'Find the bells',
        'Copy the tide',
        'Find the bells',
        'Copy the tide',
        'Filter the song',
        'Copy the tide',
        'Filter the song',
      ][j];
      keys = [
        ['ls', 'List the files here'],
        ['pwd', 'Print your location'],
        ['cd ..', 'Go up one folder'],
      ];
      if (!s.dir) {
        goal =
          'A bell recording is hidden in ' +
          dirs[j] +
          '/. ' +
          (s.seen ? 'Enter that folder.' : 'List the reef folders to begin.');
        next = s.seen ? 'cd ' + dirs[j] : 'ls';
        if (s.seen) keys.push(...folders(j).map((d) => ['cd ' + d, 'Enter ' + d + '/']));
      } else {
        goal = here
          ? 'List the recordings in ' + s.dir + '/.'
          : 'The bells are in ' + dirs[j] + '/. Go back up one folder.';
        next = here ? 'ls' : 'cd ..';
        if (s.seen) {
          if (here) {
            if (j % 2) {
              goal = 'Copy ' + file + ' to live.seq so the original stays safe.';
              next = 'cp ' + file + ' live.seq';
              keys.push([next, 'Copy a file to a new name']);
            } else if (j >= 4) {
              goal = 'Print only the lines containing chime from ' + file + '.';
              next = 'grep chime ' + file;
              keys.push([next, 'Find lines with a matching word']);
            } else {
              goal = 'Play ' + file + ' by printing its contents.';
              next = 'cat ' + file;
            }
          }
          keys.push(['cat dawn.seq', 'Read the dawn pattern'], ['cat tide.seq', 'Read the tide pattern']);
        }
      }
    }
    if (v === 1) {
      title = 'Cut the static';
      const fixed = s.line === s.target;
      const at = s.line.search(/hiss|buzz/);
      const n = at < 0 ? 0 : s.line.slice(0, at).split(' ').length - 1;
      goal = fixed
        ? 'The melody is clean. Write the buffer to save it.'
        : 'Remove ' +
          (j < 3 ? 'the noise word' : 'both noise words') +
          ' and keep the five notes. Move the cursor first.';
      next = fixed
        ? ':w'
        : at < 0
          ? 'u'
          : s.pos === at
            ? 'dw'
            : s.pos === 0 && n
              ? (n > 1 ? n : '') + 'w'
              : s.pos < at
                ? 'w'
                : '0';
      keys = [
        ['w', 'Next word'],
        ['b', 'Previous word'],
        ['dw', 'Delete a word and following space'],
        ['0', 'Start of line'],
        ['u', 'Undo'],
        [':w', 'Write the buffer'],
      ];
      if (n > 1) keys.push([n + 'w', 'Jump ' + n + ' words']);
    }
    if (v === 2) {
      title = 'Split the duet';
      const leaves = panes(s.layout),
        targets = panes(s.goal);
      const bad = leaves.find((p) => !targets.some((t) => t.path.startsWith(p.path)));
      const need = leaves.findIndex((p) => !targets.some((t) => t.path === p.path));
      const split = targets.find((t) => t.path.startsWith(leaves[s.active].path))?.path[
        leaves[s.active].path.length
      ];
      next = bad ? 'reset' : need === s.active ? 'C-b ' + split : 'C-b o';
      goal = bad
        ? 'That split goes the other way. Reset the layout and try the other axis.'
        : 'Match the outline. Split only the lit pane. Use Ctrl+B, release, then the second key.';
      keys = [
        ['C-b %', 'Side by side'],
        ['C-b "', '"Top and bottom'],
        ['C-b o', 'Focus the next pane'],
        ['reset', 'Restart this layout'],
      ];
    }
    if (v === 3) {
      title = 'Trace the echo';
      goal = !s.resolved
        ? s.reverse
          ? 'Find the name of ' + s.ip + ' with a reverse DNS lookup.'
          : 'Look up the short IP address for ' + s.host + '.'
        : 'Send exactly ' +
          s.count +
          ' pings to ' +
          (s.reverse ? 'the name you found.' : 'the address you found.');
      const query = s.reverse ? 'dig -x ' + s.ip : 'dig +short ' + s.host;
      const ping = 'ping -c ' + s.count + ' ' + (s.reverse ? s.host : s.ip);
      next = s.resolved ? ping : query;
      keys = [
        ['hostname', 'Read the local name'],
        [query, s.reverse ? 'Address → name' : 'Name → address'],
      ];
      if (s.resolved) keys.push([ping, 'Limit pings with -c']);
    }
    if (v === 4) {
      title = 'Join the currents';
      const onMain = s.on === 'main';
      goal = s.dirty
        ? 'Stage bass.seq on ' + s.side + ' before recording the change.'
        : s.staged
          ? 'Commit the staged bass line. Choose your message.'
          : !onMain
            ? 'The bass line is on ' + s.side + '. Switch to the receiving branch, main.'
            : 'Merge ' + s.side + ' into main to play both bass lines together.';
      next = s.dirty
        ? 'git add bass.seq'
        : s.staged
          ? 'git commit -m "bass"'
          : onMain
            ? 'git merge ' + s.side
            : 'git switch main';
      keys = [
        ['git status', 'Inspect the working tree'],
        ['git branch', 'List branches'],
        ['git switch ' + (onMain ? s.side : 'main'), 'Switch branches'],
        ['git merge ' + s.side, 'Merge into the current branch'],
      ];
      if (j >= 3)
        keys.push(['git add bass.seq', 'Stage the file'], ['git commit -m "bass"', 'Save the staged snapshot']);
    }
    if (v === 5) {
      title = 'Program the pulse';
      goal =
        'Make the lower row match the upper row. Start on beat ' +
        s.a +
        ', repeat every ' +
        s.d +
        ' steps and stop before ' +
        s.n +
        '.';
      next = 'int i = ' + s.a + '; i < ' + s.n + '; i += ' + s.d;
      keys = [
        ['int i = ' + s.a, 'First beat, counting from zero'],
        ['i < ' + s.n, 'Stop before this beat'],
        ['i += ' + s.d, 'Distance between hits'],
      ];
    }
    return { title, goal, next, keys };
  }
  function folders(j) {
    return rotate([dirs[j], dirs[(j + 3) % 7], dirs[(j + 1) % 7]], j + 1);
  }
  function panes(layout) {
    const list = [];
    let i = 0;
    function parse(x, y, w, h, path) {
      const index = i,
        k = layout[i++];
      if (k === '.') list.push({ x, y, w, h, index, path });
      else if (k === '%' || k === '"') {
        const a = k === '%' ? w / 2 : w,
          b = k === '"' ? h / 2 : h;
        parse(x, y, a, b, path + k + '0');
        parse(x + w - a, y + h - b, a, b, path + k + '1');
      }
    }
    parse(0, 0, 100, 100, '');
    return list;
  }
  function loop(text) {
    let header = text.trim();
    if (/^for\b/.test(header)) {
      const full = header.match(
        /^for\s*\(([^()]*)\)\s*(?:\{\s*hit\s*\(\s*i\s*\)\s*;\s*\}|hit\s*\(\s*i\s*\)\s*;)?$/
      );
      if (!full) return null;
      header = full[1].trim();
    }
    const m = header.match(
      /^int\s+i\s*=\s*(\d{1,2})\s*;\s*i\s*(<=?)\s*(\d{1,2})\s*;\s*(?:i\s*\+=\s*(\d{1,2})|i\s*\+\+|\+\+\s*i)\s*$/
    );
    if (!m) return null;
    const start = +m[1],
      end = +m[3] + Number(m[2] === '<='),
      stride = +(m[4] || 1);
    if (start > 15 || end > 16 || stride < 1 || start >= end) return null;
    return { start, end, stride, bar: beat(start, stride, end) };
  }
  function move(j, v, s, typed) {
    const cmd = typed.trim().replace(/\s+/g, ' ');
    const ok = (msg, done = false) => {
      s.moves++;
      return { ok: true, msg, done };
    };
    const no = (msg) => ({ ok: false, msg });
    if (v === 0) {
      const dir = cmd.replace(/^cd /, '').replace(/\/$/, '');
      if (cmd === 'ls' || cmd === 'ls -la') {
        s.seen = true;
        return ok(s.dir ? 'Two sequences found.' : 'Three folders surfaced.');
      }
      if (cmd === 'pwd') return ok('/reef' + (s.dir ? '/' + s.dir : ''));
      if (/^cd /.test(cmd)) {
        if (dir === '..' || dir === '/reef') {
          s.dir = '';
          s.seen = true;
          return ok('Back at /reef');
        }
        if (!s.dir && folders(j).includes(dir)) {
          s.dir = dir;
          s.seen = false;
          return ok('/reef/' + dir);
        }
        return no('No such folder here. List this directory with ls.');
      }
      if (!s.dir) return no('Use cd and a folder name to enter a folder.');
      const target = s.dir === dirs[j],
        file = s.file + '.seq';
      if (/^cat (dawn|tide)\.seq$/.test(cmd)) {
        s.heard = cmd.slice(4);
        s.bar = rotate(base(j, v), s.heard === 'tide.seq' ? 2 : 0);
        return ok(s.heard + '  ·  ' + s.bar, target && j < 4 && j % 2 === 0 && s.heard === file);
      }
      if (j % 2 && target && cmd === 'cp ' + file + ' live.seq') {
        s.bar = rotate(base(j, v), 2);
        return ok('live.seq created. ' + file + ' is still here.', true);
      }
      if (j >= 4 && j % 2 === 0 && target && cmd.replace(/['"]/g, '') === 'grep chime ' + file)
        return ok('chime  ' + s.bar, true);
      return no('Check the file name and command. Open the guide to inspect your tools.');
    }
    if (v === 1) {
      if (cmd === ':w' || cmd === ':wq')
        return s.line === s.target
          ? ok('Written. Five notes in tune.', true)
          : no('The recording needs to read “' + s.target + '”. Undo with u.');
      if (cmd === 'u') {
        const last = s.undo.pop();
        if (!last) return no('Nothing to undo yet.');
        [s.line, s.pos] = last;
      } else {
        if (!/^(?:[1-9]\d?)?(?:w|b|h|l|0|\$|x|dw)$/.test(cmd))
          return no('Try a motion like w or 2w, then dw to delete a word.');
        const before = [s.line, s.pos];
        const action = cmd.replace(/^[1-9]\d?/, '');
        for (let i = 0; i < Number(cmd.slice(0, cmd.length - action.length) || 1); i++) {
          const rest = s.line.slice(s.pos),
            jump = rest.match(/^(?:\S+\s*|\s+)/)?.[0].length || 1;
          if (action === 'w') s.pos += jump;
          if (action === '0') s.pos = 0;
          if (action === '$') s.pos = s.line.length - 1;
          if (action === 'b') s.pos = s.line.slice(0, s.pos).replace(/\S+\s*$/, '').length;
          if (action === 'h') s.pos--;
          if (action === 'l') s.pos++;
          if (action === 'dw' || action === 'x') {
            s.line = s.line.slice(0, s.pos) + rest.slice(action === 'dw' ? jump : 1);
          }
          s.pos = Math.max(0, Math.min(s.line.length - 1, s.pos));
        }
        if (before[0] !== s.line) s.undo.push(before);
      }
      s.bar = mask(s.line.split(' ').map((word, i) => i * 2 + (notes.indexOf(word) < 0 ? 1 : 0)));
      return ok(
        cmd === 'u'
          ? 'Last change undone.'
          : s.line === s.target
            ? 'Clean take. Save with :w.'
            : 'Cursor at column ' + (s.pos + 1) + '.'
      );
    }
    if (v === 2) {
      const key = cmd.replace(/^(?:<C-b>|C-b|Ctrl\+B)\s*/i, '');
      if (key === cmd || !['%', '"', 'o'].includes(key))
        return no('Press Ctrl+B first or type C-b followed by the key.');
      const ps = panes(s.layout);
      if (key === 'o') {
        s.active = (s.active + 1) % ps.length;
        return ok('Pane ' + (s.active + 1) + ' in focus.');
      }
      if (ps.length >= 4) return no('Four panes already. Reset to try a different layout.');
      const i = ps[s.active].index;
      s.layout = s.layout.slice(0, i) + key + '..' + s.layout.slice(i + 1);
      s.active++;
      s.bar = beat(0, Math.floor(16 / (ps.length + 1)));
      return ok(ps.length + 1 + ' panes · focus moves to the new pane.', s.layout === s.goal);
    }
    if (v === 3) {
      if (cmd === 'hostname') return ok('hydrophone-' + (j + 1));
      if (
        (!s.reverse && ['dig +short ' + s.host, 'dig ' + s.host + ' +short', 'host ' + s.host].includes(cmd)) ||
        (s.reverse && ['dig -x ' + s.ip, 'host ' + s.ip].includes(cmd))
      ) {
        s.resolved = true;
        return ok(s.host + ' → ' + s.ip);
      }
      const m = cmd.match(/^ping -c ?(\d+) (\S+)$/);
      if (!m) return no('Use a DNS lookup or a counted ping. These addresses only exist in the simulation.');
      if (!s.resolved) return no('Resolve the destination first.');
      if (m[2] !== (s.reverse ? s.host : s.ip))
        return no('Use the ' + (s.reverse ? 'name' : 'address') + ' returned by the lookup.');
      s.pulses = Math.min(16, +m[1]);
      if (!s.pulses) return no('Use a positive count.');
      s.bar = mask(range(s.pulses).map((i) => Math.floor((i * 16) / s.pulses)));
      return ok(s.pulses + ' replies received · 0% lost', s.pulses === s.count);
    }
    if (v === 4) {
      const main = s.on === 'main';
      if (cmd === 'git branch') return ok((main ? '* ' : '') + 'main   /   ' + (!main ? '* ' : '') + s.side);
      if (cmd === 'git status')
        return ok('On ' + s.on + ' · ' + (s.dirty ? 'modified' : s.staged ? 'staged' : 'clean'));
      if (['git add bass.seq', 'git add .', 'git add -A'].includes(cmd)) {
        if (!s.dirty) return no('No unstaged changes.');
        s.dirty = false;
        s.staged = true;
        return ok('Staged bass.seq. Give this snapshot a message.');
      }
      if (/^git commit -m (?:".+"|'.+'|\S+)$/.test(cmd)) {
        if (!s.staged) return no('Stage a change before committing.');
        s.staged = false;
        s.commit = cmd.slice(14, 86);
        return ok('Snapshot saved on ' + s.side + '.');
      }
      const sw = cmd.match(/^git (?:switch|checkout) (\S+)$/);
      if (sw) {
        if (![s.side, 'main'].includes(sw[1])) return no('List both branches with git branch.');
        if (s.staged || s.dirty)
          return no('The other branch would overwrite bass.seq. Commit your changes first.');
        s.on = sw[1];
        s.bar = rotate(base(j, v), s.on === 'main' ? 0 : 2);
        return ok('HEAD → ' + s.on);
      }
      if (cmd === 'git merge ' + s.side) {
        if (!main) return no('Already on ' + s.side + '. Switch to main to receive this branch.');
        s.merged = true;
        s.bar = mask([0, 3, 6, 8, 11, 14]);
        return ok('Both histories meet on main.', true);
      }
      return no('Check the branch and command. Try git status.');
    }
    const plan = loop(cmd);
    if (!plan) return no('Use int i = start; i < end; i += step with a positive step and beats 0–15.');
    Object.assign(s, plan);
    return ok(
      'Hits on ' +
        range(16)
          .filter((i) => s.bar[i] === '1')
          .join(' · '),
      s.bar === s.goal
    );
  }
  return {
    regions,
    voices,
    topics,
    range,
    rotate,
    beat,
    mask,
    base,
    notes,
    seed,
    guide,
    move,
    panes,
    loop,
    folders,
  };
})();
