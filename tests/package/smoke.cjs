// CommonJS consumers get working CommonJS (not ESM under a .js extension).
const assert = require('node:assert/strict');
const { createDiff, applyDiff, parseUnifiedDiffFull, githubDark } = require('@oxog/diffkit');
const themes = require('@oxog/diffkit/themes');
const react = require('@oxog/diffkit/react');

const a = 'one\ntwo\nthree\n';
const b = 'one\n2\nthree';
assert.equal(applyDiff(a, parseUnifiedDiffFull(createDiff(a, b).toUnifiedString())), b);
assert.equal(themes.githubDark, githubDark, 'root and ./themes share one module instance');
assert.equal(typeof react.DiffView, 'function');
console.log('CJS smoke ok');
