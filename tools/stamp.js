// Stamps every stylesheet and script in the pages with its content, like zeta.css?v=1a2b3c4d.
//
// Browsers keep a file for a while. Without a stamp, a new page can run with an old copy of
// its stylesheet, and look broken. A changed file gets a new stamp, so the browser fetches it.
//
// After changing a .css or .js file in docs/, run:   node tools/stamp.js
// progress.js has no stamp, so you can edit it by hand: the pages always load it fresh.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DOCS = path.join(__dirname, '..', 'docs');
const LINK = /\b(src|href)="([^":?]+\.(?:css|js))(?:\?v=\w*)?"/g;

function pages() {
  return ['', 'learn'].flatMap(dir => fs.readdirSync(path.join(DOCS, dir))
    .filter(name => name.endsWith('.html')).map(name => path.join(DOCS, dir, name)));
}

// a page's HTML with every stamp up to date
function stamped(page) {
  return fs.readFileSync(page, 'utf8').replace(LINK, (all, attr, url) => {
    const content = fs.readFileSync(path.join(path.dirname(page), url));
    return `${attr}="${url}?v=${crypto.createHash('sha256').update(content).digest('hex').slice(0, 8)}"`;
  });
}

module.exports = { pages, stamped };

if (require.main === module) {
  const old = pages().filter(page => stamped(page) !== fs.readFileSync(page, 'utf8'));
  for (const page of old) fs.writeFileSync(page, stamped(page));
  console.log(old.length ? 'Stamped: ' + old.map(page => path.relative(DOCS, page)).join(', ') : 'Every stamp was up to date.');
}
