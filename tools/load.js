/* Loads the browser scripts into Node in the same order as index.html (without the UI). */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [, src] of html.matchAll(/<script src="([^"?]+)[^"]*"/g)) {
  if (!src.includes('/ui/')) vm.runInThisContext(fs.readFileSync(path.join(root, src), 'utf8'), { filename: src });
}
module.exports = globalThis.MMA;
