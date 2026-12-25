const test = require('node:test'), assert = require('node:assert'), L = require('../logic');
test('extras do not count as legal balls', () => {
  const s = L.apply(L.fresh(1), {runs:1, legal:false, batRuns:0});
  assert.equal(L.score(s).overs, '0.0'); assert.equal(s.runs, 1);
});
test('prediction points', () => { assert.equal(L.points('0-5', 5), 10); assert.equal(L.points('6-10', 11), 3); assert.equal(L.points('0-5', 11), 0); });
test('started overs are locked', () => {
  const s = {...L.fresh(1), over:3, legal:13, started:true};
  assert.ok(!L.isOpen(s, 1, 3)); assert.ok(L.isOpen(s, 1, 4));
});
test('refuses unanswerable questions and invented numbers', () => {
  assert.equal(L.guessIntent('Who will win?').intent, 'unsupported');
  assert.ok(!L.grounded('He has 50 now', '1.2 4 runs'));
});
test('a full innings always ends consistently', () => {
  const s = L.fresh(1); while (!s.done) L.apply(s, L.nextBall(s));
  assert.ok(s.legal <= 120 && s.wickets <= 10);
});
