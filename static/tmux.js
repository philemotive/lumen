// tmux cards: sessions that outlive your terminal, windows, panes, copy mode, the config and scripting.
// t(command, task, use case, example output, parts, extra)
//   key bindings are real keys in vim notation ({ keys: true }): <C-b>d is ctrl+b, let go, then d.
//   commands are typed in the shell (or after <C-b>: inside tmux, without the word tmux).
// the sets are the units, in the order they are taught.
(() => {
const t = (k, d, w, m, parts, x) => Object.assign({ k, d, w, m, parts }, x);
const K = { keys: true };
const P = ['<C-b>', 'the prefix: press ctrl+b, let go, then the next key'];

window.TA_TMUX = {
  'sessions': [
    t('tmux', 'start the tmux server with a new session', 'the first step: everything you run in it keeps running when you leave.', '(a new terminal with a green status bar at the bottom)', [['tmux', 'terminal multiplexer: terminals inside one terminal']]),
    t('tmux new -s work', 'create a new session named work', 'one named session per project, so you find it again.', '(a new session; the status bar shows [work])', [['new', 'a new session'], ['-s', 'its name follows'], ['work', 'the name']], { alt: ['tmux new-session -s work'] }),
    t('<C-b>d', 'detach the client from the session; the session keeps running (detach-client)', 'close the laptop, lose the ssh connection: the session lives on.', '[detached (from session work)]', [P, ['d', 'detach']], K),
    t('tmux ls', 'list all sessions', 'which sessions are there, and which one is attached?', 'work: 2 windows (created Tue Dec  1 10:02:11)\nlogs: 1 windows (created Tue Dec  1 09:40:03)', [['ls', 'list sessions']], { alt: ['tmux list-sessions'] }),
    t('tmux attach', 'attach to the most recent session', 'you only have one session, or you want the last one: no name needed.', '(your last session, as you left it)', [['attach', 'connect this terminal to a session']], { alt: ['tmux a', 'tmux attach-session'] }),
    t('tmux attach -t work', 'attach to the session work', 'back exactly where you left: same windows, same running programs.', '(your session, as you left it)', [['attach', 'connect this terminal to a session'], ['-t', 'the target follows'], ['work', 'the session']], { alt: ['tmux a -t work', 'tmux attach-session -t work'] }),
    t('tmux new -d -s logs', 'create a session named logs detached, without attaching to it', 'set up a session for a long job and stay where you are.', '(no output)   tmux ls shows logs', [['new', 'a new session'], ['-d', 'detached: do not switch to it'], ['-s logs', 'named logs']]),
    t('tmux new -A -s work', 'attach to the session work, or create it if it does not exist yet', 'one line for every day: in your shell alias or ssh login, it always lands in work.', '(the session work, new or as you left it)', [['new', 'a new session'], ['-A', 'attach instead if it already exists'], ['-s work', 'named work']], { alt: ['tmux new-session -A -s work'] }),
    t('tmux new -s api -c ~/app', 'create a session named api that starts in the folder ~/app', 'every new window of the session opens in the project folder.', '(a new session in ~/app)', [['new', 'a new session'], ['-s api', 'named api'], ['-c ~/app', 'the start directory']], { alt: ['tmux new -c ~/app -s api'] }),
    t('<C-b>s', 'choose a session from the session tree (choose-tree -s)', 'jump between projects without leaving tmux.', '(a list of sessions and their windows; enter picks one)', [P, ['s', 'sessions']], K),
    t('<C-b>$', 'rename the current session (rename-session)', 'a session called 0 says nothing; call it api.', '(rename-session) 0', [P, ['$', 'rename the session']], K),
    t('tmux switch -t logs', 'switch this client to the session logs (inside tmux)', 'jump to another project without detaching first.', '(the session logs)', [['switch', 'switch the client to another session'], ['-t logs', 'the target session']], { alt: ['tmux switch-client -t logs', 'tmux switchc -t logs'] }),
    t('tmux rename-session -t work api', 'rename the session work to api', 'the name should say what runs in it.', '(no output)   tmux ls shows api', [['rename-session', 'give a session a new name'], ['-t work', 'the session'], ['api', 'the new name']], { alt: ['tmux rename -t work api'] }),
    t('tmux kill-session -t work', 'kill the session work and all its windows', 'a project is done: clean up.', '(no output)   work is gone from tmux ls', [['kill-session', 'end a session'], ['-t work', 'the session work']]),
    t('tmux kill-session -a', 'kill every session except the current one', 'a pile of old sessions: keep this one, clean up the rest.', '(no output)   only your current session is left', [['kill-session', 'end sessions'], ['-a', 'all the others']]),
    t('tmux kill-server', 'kill the tmux server and every session', 'start over when tmux is in a strange state.', '(no output)   no sessions left', [['kill-server', 'stop the tmux server and all its sessions']]),
  ],
  'windows': [
    t('<C-b>c', 'create a new window (new-window)', 'one window for the editor, one for the server, one for git.', '(a new window; the status bar shows 0:bash 1:bash*)', [P, ['c', 'create a window']], K),
    t('<C-b>n', 'switch to the next window (next-window)', 'step through your windows.', '(the next window)', [P, ['n', 'next window']], K),
    t('<C-b>p', 'switch to the previous window (previous-window)', 'step back through your windows.', '(the previous window)', [P, ['p', 'previous window']], K),
    t('<C-b>1', 'select window 1 (select-window -t 1)', 'jump straight to a window by its number in the status bar.', '(window 1)', [P, ['1', 'the window number']], K),
    t('<C-b>l', 'switch to the last (previously used) window (last-window)', 'flip between the two windows you use right now.', '(the window before)', [P, ['l', 'last window']], K),
    t('<C-b>,', 'rename the current window (rename-window)', 'name windows by job: editor, server, logs.', '(rename-window) bash', [P, [',', 'rename the window']], K),
    t('<C-b>w', 'choose a window from the window tree (choose-tree -w)', 'find a window in a busy session, with a preview.', '(a tree of sessions and windows)', [P, ['w', 'windows']], K),
    t('<C-b>&', 'kill the current window (asks to confirm) (kill-window)', 'a window you do not need any more.', 'kill-window bash? (y/n)', [P, ['&', 'kill the window']], K),
  ],
  'panes': [
    t('<C-b>%', 'split the pane horizontally: two panes side by side (split-window -h)', 'code on the left, the running tests on the right.', '(two panes side by side)', [P, ['%', 'split left and right']], K),
    t('<C-b>"', 'split the pane vertically: two panes stacked top and bottom (split-window -v)', 'the editor above, a shell below.', '(two panes, one above the other)', [P, ['"', 'split top and bottom']], K),
    t('<C-b>o', 'select the next pane (select-pane -t :.+)', 'move between panes without the mouse.', '(the next pane is active)', [P, ['o', 'other pane']], K),
    t('<C-b>q', 'display the pane numbers (display-panes)', 'which pane is which number? (press the number to jump)', '(big numbers over each pane for a moment)', [P, ['q', 'show pane numbers']], K),
    t('<C-b>z', 'zoom the pane to full window, or unzoom it (resize-pane -Z)', 'read a long log in one pane, then go back to your layout.', '(the pane fills the window; Z in the status bar)', [P, ['z', 'zoom']], K),
    t('<C-b>x', 'kill the current pane (asks to confirm) (kill-pane)', 'a pane you do not need any more.', 'kill-pane 1? (y/n)', [P, ['x', 'kill the pane']], K),
    t('<C-b>!', 'break the pane out into a new window (break-pane)', 'a pane that got important deserves its own window.', '(the pane is now a new window)', [P, ['!', 'break the pane out']], K),
    t('<C-b><Space>', 'cycle to the next pane layout (next-layout)', 'try the built-in layouts: even, main and side, tiled.', '(the panes rearrange)', [P, ['<Space>', 'next layout']], K),
    t('<C-b>{', 'swap the pane with the previous one (swap-pane -U)', 'put the important pane on the left.', '(the two panes trade places)', [P, ['{', 'swap with the previous pane']], K),
  ],
  'copy mode': [
    t('<C-b>[', 'enter copy mode to scroll back, search and select (copy-mode)', 'read what scrolled away; q leaves copy mode.', '(a position indicator top right: [0/1532])', [P, ['[', 'copy mode']], K),
    t('<C-b>]', 'paste the most recent buffer (paste-buffer)', 'copy in copy mode, paste anywhere in tmux.', '(the copied text is typed into the pane)', [P, [']', 'paste the buffer']], K),
    t('tmux show-buffer', 'show the contents of the most recent paste buffer', 'see what is in the paste buffer.', 'ERROR disk full', [['show-buffer', 'the last copied text']], { alt: ['tmux showb'] }),
    t('tmux capture-pane -p -S -100', 'capture the last 100 lines of the pane and print them', 'save the output of a run to a file: add > out.txt.', 'make: *** [all] Error 2\n...', [['capture-pane', 'take what is in the pane'], ['-p', 'print it'], ['-S -100', 'start 100 lines back']]),
    t('tmux save-buffer out.txt', 'save the paste buffer to the file out.txt', 'keep the copied part of a log.', '(no output)   out.txt has the copied text', [['save-buffer', 'write the buffer to a file'], ['out.txt', 'the file']]),
    t('setw -g mode-keys vi', 'use vim keys in copy mode (a line for ~/.tmux.conf)', 'move with h j k l, search with /, select with v and y.', '(after reloading: vim keys in copy mode)', [['setw -g', 'a window option for every window'], ['mode-keys vi', 'vim keys in copy mode']]),
  ],
  'config & commands': [
    t('<C-b>:', 'open the tmux command prompt (command-prompt)', 'run any tmux command from inside: :split-window, :resize-pane ...', '(a prompt : in the status bar)', [P, [':', 'command prompt']], K),
    t('<C-b>?', 'list all key bindings (list-keys)', 'forgot a key? it is all in here; q leaves.', '(a scrollable list of bindings)', [P, ['?', 'list the keys']], K),
    t('tmux source-file ~/.tmux.conf', 'reload the tmux config', 'you changed ~/.tmux.conf: apply it without restarting.', '(no output)   the new settings are active', [['source-file', 'read and apply a config file'], ['~/.tmux.conf', 'your config']]),
    t('set -g mouse on', 'turn on the mouse: click panes, drag borders, scroll (a line for ~/.tmux.conf)', 'the first line most people put in their config.', '(after reloading: the mouse works)', [['set -g', 'a global option'], ['mouse on', 'mouse support']]),
    t('set -g prefix C-a', 'make ctrl+a the prefix instead of ctrl+b (a line for ~/.tmux.conf)', 'ctrl+a is easier to reach (screen users know it).', '(after reloading: ctrl+a is the prefix)', [['set -g prefix', 'the global prefix key'], ['C-a', 'ctrl+a']]),
    t('bind r source-file ~/.tmux.conf', 'bind prefix r to reload the config (a line for ~/.tmux.conf)', 'tweak the config and reload it with two keys.', '(after reloading: <prefix> r reloads)', [['bind r', 'a binding for prefix r'], ['source-file ~/.tmux.conf', 'what it runs']]),
    t('set -g base-index 1', 'number windows from 1, not 0 (a line for ~/.tmux.conf)', 'window 1 is then the key 1 on the left of the keyboard.', '(new windows start at 1)', [['set -g', 'a global option'], ['base-index 1', 'the first window is 1']]),
    t('set -g history-limit 50000', 'keep 50000 lines of scrollback (a line for ~/.tmux.conf)', 'long builds and logs: more to scroll back through.', '(after reloading: more scrollback)', [['history-limit', 'lines kept per pane'], ['50000', 'how many']]),
  ],
  'scripting & power moves': [
    t('tmux split-window -h', 'split the pane horizontally from the shell: two panes side by side', 'the same as <C-b>%, but you can put it in a script.', '(two panes side by side)', [['split-window', 'split the pane'], ['-h', 'horizontally: side by side']]),
    t('tmux split-window -v', 'split the pane vertically from the shell: one pane above the other', 'the same as <C-b>", but in a script: an editor on top, a shell below.', '(two panes, one above the other)', [['split-window', 'split the pane'], ['-v', 'vertically: one above the other']]),
    t('tmux new-window -n logs', 'open a new window named logs', 'a script that builds your whole workspace.', '(a new window logs)', [['new-window', 'a new window'], ['-n logs', 'named logs']]),
    t("tmux send-keys -t work 'make test' Enter", 'send the keys make test and Enter to the session work', 'start a command in another session from a script.', '(make test runs in work)', [['send-keys', 'type keys into a pane'], ['-t work', 'the target: session work'], ["'make test'", 'the text'], ['Enter', 'then press enter']]),
    t('tmux select-pane -t 1', 'select pane 1 (make it the active pane)', 'scripts and key bindings that jump to a pane.', '(pane 1 is active)', [['select-pane', 'choose the active pane'], ['-t 1', 'pane number 1']]),
    t('tmux resize-pane -D 5', 'resize the pane down by 5 lines', 'more room for the editor, less for the shell.', '(the border moves down)', [['resize-pane', 'change the pane size'], ['-D', 'down'], ['5', 'by 5 lines']]),
    t('tmux setw synchronize-panes on', 'synchronize panes: send your input to every pane of the window', 'run the same command on five servers in five panes.', '(what you type appears in all panes)', [['setw', 'a window option'], ['synchronize-panes on', 'send input to all panes']]),
    t('tmux list-panes', 'list the panes of the current window', 'their numbers and sizes, for scripts.', '0: [80x24] [history 512/50000] %0 (active)\n1: [79x24] [history 0/50000] %1', [['list-panes', 'the panes of the window']], { alt: ['tmux lsp'] }),
    t("tmux display -p '#S'", 'display the name of the current session', 'scripts that need to know where they run.', 'work', [['display -p', 'print a format'], ["'#S'", 'the session name']], { alt: ["tmux display-message -p '#S'"] }),
    t('tmux rename-window -t 1 api', 'rename window 1 to api from the shell', 'name windows from a setup script.', '(no output)   the status bar shows 1:api', [['rename-window', 'give a window a name'], ['-t 1', 'window 1'], ['api', 'the new name']]),
  ],
};
})();
