# ζ Project Code Zeta

A public learning journey from zero to AI engineer. I study and build at the same time, one level at a time, and this repo is the record.

**Skill map:** https://vireakpanhaccc.github.io/project-code-zeta/

## How each level works

1. **Learn:** play with an interactive page that shows the idea, then watch or read one good resource.
2. **Build:** code a small project from scratch.
3. **Log:** write what I learned and what broke in [LOG.md](LOG.md).

A level is cleared when all three are done.

## Levels

| # | Level | Build |
|---|---|---|
| 0 | Setup | Python, Git and the skill map site |
| 1 | Math you can see | Matrices that move shapes, gradient descent you can watch |
| 2 | Classic ML from scratch | Linear and logistic regression in NumPy |
| 3 | Neural networks from scratch | A tiny autograd engine and a network that learns |
| 4 | Transformers | Khmer vs English tokenizers, a tiny transformer |
| 5 | Building with LLMs | A Q&A assistant over my course notes |
| 6 | Evals and agents | An eval suite and a tool-using agent |
| 7 | MLOps capstone | Khmer speech-to-text as a live API and Telegram voice bot |
| 8 | AI security | Attack my own apps, then fix them |
| Bonus | Robot vision | A robot that follows an object with its camera |

Progress is on the [skill map](https://vireakpanhaccc.github.io/project-code-zeta/). Add `?demo` to any page address to see it filled with sample progress.

## Layout

```
docs/             the website (GitHub Pages): Home, Skill map, Quest and Level cleared pages
docs/learn/       the interactive Learn pages
docs/levels.js    the level list: steps, XP, topics, bosses
docs/progress.js  my finished steps, with dates; XP, rank, streak and badges come from it
tests/            checks for the site: node --test tests/*.test.js
levels/        one folder per level with its Build project
LOG.md         the learning log
```
