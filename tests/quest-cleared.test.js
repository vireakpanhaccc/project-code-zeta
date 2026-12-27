const test = require('node:test');
const assert = require('node:assert/strict');
const { runPage, tagProblems } = require('./helpers');

function render(page, search = '', options = {}) {
  const { els } = runPage('assets/' + page + '.js', { page: page + '.html', search, ...options });
  for (const html of [els.topbar.innerHTML, els.main.innerHTML, els.footer.outerHTML]) {
    assert.deepEqual(tagProblems(html), [], page + search);
    assert.doesNotMatch(html, /undefined|NaN|\[object /);
  }
  assert.match(els.topbar.innerHTML, /aria-current="page">[^<]*(?:<svg[^>]*>.*?<\/svg>)Quest<\/a>/);
  return els.main.innerHTML;
}

test('fresh quest starts at Level 0: the topics to tick, two of them with a lesson, and nothing to save yet', () => {
  const html = render('quest');
  assert.match(html, /Level 0 · Code branch/);
  assert.match(html, /<h1[^>]*>Basics<\/h1>/);
  assert.match(html, /Step 1 of 4: Learn/);
  assert.match(html, /7 topics to learn/);
  assert.match(html, /href="learn\/00-git.html"/);
  assert.match(html, /levels\/00-setup/);
  assert.match(html, /After Learn/);
  assert.match(html, /What surprised you\?/);
  // the Learn step lists the core topics, each opening on the roadmap; a lesson belongs to one of them
  assert.match(html, /href="map\.html\?level=0&amp;topic=basics\.role">.*To do: <\/span>What an AI engineer does<\/span><span class="lesson-tag">Lesson<\/span><span class="now-tag">Next/);
  assert.equal((html.match(/class="lesson-tag"/g) || []).length, 2);
  assert.match(html, /To do: <\/span>Git and GitHub<\/span><span class="lesson-tag">Lesson/);
  assert.match(html, /Tick all 7, and this card gives you one line that saves the step/);
  assert.doesNotMatch(html, /save-lines|step: &quot;/);
  assert.match(html, /aria-disabled="true"/);
});

test('demo quest shows the remaining reward, Build task ticks and a locked boss', () => {
  const html = render('quest', '?demo');
  assert.match(html, /Level 1 · LLMs branch/);
  assert.match(html, /\+220 XP to go/);
  assert.match(html, /300 XP total · 80 already earned/);
  assert.doesNotMatch(html, /\+300 XP/);
  const current = html.match(/<li[^>]+aria-current="step">([\s\S]*?)<\/div><\/li>/)[1];
  assert.match(current, /2 · Build <span class="now-tag">Now/);
  assert.match(current, /role="checkbox" aria-checked="false" data-task="0">.*Pick your app&#39;s subject/);
  assert.match(current, /Build folder<br><code>app<\/code>/);
  assert.match(current, /Tick all 4, and this card gives you one line/);
  assert.doesNotMatch(current, /step: &quot;build&quot;/);
  assert.match(html, /After Build/);
  assert.match(html, /5 questions, pass with 4/);
  assert.match(html, /remembers what you said two messages ago/);
  assert.match(html, /<button[^>]*aria-disabled="true"[^>]*>.*?Start boss battle<\/button>/);
  assert.match(html, /href="cleared.html\?level=1&amp;preview=1&amp;demo=1">Preview the win/);
});

test('a locked spin-off names the level it needs and has no progress entry', () => {
  const html = render('quest', '?level=W');
  assert.match(html, /Spin-off · Code branch/);
  assert.match(html, /Web Development/);
  assert.match(html, /Opens after Level 0/);
  assert.doesNotMatch(html, /aria-current="step"|data-copy|Do this next|Tick all/);
});

test('unknown level keys lead back to the skill map', () => {
  for (const key of ['missing', 'constructor']) {
    const html = render('quest', '?level=' + key + '&demo');
    assert.match(html, /No such level/);
    assert.match(html, /href="map.html\?demo=1"/);
  }
});

test('cleared quest links to its win and the win defaults to the latest clear', () => {
  const quest = render('quest', '?level=0&demo');
  assert.match(quest, /href="cleared.html\?level=0&amp;demo=1">See your win/);
  assert.match(quest, /300 XP earned/);
  assert.doesNotMatch(quest, /XP to go/);
  assert.doesNotMatch(quest, /aria-current="step"|Preview the win/);
  const html = render('cleared', '?level=0&demo');
  assert.equal(render('cleared', '?demo'), html);
  assert.match(html, /Level 0 cleared/);
  assert.match(html, /\+300 XP · level total/);
  assert.match(html, /Git Going/);
  assert.match(html, /Code 0 → 50/);
  assert.match(html, /4 weeks/);
  assert.match(html, /80 before · \+300 from this level · 520 XP to Engineer/);
  assert.match(html, /class="fill"[^>]*><\/span><span class="gain"/);
  assert.match(html, /git add -A\ngit commit -m &quot;Clear Level 0: Basics&quot;\ngit push/);
  assert.match(html, /href="quest.html\?level=1&amp;demo=1">Next quest/);
  assert.doesNotMatch(html, /Preview/);
});

test('uncleared levels link to their quest until preview is explicitly enabled', () => {
  const fresh = render('cleared');
  assert.match(fresh, /Not cleared yet/);
  assert.match(fresh, /href="quest.html\?level=0"/);
  for (const search of ['?level=1&demo', '?level=1&demo&preview=0']) {
    const html = render('cleared', search);
    assert.match(html, /Not cleared yet/);
    assert.match(html, /href="quest.html\?level=1&amp;demo=1"/);
    assert.doesNotMatch(html, /Save your win/);
  }
});

test('preview projects only the remaining XP and unlocks the following quest', () => {
  const html = render('cleared', '?level=1&demo&preview=1');
  assert.match(html, /<aside[^>]*aria-label="Preview"/);
  assert.match(html, /remaining 220 XP to your current 380 XP/);
  assert.match(html, /\+300 XP · level total/);
  assert.match(html, /600<\/span> \/ 900/);
  assert.match(html, /380 before · \+220 left in this level · 300 XP to Engineer/);
  assert.match(html, /First Words/);
  assert.match(html, /LLMs 7 → 25/);
  assert.match(html, /5 weeks/);
  assert.match(html, /href="quest.html\?level=2&amp;demo=1">Next quest/);
});
