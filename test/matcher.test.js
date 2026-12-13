const test=require('node:test'),assert=require('node:assert');
const {matchClip,layout,gaps,cueSheet}=require('../src/matcher.js');
const clip={id:'a',name:'a "x"',in:0,out:5,points:[1,1.42,1.84].map(t=>({t,must:false}))};
const m=matchClip(clip,[10,10.45,10.9]);
test('speed and offset',()=>{assert.equal(m.accents.length,3);assert.ok(Math.abs(m.speed-0.93)<=0.011);assert.ok(m.error<=0.005)});
test('exact fit stays at 100%',()=>assert.equal(matchClip(clip,[10,10.42,10.84]).speed,1));
test('short footage becomes a gap',()=>{const ph={from:8,to:12},s=layout([m],ph,[clip],[10,10.45,10.9]);assert.match(s[0].warn,/before/);assert.equal(gaps(s,ph).length,1);assert.ok(Math.abs(s[0].srcIn)<1e-9);assert.match(cueSheet(s),/"a ""x"""/)});

test('action types are respected',()=>{const c={id:'b',in:0,out:5,points:[{t:1,type:'reload'},{t:1.5,type:'shot'}]};
 assert.equal(matchClip(c,[10,10.5],['shot']).accents.length,1);assert.equal(matchClip(c,[10,10.5],['kill']),null);assert.equal(matchClip(c,[10,10.5],null).accents.length,2)});
