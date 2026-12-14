// Short, scripted practice runs. An ID is the original collectible, even when
// the exercise changes its arguments or asks about a different C snippet.
// The output is part of the exercise. No input is ever run as code.
'use strict';
const LumenMissions = (() => {
  const subjects = { l: 'linux', n: 'nvim', i: 'nvim', t: 'tmux', w: 'net', g: 'git', c: 'c' };
  function step(id, context, prompt, answers, hint, result) {
    const [answer, ...alt] = Array.isArray(answers) ? answers : [answers];
    return { id, deck: subjects[id[0]], context, prompt, answer, alt, hint, result };
  }
  function route(id, title, goal, outcome, ...steps) {
    const decks = [...new Set(steps.map(s => s.deck))];
    return { id, title, goal, outcome, decks, steps };
  }

  const stdio = ['stdio.h', '<stdio.h>', '#include <stdio.h>', '#include<stdio.h>'];
  const insertEnd = ['Esc', 'esc', 'ESC', '<Esc>', '<esc>', '<ESC>', 'C-[', '<C-[>', 'Ctrl+[', 'Ctrl-['];
  const write = [':w', ':write', ':wr', ':wri', ':writ'];
  const saveQuit = [':wq', ':x', ':xit', ':exit', 'ZZ'];
  const newSession = ['tmux', 'tmux new', 'tmux new-session'];
  const named = name => [`tmux new -s ${name}`, `tmux new-session -s ${name}`];
  const init = ['git init', 'git init .'];
  const stage = file => [`git add ${file}`, `git add -- ${file}`, `git add ./${file}`];
  const lookup = name => [`dig ${name}`, `dig ${name}.`, `dig ${name} A`, `dig A ${name}`, `dig -t A ${name}`];

  const bank = [
    // The first six cards open three different jobs, two cards apiece.
    route('terminals', 'Twin terminals', 'Find the machine and folder behind an unlabelled prompt.',
      'The recording came from /Users/jo/tides/field on skiff-02.',
      step('w:hostname', 'Two Macs share the prompt jo $. Only one holds the field recording.',
        'Print this machine’s network name.', 'hostname',
        'The name belongs to the host. Several accounts may share it.', 'skiff-02'),
      step('l:pwd', 'skiff-02 · Both the archive and the field folder contain tide.csv.',
        'Print the full path of the current folder before choosing a copy.', ['pwd', 'pwd -L', 'pwd -P'],
        'The shell calls your current folder the working directory.', '/Users/jo/tides/field')),

    route('logbook', 'Fresh logbook', 'Give a new expedition a persistent terminal and local version history.',
      'The expedition has a terminal it can return to and an empty repository for its first entry.',
      step('t:tmux', 'Plain shell · ~/voyage · No sessions yet',
        'Start a session here and let the program choose a name.', newSession,
        'Running the multiplexer by itself creates a session.', 'Session 0 opens a shell in ~/voyage.'),
      step('g:git init', '~/voyage · This empty directory is outside any repository.',
        'Create a local repository here. Use the default branch settings.', init,
        'Initialize the current directory before staging files.', 'Git created ~/voyage/.git. There are no commits yet.')),

    route('declaration', 'Missing header', 'Repair the include line in a small C report.',
      'The report now has the declarations it needs to write to the output stream.',
      step('c:#include <stdio.h>', 'FILE *out = stdout;\nfputs("ready", out);',
        'Which standard header declares everything this code uses?', stdio,
        'Both output operations and file streams belong to the same library.', 'The missing header is <stdio.h>.'),
      step('n:i', 'Normal mode · #include <> · The cursor is on >.',
        'Which single key lets you type the header name inside the brackets?', 'i',
        'Begin inserting just before the character under the cursor.', 'The editor fills in the name. The line reads #include <stdio.h>.')),

    // These follow the next available cards, including the Linux and network
    // topic gates. Each scene supplies the observations needed for that step.
    route('buoy', 'Buoy number', 'Use the latest log to correct a truncated instrument label.',
      'The manifest and the instrument now agree on buoy 704.',
      step('l:less app.log', 'The manifest says 74. The logger wrote 40,000 lines to buoy.log.',
        'Open buoy.log in the scrollable pager that lets you move in both directions.', ['less buoy.log', 'less ./buoy.log'],
        'Choose the pager for a large file you want to search or scroll through.', 'The first line reads “Device 704”. You leave the pager.'),
      step('n:i', 'Normal mode · buoy=74 · Cursor on 4 · Device 704',
        'Start inserting the missing digit at this position with one key.', 'i',
        'Keep the 4 to the right of the new digit.', 'The editor inserts 0 between 7 and 4.'),
      step('i:<Esc>', 'Insert mode · buoy=704',
        'Return to Normal mode without typing another character.', insertEnd,
        'Use the key that ends an insertion. Type its name.', 'Normal mode · buoy=704')),

    route('drift', 'One name for both', 'Prepare a project folder and a matching terminal for a new survey.',
      'The folder ~/surveys/drift exists. The drift session starts in its parent folder.',
      step('l:mkdir demo', '~/surveys · Current folders are surface and reef.',
        'Create a sibling folder called drift here.', ['mkdir drift', 'mkdir ./drift', 'mkdir drift/', 'mkdir -p drift'],
        'Making a directory leaves your shell in the same place.', '~/surveys now contains drift, reef and surface.'),
      step('t:tmux new -s work', 'Plain shell · ~/surveys · The new folder is called drift.',
        'Start and enter a new session with the same name as that folder.', named('drift'),
        'Use the session naming option when you create it.', 'The status bar shows [drift].')),

    route('source', 'Which station?', 'Check the source of a weather report in the lab’s simulated DNS.',
      'The lab Mac is using the expected record for wind.test. The cached report needs a timestamp check.',
      step('w:hostname', 'One lab Mac has a new DNS configuration. Its name is gull-3.',
        'Check the name of the machine running this shell.', 'hostname',
        'Use the local host name command.', 'gull-3'),
      step('w:dig example.org', 'gull-3 · Expected A record for wind.test = 192.0.2.7',
        'Request the full DNS report for that name, including the server and TTL.', lookup('wind.test'),
        'Use the detailed DNS query tool with its default record type.', 'wind.test. 60 IN A 192.0.2.7 · Server 192.0.2.1')),

    route('smoke', 'Green build', 'Check why a tiny C program passes its build check.',
      'The program prints its message and returns success to the build script.',
      step('c:#include <stdio.h>', 'int main(void) { puts("harbor ready"); }',
        'Which standard header is missing above this program?', stdio,
        'The function sends a string to standard output.', 'The build includes <stdio.h>.'),
      step('c:int main(void) {', 'C17 · <stdio.h> included\nint main(void) { puts("harbor ready"); }',
        'What exit status does the build script receive when main reaches its closing brace?', '0',
        'Reaching the end of main has a special success rule.', 'The shell receives 0 even without an explicit return.')),

    route('empty', 'First checklist', 'Check that a new project is ready for its first snapshot.',
      'You found the two files that still need to be reviewed before staging.',
      step('g:git init', 'checklist/ · Contains dive.md and draft.md · No repository yet',
        'Set up a local repository in this folder with the default settings.', init,
        'Start version control in place.', 'The repository is ready. Both files are still outside the index.'),
      step('g:git status', 'checklist/ · The repository has no commits.',
        'Request the full working tree summary so you can review untracked files.', ['git status', 'git status --long'],
        'Use the overview that groups files by staging state.', 'Untracked files · dive.md and draft.md')),

    route('sample', 'Flag one sample', 'Mark a suspect reading in the margin without overwriting its value.',
      'The review flag is saved, and the original reading remains intact.',
      step('n:i', 'Normal mode · depth=41 · Cursor on 4',
        'Start inserting a question mark immediately before the number. Give just the mode key.', 'i',
        'Insertion begins on the left side of the cursor.', 'The editor types the mark. The line reads depth=?41.'),
      step('i:<Esc>', 'Insert mode · depth=?41',
        'Finish entering text. Type the name of the key that returns to Normal mode.', insertEnd,
        'End the insertion before giving a command.', 'Normal mode · Cursor on ?'),
      step('n::w<CR>', 'Normal mode · readings.txt [+] · More samples follow.',
        'Save the edit and keep the file open.', write,
        'Write the current buffer to its file.', 'readings.txt written · The review continues.')),

    route('overnight', 'Overnight render', 'Leave a render running and check on it the next morning.',
      'You rejoined the original terminal and found the finished render.',
      step('t:tmux new -s work', 'Plain shell · The job is called sunset.',
        'Open a fresh session named after the job.', named('sunset'),
        'Supply a session name when you create it.', 'The renderer starts inside [sunset].'),
      step('t:<C-b>d', '[sunset] · Rendering frame 32 of 600',
        'Use the default keys to leave this session with the job still running.', 'C-b d',
        'Use the prefix, then the detach key.', 'Detached from sunset. The renderer keeps running.'),
      step('t:tmux ls', 'Next morning · Plain shell · You forgot the session name.',
        'List the sessions still on this machine.', ['tmux ls', 'tmux list-sessions'],
        'Ask for the session list from outside the multiplexer.', 'sunset · 1 window · detached'),
      step('t:tmux attach', 'Plain shell · There is only one session, sunset.',
        'Rejoin the most recent session without naming it.', ['tmux attach', 'tmux a', 'tmux attach-session'],
        'Attach to the existing shell.', '[sunset] · All 600 frames rendered.')),

    route('receipt', 'Ship the manifest', 'Record just the approved cargo list and verify the receipt.',
      'The new commit contains cargo.csv. The draft stays out of project history.',
      step('g:git status', 'The manifest and a private draft are both in the project folder.',
        'Get a full overview of tracked, untracked and staged files.', ['git status', 'git status --long'],
        'Ask for the working tree summary.', 'Nothing staged · Untracked files are cargo.csv and draft.md.'),
      step('g:git add notes.txt', 'Approved · cargo.csv\nStill in review · draft.md',
        'Stage only the approved file.', stage('cargo.csv'),
        'Use the path of one file in place of a directory.', 'Only cargo.csv is staged.'),
      step('g:git commit -m "first commit"', 'Staged · cargo.csv · Required message “Log cargo”',
        'Commit the staged content with the required message on the command line.',
        ['git commit -m "Log cargo"', "git commit -m 'Log cargo'", 'git commit --message="Log cargo"',
          "git commit --message='Log cargo'", 'git commit --message "Log cargo"', "git commit --message 'Log cargo'"],
        'The two words of the message form one argument.', '[main a71e409] Log cargo'),
      step('g:git log --oneline', 'main · The reviewer needs a compact history.',
        'Show one line per commit with its short hash and subject.', 'git log --oneline',
        'Use the single-line history format.', 'a71e409 Log cargo · 99ac572 Start voyage')),

    route('settings', 'One wrong unit', 'Fix the chart legend and stage the correction without the sketch.',
      'The legend now reads metres. Only the approved settings file is staged.',
      step('l:cat config.yml', 'The checkout contains config.yml and sketch.svg. The YAML file holds the chart legend.',
        'Print the complete settings file to inspect the unit label.', ['cat config.yml', 'cat ./config.yml'],
        'Send the small text file straight to standard output.', 'The legend reads “metress”.'),
      step('n:x', 'Normal mode · units: metress · Cursor on the final s',
        'Remove the extra letter with one key and stay in Normal mode.', 'x',
        'Cut just the character beneath the cursor.', 'The line now reads “units: metres”.'),
      step('n::wq<CR>', 'Normal mode · config.yml [+] · The edited unit label is correct.',
        'Write the file and close its window in a single command.', saveQuit,
        'Combine the two file commands.', 'The corrected file is saved. You return to the shell.'),
      step('g:git diff', 'Both tracked files have unstaged edits. Nothing is staged.',
        'Inspect the full patch of all unstaged edits before choosing a file.', 'git diff',
        'Compare tracked files with the index.', 'config.yml fixes the unit. sketch.svg has unfinished artwork.'),
      step('g:git add notes.txt', 'Ready · config.yml\nUnfinished · sketch.svg',
        'Stage only the approved correction.', stage('config.yml'),
        'Select the individual file by path.', 'Only config.yml is staged.')),

    route('history', 'Forgotten log', 'Recover a filename from shell history without rerunning the old command.',
      'You found the right log and opened it for reading without repeating the previous command.',
      step('l:<C-r>', 'Bash · Yesterday you counted lines in a log. The only part you remember is wc.',
        'Type the shortcut for a reverse search of command history as text.', 'C-r',
        'Use Control with the mnemonic for reverse.', 'Searching for wc brings up “wc -l voyage.log”.'),
      step('l:<C-c>', 'Bash · The active history search shows “wc -l voyage.log”. You only needed the name.',
        'Type the interrupt shortcut as text to abandon this command and get a new prompt.', 'C-c',
        'The same interrupt stops a foreground command.', 'A blank shell prompt appears. No command was run.'),
      step('l:less app.log', 'The command from yesterday was “wc -l voyage.log”. This time you want to read the log.',
        'Open that file in the pager that supports scrolling in both directions.', ['less voyage.log', 'less ./voyage.log'],
        'Use the pager with the file path you found in history.', 'The viewer opens the first page of voyage.log.')),

    route('compare', 'Bookends', 'Check the instrument number on the first and last lines of a saved log.',
      'The first line names buoy 5 and the last names buoy 8. Two recordings were joined.',
      step('n:gg', 'Normal mode · In the middle of a 700-line log · The header is on the first line.',
        'Jump to the header using a motion with no count.', 'gg',
        'Repeat the lower-case jump key.', 'Line 1 · Start of recording from buoy 5'),
      step('n:G', 'Normal mode · The footer is on the last line of the log.',
        'Jump there using one motion key.', 'G',
        'Use the uppercase jump key.', 'Line 700 · End of recording from buoy 8'),
      step('n::q<CR>', 'Normal mode · One window · No edits to save',
        'Use the plain quit command to leave the editor.', [':q', ':qu', ':qui', ':quit'],
        'Start a command with the colon key. No write operation is needed.', 'The editor closes without changing the log.')),

    route('review', 'Separate the drafts', 'Review two edits and prepare only the signed-off one.',
      'The approved unit change is staged. The unfinished title is still in the working tree.',
      step('g:git status -s', 'A teammate wants a list with two status columns and one path per line.',
        'Ask Git for that compact overview.', ['git status -s', 'git status --short'],
        'Use the short form of the working tree report.', ' M units.txt\n M title.txt'),
      step('g:git diff', 'Both files have unstaged edits. You need to inspect the exact changes.',
        'Show the patch for all tracked edits outside the staging area.', 'git diff',
        'Compare the working tree with the index.', 'units.txt changes feet to metres. title.txt still contains a placeholder.'),
      step('g:git add notes.txt', 'Approved · units.txt\nPending · title.txt',
        'Put just the approved edit in the index.', stage('units.txt'),
        'Stage a single file by path.', 'units.txt is now staged.'),
      step('g:git diff --staged', 'units.txt is staged. title.txt is still being edited.',
        'Show the full patch that a plain commit would record.', ['git diff --staged', 'git diff --cached', 'git diff --cached HEAD', 'git diff --staged HEAD'],
        'Compare the index with the last commit.', 'Only the change from feet to metres appears.')),

    route('branch', 'Trial colours', 'Give a colour experiment a separate branch and return to it after a check.',
      'You can switch between the main chart and the experiment without losing track of their names.',
      step('g:git branch', 'The working tree is clean. There are several local versions of the chart.',
        'List just the local branches and mark the active one.', ['git branch', 'git branch --list', 'git branch -l'],
        'The branch command lists local names when given no arguments.', '* main\n  labels'),
      step('g:git switch -c feature', 'On main · The new colour experiment needs the branch name coral.',
        'Create coral here and move onto it in one command.',
        ['git switch -c coral', 'git switch --create coral', 'git checkout -b coral'],
        'The switch command has an option to create the branch first.', 'Switched to a new branch named coral.'),
      step('g:git switch main', 'On coral · No local changes · The comparison copy is on main.',
        'Switch to the existing comparison branch by name.', ['git switch main', 'git checkout main'],
        'Give the switch command the target branch.', 'The chart on main uses the original colours.'),
      step('g:git switch -', 'Back on main · The experiment was the last branch you used.',
        'Return to that branch without typing its name.', ['git switch -', 'git checkout -', 'git switch @{-1}', 'git checkout @{-1}'],
        'The previous branch has a one-character shortcut.', 'Switched back to coral.')),

    route('desk', 'Two jobs, one screen', 'Set up a second window for logs and return to the editor.',
      'Both windows are still open. One holds the editor and the other holds the logs.',
      step('t:<C-b>c', '[chart] 0:editor* · The editor needs the full screen.',
        'Use the default keys to open a new window for the logs.', 'C-b c',
        'Follow the prefix with the key for creating a window.', '[chart] 0:editor 1:shell*'),
      step('t:<C-b>,', '[chart] 0:editor 1:shell*',
        'Open the rename prompt for the active window with the default keys.', 'C-b ,',
        'Use the window naming key after the prefix. The session name stays the same.', 'The prompt accepts “logs”. Window 1 now reads logs.'),
      step('t:<C-b>p', '[chart] 0:editor 1:logs*',
        'Use the default previous-window binding to move one position back.', 'C-b p',
        'Follow the prefix with the mnemonic for previous.', '[chart] 0:editor* 1:logs')),

    route('panes', 'Side by side', 'Watch a live chart beside its source and enlarge the source for review.',
      'The editor fills the window. Another press of the zoom binding restores the chart beside it.',
      step('t:<C-b>%', '[map] · A single pane contains the chart source.',
        'Use the default keys to open a second pane on the right.', 'C-b %',
        'The side-by-side split uses a shifted number key after the prefix.', 'Source on the left · New shell on the right'),
      step('t:<C-b>o', '[map] · Two panes · The new chart preview on the right has focus.',
        'Use the default cycle binding to move to the other pane.', 'C-b o',
        'Use the key for the other pane after the prefix.', 'Focus returns to the source on the left.'),
      step('t:<C-b>z', '[map] · Editor focused · Some long lines wrap.',
        'Temporarily expand this pane to the full window with the default keys.', 'C-b z',
        'Zoom keeps the split so you can restore it.', 'The editor fills the window and the status bar gains a Z.')),

    route('resume', 'Recover a watch', 'Pick the right detached session and inspect a saved watch window.',
      'You recovered the watch in the reef session without disturbing the survey.',
      step('t:tmux ls', 'Plain shell · Two projects were running when the terminal closed.',
        'List all surviving sessions with their window counts.', ['tmux ls', 'tmux list-sessions'],
        'Use the session listing command from your shell.', 'reef · 3 windows\nsurvey · 1 window'),
      step('t:tmux attach -t work', 'Plain shell · reef has 3 windows. survey has 1. The watch needs all 3.',
        'Attach to the session with three windows by name.', ['tmux attach -t reef', 'tmux a -t reef', 'tmux attach-session -t reef'],
        'Supply a target session when attaching.', '[reef] 0:notes* 1:watch 2:plot'),
      step('t:<C-b>1', '[reef] 0:notes* 1:watch 2:plot',
        'Use the default number binding to focus the watch directly.', 'C-b 1',
        'The number in the status bar follows the prefix.', '[reef] 0:notes 1:watch* 2:plot')),

    route('labels', 'Deck labels', 'Fix a stray letter on the line beneath the cursor.',
      'The labels read port and starboard. The corrected file is saved.',
      step('n:j', 'Normal mode · Cursor on the p in port\nport\nsqtarboard',
        'Use one home-row motion to move to the s directly below.', 'j',
        'The two vertical motions sit between left and right.', 'The cursor is on the s in sqtarboard.'),
      step('n:l', 'Normal mode · sqtarboard · Cursor on s',
        'Use one home-row motion to land on the stray q.', 'l',
        'Move one character to the right.', 'The cursor is on q.'),
      step('n:x', 'Normal mode · sqtarboard · Cursor on q',
        'Remove just that stray character with one key and stay in Normal mode.', 'x',
        'Cut the character under the cursor.', 'The second line now reads starboard.'),
      step('n::wq<CR>', 'Normal mode · labels.txt [+] · Both labels are correct.',
        'Save this modified file and close its window in one command.', saveQuit,
        'Combine writing and quitting.', 'labels.txt written · Window closed')),

    route('recheck', 'The wrong zero', 'Recover an accidental edit and fix the neighbouring digit.',
      'The sample count is back to 120 and the corrected entry stays on screen.',
      step('n:u', 'Normal mode · count=100 · The last edit removed the wrong digit.',
        'Reverse just the last change with one key.', 'u',
        'Undo restores the buffer to its previous state.', 'The restored text reads count=1020.'),
      step('n:h', 'Normal mode · count=1020 · Cursor on 2',
        'Move to the zero on its left with one home-row motion.', 'h',
        'Use the leftmost key of the four movement keys.', 'The cursor rests on the first zero.'),
      step('n:x', 'Normal mode · count=1020 · Cursor on the first zero',
        'Cut the digit under the cursor with one key and stay in Normal mode.', 'x',
        'Leave the digit to the right intact.', 'The count now reads 120.'),
      step('n::w<CR>', 'Normal mode · readings.txt [+] · The next sample still needs a check.',
        'Save this file while leaving it open.', write,
        'Write the current buffer.', 'readings.txt written')),

    route('buried', 'Find the warning', 'Locate the second warning deep inside a long report.',
      'The second warning is centred with the readings before and after it visible.',
      step('n:/foo<CR>', 'Normal mode · Start of file · Warnings begin with WARN.',
        'Start a forward search for the literal text WARN.', '/WARN',
        'Begin with the forward search delimiter.', 'Line 14 · WARN sensor cold'),
      step('n:n', 'Normal mode · A forward search landed on the first warning.',
        'Jump to the next match with one key.', 'n',
        'Repeat the search in its original direction.', 'Line 262 · WARN tide rising'),
      step('n:zz', 'Normal mode · The matching line is at the very bottom of the window.',
        'Centre the cursor line on screen without moving the cursor.', 'zz',
        'Repeat the view adjustment key.', 'Line 262 is centred between the neighbouring readings.')),

    route('archive', 'Hidden chart', 'Find the chart folder in a checkout and read its settings.',
      'The chart is set to show one point every five minutes.',
      step('l:ls', 'The checkout should contain a chart folder, but you cannot remember the spelling.',
        'List the visible entries here, using the default format.', ['ls', 'ls .', 'ls ./'],
        'Ask for the directory listing with no flags.', 'README.md  samples'),
      step('l:ls -la', 'The chart folder was missing from the ordinary listing.',
        'Request a long listing of every entry here, including hidden ones, . and ..',
        ['ls -la', 'ls -al', 'ls -l -a', 'ls -a -l', 'ls -l --all', 'ls --all -l'],
        'Combine the flag for long format with the flag for all entries.', 'One directory stands out · drwxr-xr-x .chart'),
      step('l:cd projects', 'The checkout contains a hidden folder named .chart.',
        'Enter that folder using its relative path.', ['cd .chart', 'cd .chart/', 'cd ./.chart', 'cd ./.chart/'],
        'A leading dot is part of the folder name.', 'Working folder · ~/survey/.chart'),
      step('l:cat config.yml', 'Inside .chart · The settings file is the three-line chart.yml.',
        'Print the complete file directly to the terminal.', ['cat chart.yml', 'cat ./chart.yml'],
        'Use the command that concatenates files to standard output.', 'interval_minutes = 5 · source = buoy · units = metres')),

    route('sheets', 'Blank field sheets', 'Make a folder and prepare two identical blank forms inside it.',
      'The forms folder contains two empty sheets. The original form is still there.',
      step('l:mkdir demo', 'You are in an empty project directory.',
        'Make a new subdirectory called forms.', ['mkdir forms', 'mkdir ./forms', 'mkdir forms/', 'mkdir -p forms'],
        'Create the directory in this folder.', 'A new forms directory appears.'),
      step('l:cd projects', 'The new forms directory is directly under the working directory.',
        'Change into it using the folder name.', ['cd forms', 'cd ./forms', 'cd forms/', 'cd ./forms/'],
        'Change the shell’s current directory.', 'Working folder · forms'),
      step('l:touch notes.txt', 'The forms folder is empty.',
        'Create an empty file called east.txt with the timestamp utility.', ['touch east.txt', 'touch ./east.txt'],
        'Updating the timestamp also creates a missing file.', 'east.txt · 0 bytes'),
      step('l:cp notes.txt backup.txt', 'forms/ contains only east.txt.',
        'Copy east.txt to west.txt, keeping the original.', ['cp east.txt west.txt', 'cp ./east.txt ./west.txt'],
        'Give the source first and then the destination.', 'east.txt · 0 bytes\nwest.txt · 0 bytes')),

    route('blackout', 'Last transmission', 'Work out why a recorded stream stopped in the middle of a shift.',
      'The log shows a low battery alert followed by the last sample at 18:36.',
      step('l:head -n 20 app.log', 'The stream identifier is in the first two lines of drift.log.',
        'Print exactly those first two lines.', ['head -n 2 drift.log', 'head -2 drift.log', 'head -n2 drift.log', 'head --lines=2 drift.log'],
        'Choose the beginning of the file and give a line count.', 'Float 17 · Shift 4'),
      step('l:tail -n 50 app.log', 'drift.log contains an entire shift. Only the final four entries matter now.',
        'Print the last four lines once.', ['tail -n 4 drift.log', 'tail -4 drift.log', 'tail -n4 drift.log', 'tail --lines=4 drift.log'],
        'Read from the end of the file with a fixed line count.', '18:34 OK · 18:35 ALERT · 18:36 sample · 18:36 offline'),
      step('l:grep -i error app.log', 'Older firmware writes Alert. The new firmware writes ALERT.',
        'Print lines containing alert in drift.log, ignoring letter case.',
        ['grep -i alert drift.log', 'grep -i ALERT drift.log', 'grep -i Alert drift.log', 'grep --ignore-case alert drift.log', 'grep -i "alert" drift.log', "grep -i 'alert' drift.log"],
        'Use a case-insensitive pattern search.', '18:31 Alert battery low · 18:35 ALERT battery critical')),

    route('watch', 'Last entry', 'Watch a live stream, stop watching and append a note to the logbook.',
      'The watch ended cleanly and the old notes are still in place.',
      step('l:tail -f app.log', 'The recorder adds a line to watch.log every second.',
        'Show the end of watch.log and keep following new lines.', ['tail -f watch.log', 'tail --follow watch.log'],
        'Follow updates from the end of the file.', 'The most recent readings appear. New readings keep arriving.'),
      step('l:<C-c>', 'A foreground log viewer is still printing. The recorder runs in a separate terminal.',
        'Which shortcut interrupts the viewer and returns to the shell? Type it as text.', 'C-c',
        'Use the terminal interrupt, leaving the other terminal alone.', 'The viewer exits. The shell prompt returns.'),
      step('l:echo done >> log.txt', 'Plain shell · notes.txt contains yesterday’s shift notes.',
        'Append a line containing just done to notes.txt with echo.', ['echo done >> notes.txt', 'echo "done" >> notes.txt', "echo 'done' >> notes.txt"],
        'A doubled output redirection preserves the existing contents.', 'The last line of notes.txt now reads done.')),

    route('wifi', 'Laptop handoff', 'Collect the local network details needed to set up a second display.',
      'Wi-Fi is active on en1 with IPv4 address 192.0.2.14 and gateway 192.0.2.1.',
      step('w:ifconfig en0', 'Lab Mac · Wi-Fi uses en1 on this model.',
        'Show the complete interface details just for Wi-Fi, including its link status.', 'ifconfig en1',
        'Pass this Mac’s interface name to the interface configuration tool.', 'en1 · status active · inet 192.0.2.14'),
      step('w:ipconfig getifaddr en0', 'Lab Mac · The display setup form accepts only the IPv4 address of en1.',
        'Ask macOS to print that address alone.', 'ipconfig getifaddr en1',
        'Use the macOS IP configuration tool with its get-interface-address operation.', '192.0.2.14'),
      step('w:netstat -rn', 'Lab Mac · The form also needs the default gateway.',
        'Print the numeric routing table so you can read the default route.', ['netstat -rn', 'netstat -nr', 'netstat -r -n', 'netstat -n -r'],
        'Combine the routing table and numeric output options.', 'default  192.0.2.1  UGScg  en1')),

    route('mail', 'A silent inbox', 'Check why a simulated station serves charts but cannot receive mail.',
      'The station has a web address. Its null MX record declares that it accepts no email.',
      step('w:dig +short example.org', 'Lab DNS · The chart website uses station.test.',
        'Request only the short DNS answer for its IPv4 address.',
        ['dig +short station.test', 'dig station.test +short', 'dig +short station.test A', 'dig station.test A +short', 'dig +short A station.test'],
        'Use the DNS query tool with its short output option.', '192.0.2.21'),
      step('w:dig example.org MX', 'Lab DNS · station.test has an A record, but messages bounce.',
        'Request its full DNS report for mail exchangers.',
        ['dig station.test MX', 'dig station.test mx', 'dig MX station.test', 'dig mx station.test', 'dig -t MX station.test'],
        'Specify the two-letter mail exchanger record type.', 'station.test. 300 IN MX 0 .')),

    route('override', 'Two answers', 'Explain why one Mac opens a different chart from the rest of the lab.',
      'A local hosts entry points to the old chart. The lab DNS record is already correct.',
      step('w:dig example.org', 'Lab Mac · The new map.test chart lives at 192.0.2.8.',
        'Request a full DNS report for map.test with its IPv4 record and TTL.', lookup('map.test'),
        'Query DNS directly for the name.', 'map.test. 90 IN A 192.0.2.8'),
      step('w:dscacheutil -q host -a name example.org', 'Lab Mac · DNS returns 192.0.2.8 for map.test, but the app shows the old chart.',
        'Look up map.test through the macOS directory service cache utility.', 'dscacheutil -q host -a name map.test',
        'Query a host by its name attribute.', 'The Mac resolves map.test to 192.0.2.4.'),
      step('w:cat /etc/hosts', 'The Mac and DNS disagree. Suspect a local mapping for map.test.',
        'Print the complete local hosts file to check for an override.', 'cat /etc/hosts',
        'The static table of names lives under /etc.', 'A local entry reads 192.0.2.4 map.test.')),

    // Predict the effect of a different C snippet, using the same concepts
    // that the collectible cards teach in the main game.
    route('ticket', 'One extra line', 'Explain a gap between two printed boarding passes.',
      'The first message occupies five characters. The second call adds its own extra line break.',
      step('c:printf("hello\\n");', 'int written = printf("Deck\\n");',
        'If output succeeds, what value goes into written?', '5',
        'Count the letters and the line break. The string terminator stays in memory.', 'Four letters and one newline make five characters.'),
      step('c:puts("done");', 'puts("Seat 7\\n");',
        'How many newline characters reach the output on success?', '2',
        'Check what this function adds after the string.', 'One newline is in the string. The function appends another.')),

    route('return', 'Make failures visible', 'Check that a script can tell a failed export from a successful one.',
      'The failure branch now reports failure and a normal end still gives the success status.',
      step('c:int main(void) {', 'C17 · int main(void) { if (!ready()) puts("missing"); }',
        'If ready() is false, what integer status reaches the shell?', '0',
        'Printing a warning does not change the return value of main.', 'The program ends with 0. The script thinks the export succeeded.'),
      step('c:return 0;', 'Inside main · if (!ready()) return ___;',
        'Fill the blank with the portable <stdlib.h> macro for failure.', 'EXIT_FAILURE',
        'The macro names the exit condition. It is portable across operating systems.', 'The error path now reports failure explicitly.')),

    route('counter', 'Ticket numbers', 'Trace a serial number from the counter to the printed ticket.',
      'The second ticket is T2. It occupies three characters including the line break.',
      step('c:int count = 0;', 'static int n;\nint ticket(void) { return ++n; }',
        'The first ticket went to a tester. What number does the second call return?', '2',
        'Static storage starts at zero and keeps the value between calls.', 'The first call returns 1. The second returns 2.'),
      step('c:printf("hello\\n");', 'int n = 2;\nint length = printf("T%d\\n", n);',
        'On success, what is length?', '3',
        'Count the formatted output, including the line break.', 'T, the digit 2 and a newline make three characters.')),

    route('average', 'Round trip', 'Explain the missing half metre in a depth report.',
      'Both operands were integers. Converting one before division preserves the half metre.',
      step('c:double avg = (double)sum / n;', 'int depth = 11, samples = 2;\ndouble mean = depth / samples;',
        'What numeric value is stored in mean?', ['5.0', '5', '5.00'],
        'Check the types at the moment of division.', 'Integer division yields 5. Converting the result produces 5.0.'),
      step('c:double ratio = 0.5;', 'printf("%.1f", 11.0 / 2);',
        'What C type does the unsuffixed literal 11.0 have?', 'double',
        'A decimal point makes this a floating constant. There is no f or L suffix.', 'The division runs in double precision and produces 5.5.')),

    route('capacity', 'Leave room for zero', 'Protect a short input buffer and report its size correctly.',
      'The buffer holds up to 15 input bytes plus the terminator. Its total size prints as 16.',
      step('c:size_t n = sizeof(int);', 'char code[16];\n___ bytes = sizeof code;',
        'Which standard unsigned type exactly matches the result of sizeof?', 'size_t',
        'Use the standard type for an object’s size in bytes.', 'The capacity fits in size_t.'),
      step('c:while (n > 0) {', 'char code[16];\nfgets(code, sizeof code, stdin);',
        'What is the maximum number of bytes this call can read from the input?', '15',
        'Reserve one slot for the string terminator.', 'At most 15 input bytes fit before the terminating zero.'),
      step('c:printf("%zu\\n", n);', 'char code[16];\nprintf("___\\n", sizeof code);',
        'Which conversion prints this size as an unsigned decimal?', '%zu',
        'Use the size modifier for the type produced by sizeof.', 'The program prints 16, the full capacity.')),

    route('dispatch', 'Wrong destination', 'Trace why a ferry dispatches to two stops on one keypress.',
      'The first case falls through to the second. A break after the first update would stop the extra dispatch.',
      step("c:case 'q':", 'switch (key) { case ___: stops++; }',
        'Which ordinary C character constant matches a lowercase r?', "'r'",
        'A single character uses single quotes.', "The key 'r' enters this case."),
      step('c:break;', "int stops = 0;\nswitch ('r') { case 'r': stops++; case 's': stops++; }",
        'What value does stops hold after the switch?', '2',
        'Check whether execution stops at the next case label.', 'Both increments run because the first case has no break.')),

    // Short, independent jobs keep a one-card collection usable. They are
    // separate situations so they can coexist with the longer runs.
    route('attachment', 'Attach a path', 'Fill in the missing folder on a bug report.',
      'The report now identifies the exact directory that produced the error.',
      step('l:pwd', 'The bug report has a filename, but the shell prompt shows only $.',
        'Print the absolute path of the folder where you just ran the test.', ['pwd', 'pwd -P', 'pwd -L'],
        'The directory your shell is working in has a printable name.', '/home/rin/reports/june')),

    route('spelling', 'A missing vowel', 'Repair one letter in a field guide.',
      'The guide now spells BUOY correctly.',
      step('n:i', 'Normal mode · BOY should read BUOY · Cursor on O',
        'Which single key starts inserting at the gap where the U belongs?', 'i',
        'The new character goes before the O.', 'Insert mode starts before O. The editor adds the U.')),

    route('shelter', 'Long render', 'Prepare a terminal that can survive a disconnected laptop.',
      'The renderer has a persistent session on the workstation.',
      step('t:tmux', 'Workstation shell · No sessions exist · A render will take all night.',
        'Open a new session with an automatically chosen name for the render.', newSession,
        'The program starts an interactive session by default.', 'Session 0 opens, ready for the long render.')),

    route('badge', 'Name the recorder', 'Identify the computer that recorded an audio sample.',
      'The new sample can be filed under gull-5.',
      step('w:hostname', 'The sample archive uses machine names. You have the recording computer’s shell open.',
        'Print its network name so the sample goes in the right folder.', 'hostname',
        'Ask the local system for the name of the host.', 'gull-5')),

    route('baseline', 'Start a field guide', 'Prepare an untracked field guide for version history.',
      'The local repository is ready. The guide still needs to be staged before its first commit.',
      step('g:git init', 'guide/ already contains the manuscript. There is no repository here.',
        'Create an empty Git repository in place using default settings.', init,
        'Initialize the current folder.', 'The .git folder now sits beside the manuscript.')),

    route('postcard', 'Read a postcard', 'Identify the missing library header in a message reader.',
      'The reader now has declarations for the input stream and line-reading function.',
      step('c:#include <stdio.h>', 'char note[40];\nfgets(note, sizeof note, stdin);',
        'Which standard C header declares the input function and stream?', stdio,
        'Both belong to the standard input and output library.', 'Including <stdio.h> supplies both declarations.')),
  ];

  // Return independent, serializable runs so progress survives a reload. A
  // skipped prerequisite removes the whole job rather than jumping a step.
  function routes(active = []) {
    const ids = new Set(Array.from(active, card => typeof card === 'string' ? card : card?.id));
    return bank.filter(job => job.steps.every(s => ids.has(s.id))).map(job => ({
      ...job, decks: job.decks.slice(), steps: job.steps.map(s => ({ ...s, alt: s.alt.slice() })),
    }));
  }

  // A recheck can change the situation, but never the answer that was
  // studied. Jobs with a different filename, value or binding stay in practice.
  function situation(active, id, answer, turn = 0) {
    const variants = routes(active).flatMap(job => job.steps)
      .filter(s => s.id === id && s.answer === answer);
    return variants.length ? variants[turn % variants.length] : null;
  }

  function correct(s, typed) {
    if (!s || typeof typed !== 'string' || /[\r\n]/.test(typed)) return false;
    let input = typed.trim();
    if (!input) return false;
    if (s.answer.startsWith('C-')) {
      // Only the modifier is case-insensitive. The following binding is a key.
      const m = input.match(/^(?:<C-([a-z])>|(?:ctrl[+ -]|c-|\^)([a-z])) *(.)?$/i);
      if (m) input = 'C-' + (m[1] || m[2]).toLowerCase() + (m[3] ? ' ' + m[3] : '');
    } else if (s.deck === 'nvim') {
      if (/^[:/?]/.test(input)) input = input.replace(/<CR>$/i, '');
    } else if (s.deck !== 'c') {
      // Compress token separators only. Spaces inside a commit message matter.
      input = input.replace(/"[^"]*"|'[^']*'|[ \t]+/g, part => /^[ \t]/.test(part) ? ' ' : part);
      if (s.answer.includes(' >> ')) input = input.replace(/ *>> */, ' >> ');
    }
    return input === s.answer || s.alt.includes(input);
  }
  return { routes, situation, correct, count: bank.length };
})();
