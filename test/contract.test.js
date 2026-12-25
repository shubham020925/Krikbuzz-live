const test = require('node:test'), assert = require('node:assert');
const url = process.env.BASE_URL;
test('contract against a running server', {skip:!url}, async () => {
  assert.deepEqual(await (await fetch(url + '/api/health')).json(), {status:'ok'});
  const r = await fetch(url + '/api/auth/signup', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({email:`t${Date.now()}@x.com`, password:'secret1', name:'T'})});
  const {token} = await r.json(); assert.ok(token);
  const sim = await fetch(url + '/api/matches/demo/simulate', {method:'POST', headers:{authorization:'Bearer ' + token}});
  assert.equal(sim.status, 403);
});
