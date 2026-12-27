# <img src="docs/assets/logo.svg" width="36" alt=""> Project Code Zeta

A public learning journey from zero to AI engineer. I study and build at the same time, one level at a time, and this repo is the record.

**Roadmap:** https://vireakpanhaccc.github.io/project-code-zeta/map.html

## How each level works

1. **Learn:** work through the level's core topics on the roadmap, with an interactive page where there is one.
2. **Build:** add the next ability to my app. Levels 1 to 9 grow the same app.
3. **Log:** write what I learned and what broke in [LOG.md](LOG.md).
4. **Boss battle:** a 5-question quiz plus a check that the build works.

A level is cleared when all four are done.

## Seasons

| Season | Level | Topic | Build |
|---|---|---|---|
| Pilot · Origin Story | 0 | Basics | A small API, pushed to GitHub |
| Season 1 · It's Alive | 1 | How LLMs Work | A chatbot in the terminal |
| | 2 | Prompt and Context Engineering | It replies in a set format |
| | 3 | AI Models | Compare three models |
| Season 2 · Memory Unlocked | 4 | Embeddings and Vector Databases | Search my notes by meaning |
| | 5 | RAG | It answers from my notes |
| Season 3 · With Great Power | 6 | AI Agents and MCP | Give it two tools |
| | 7 | AI Safety and Ethics | Attack it, then fix it |
| Season 4 · Endgame | 8 | Evals and Observability | A test set that catches it getting worse |
| | 9 | Multimodal AI and Dev Tools | Add voice or images |
| Spin-off, after 0 | W | Web Development | A web page for the app |
| Spin-off, after 1 | M | Math and Model Training | Train a tiny model |

Each level has core topics (before moving on) and extra ones (when needed), all on the [roadmap](https://vireakpanhaccc.github.io/project-code-zeta/map.html). Add `?demo` to any page address to see it filled with sample progress.

## Layout

```
docs/             the website (GitHub Pages): Home, Roadmap, Quest and Level cleared pages
docs/learn/       the interactive Learn pages
docs/levels.js    the seasons and levels: steps, XP, core and extra topics, bosses
docs/examples.js  an everyday example for each topic, shown on the roadmap
docs/progress.js  my finished steps and topics, with dates; XP, rank, streak and badges come from it
tests/            checks for the site: node --test tests/*.test.js
tools/            scripts that make data for the lessons, and stamp.js: run it after changing a style or script in docs/
app/              my app: it starts at Level 1 and grows to Level 9
levels/           Level 0 and the math spin-off
LOG.md            the learning log
```
