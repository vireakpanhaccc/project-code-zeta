# Level 0: Setup

**Goal:** a working Python setup, Git habits, and the skill map live on GitHub Pages.

## Learn

- Play with the interactive page first: [How Git moves your work](https://vireakpanhaccc.github.io/project-code-zeta/learn/00-git.html). You can also open `docs/learn/00-git.html` from this repo in a browser.
- The idea: you change files, `git add` picks what goes into the next snapshot, `git commit` saves the snapshot on your Mac, and `git push` sends it to GitHub.
- GitHub Pages turns the `docs/` folder into the website at https://vireakpanhaccc.github.io/project-code-zeta/

When you finish Learn, add a line to the `done` list in `docs/progress.js`. Use the date you finished in place of the example date. Record each step this way as you finish it.

```js
{ level: 0, step: "learn", date: "2026-12-14" },
```

## Build (you do these)

- [ ] Open [Home on the live site](https://vireakpanhaccc.github.io/project-code-zeta/) and find Level 0 under your current quest. Follow the Skill map link and find its first node. If you're offline, open `docs/index.html` in a browser and follow the same link.
- [ ] Make a Python virtual environment in the repo folder.

  **Predict first:** what will this command create, and where? Write your guess down, then run it and check with `ls -a`.
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  ```
  `.venv` is in `.gitignore`, so Git never uploads it.
- [ ] Create `requirements.txt` with these three lines, then install them.

  **Predict first:** with the virtual environment active, where will these packages end up: in `.venv`, or for every Python on your Mac? Check afterwards with `pip show numpy` and look at the `Location` line.
  ```
  numpy
  matplotlib
  jupyterlab
  ```
  ```bash
  pip install -r requirements.txt
  ```

When you finish Build, add a `"build"` line for Level 0 to `done` in `docs/progress.js` with your finish date.

## Clear the level

With Learn and Build recorded, finish these steps in order.

1. [ ] Write your first entry in `LOG.md`, in your own words. Then add a dated `"log"` line for Level 0 to `done` in `docs/progress.js`.
2. [ ] Ask Claude "Zeta: boss battle level 0". Answer five questions, one at a time. To beat the boss, get at least four right and show that your site is live on GitHub Pages.
3. [ ] Once you beat the boss, add the dated `"boss"` line for Level 0 to `done`. Commit and push your work.

   **Predict first:** run `git status` and guess which files `git add -A` will stage. After each command below, run `git status` again and compare.
   ```bash
   git add -A
   git commit -m "Clear Level 0"
   git push
   ```
4. [ ] Open the [live Skill map](https://vireakpanhaccc.github.io/project-code-zeta/map.html) and check that Level 0 is green. Pages can take a minute to update.

## Cleared when

`LOG.md` has your first entry, `docs/progress.js` has all four dated Level 0 steps, and the live Skill map shows Level 0 as cleared after your push.
