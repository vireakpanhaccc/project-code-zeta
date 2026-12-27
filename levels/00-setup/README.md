# Level 0: Basics

**Goal:** run code, save it with Git and call an API.

## Learn

Level 0 has 7 core topics. The [Quest page](https://vireakpanhaccc.github.io/project-code-zeta/quest.html?level=0) gives you one at a time: open it, learn it, tick it, and it shows you the next one.

- Two of the 7 have an interactive page: [Some assembly required](https://vireakpanhaccc.github.io/project-code-zeta/learn/00-ai-engineer.html), about what an AI engineer does, and [How Git moves your work](https://vireakpanhaccc.github.io/project-code-zeta/learn/00-git.html). Each one covers its own topic, not the whole Learn step.
- The idea behind Git: you change files, `git add` picks what goes into the next snapshot, `git commit` saves the snapshot on your Mac, and `git push` sends it to GitHub.
- GitHub Pages turns the `docs/` folder into the website at https://vireakpanhaccc.github.io/project-code-zeta/

**Save it:** when all 7 are ticked, the Quest page gives you one line, with today's date, to paste into `done` in `docs/progress.js`. Every step ends this way: tick everything, then save it with one line.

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

**Save it:** tick the Build tasks on the Quest page, and it gives you the line for Build.

## Clear the level

With Learn and Build recorded, finish these steps in order.

1. [ ] Write your first entry in `LOG.md`, in your own words. Then save the Log step from the Quest page.
2. [ ] Ask Claude "Zeta: boss battle level 0". Answer five questions, one at a time. To beat the boss, get at least four right, show your API answering in the browser and show the code on GitHub.
3. [ ] Once you beat the boss, save that step from the Quest page too, then commit and push.
4. [ ] Open the [live roadmap](https://vireakpanhaccc.github.io/project-code-zeta/map.html) and check that Level 0 is green. Pages can take a minute to update.

## Cleared when

`LOG.md` has your first entry, `docs/progress.js` has all four dated Level 0 steps, and the live roadmap shows Level 0 as cleared after your push.
