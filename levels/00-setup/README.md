# Level 0: Basics

**Goal:** run code, save it with Git and call an API.

## Learn

Work through the core topics of Level 0 on the [roadmap](https://vireakpanhaccc.github.io/project-code-zeta/map.html). Tap a topic to see what it is, when it's done and what to read.

- Start with the interactive page: [How Git moves your work](https://vireakpanhaccc.github.io/project-code-zeta/learn/00-git.html). You can also open `docs/learn/00-git.html` from this repo in a browser.
- The idea: you change files, `git add` picks what goes into the next snapshot, `git commit` saves the snapshot on your Mac, and `git push` sends it to GitHub.
- GitHub Pages turns the `docs/` folder into the website at https://vireakpanhaccc.github.io/project-code-zeta/

When you finish Learn, add a line to the `done` list in `docs/progress.js`. It also marks Level 0's core topics done. Use the date you finished in place of the example date, and record each step this way as you finish it.

```js
{ level: 0, step: "learn", date: "2026-12-14" },
```

## Build: a small API, pushed to GitHub (you write it)

- [ ] Make a virtual environment in the repo folder.

  **Predict first:** what will this command create, and where? Write your guess down, then run it and check with `ls -a`.
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  ```
  `.venv` is in `.gitignore`, so Git never uploads it.
- [ ] Create `requirements.txt` with this line, then install it.
  ```
  fastapi[standard]
  ```
  ```bash
  pip install -r requirements.txt
  ```
  **Predict first:** with the virtual environment active, where will the package end up: in `.venv`, or for every Python on your Mac? Check with `pip show fastapi` and look at the `Location` line.
- [ ] In `levels/00-setup/main.py`, write an API with two routes of your own. Follow [FastAPI: first steps](https://fastapi.tiangolo.com/tutorial/first-steps/), and ask Claude for hints, not code.
- [ ] Run it, then try both routes at http://127.0.0.1:8000/docs.
  ```bash
  fastapi dev levels/00-setup/main.py
  ```
- [ ] Commit and push it.

  **Predict first:** run `git status` and guess which files `git add -A` will stage. No keys or secrets should be among them.
  ```bash
  git add -A
  git commit -m "Level 0: my first API"
  git push
  ```

When you finish Build, add a `"build"` line for Level 0 to `done` in `docs/progress.js` with your finish date.

## Clear the level

With Learn and Build recorded, finish these steps in order.

1. [ ] Write your first entry in `LOG.md`, in your own words. Then add a dated `"log"` line for Level 0 to `done` in `docs/progress.js`.
2. [ ] Ask Claude "Zeta: boss battle level 0". Answer five questions, one at a time. To beat the boss, get at least four right, show your API answering in the browser and show the code on GitHub.
3. [ ] Once you beat the boss, add the dated `"boss"` line for Level 0 to `done`, then commit and push.
4. [ ] Open the [live roadmap](https://vireakpanhaccc.github.io/project-code-zeta/map.html) and check that Level 0 is green. Pages can take a minute to update.

## Cleared when

`LOG.md` has your first entry, `docs/progress.js` has all four dated Level 0 steps, and the live roadmap shows Level 0 as cleared after your push.
