/* Run with node engine/test.js. No third-party packages, accounts or files. */
'use strict';
const assert=require('node:assert/strict');
const Coach=require('./coach.js');
const demo=require('./data.js');
const fingerprint=require('node:crypto').createHash('sha256').update(JSON.stringify(demo)).digest('hex');
assert.equal(fingerprint,'7bb1d07439e04358d72339a95c8a983508b24a351f31cc53811b15ab72604d2a');
const {roles}=Coach;
const model=Coach.create(demo);
const v=model.analyze({game:3});
const best=v.options[0];
const p=v.trends.find(t=>t.name==='Poppy');
assert.equal(demo.history.length,64);
assert.equal(v.seriesCount,16);
assert.equal(best.name,'Poppy');
assert.deepEqual([p.current.picks,p.current.games,p.current.rate,p.current.low,p.current.high],
  [14,16,87.5,64,96.5]);
assert.equal(p.evidence.filter(r=>r.game===3 && r.picks.includes('Poppy')).length,14);
assert.equal(p.first.rate,0);
assert.equal(p.recent.rate,82.4);
assert.deepEqual([best.usNow,best.themNow,best.usCost,best.themCost,best.edge],[0,27,0,8.1,8.1]);
assert.equal(best.after.joint.rounds[0].them.Jungle,'Jarvan IV');
assert.equal(best.after.joint.rounds[1].them.Jungle,'Poppy');
assert.equal(v.options.find(t=>t.name==='Sejuani').edge,-1.8);
assert.equal(model.analyze({game:3,side:'Blue'}).history.length+
  model.analyze({game:3,side:'Red'}).history.length,64);
assert.equal(model.analyze({game:3,patch:'absent'}).trends[0].rate,null);
const newPool=demo.pool.map(x=>x.name==='Poppy'?{...x,them:60}:x);
assert.notEqual(Coach.create({...demo,pool:newPool}).analyze().options[0].name,'Poppy');
console.log('Synthetic calibration, evidence, filtering, pressure and sensitivity passed.');

let checkedPlans=0;
function checkPlan(plan,teams,game,bans,locks) {
  const used=new Set(locks);
  let score=0,filled=0;
  for (const r of plan.rounds) {
    let thisRound=0;
    for (const s of teams) for (const role of roles) {
      const name=r[s][role];
      if (name===null) continue;
      assert.ok(name && !used.has(name));
      if (r.game===game) assert.ok(!bans.includes(name));
      used.add(name);
      const rating=model.rating(s,role,name);
      assert.ok(rating>0);
      thisRound+=rating;
      filled++;
    }
    assert.equal(r.score,thisRound);
    score+=thisRound*[100,70,49,34,24][r.game-game];
  }
  assert.equal(plan.filled,filled);
  assert.equal(plan.score,Math.round(score/10)/10);
  checkedPlans++;
}
for (let g=1;g<=5;g++) {
  const a=model.analyze({game:g});
  assert.equal(a.locks.length,10*(g-1));
  assert.equal(a.plan.joint.filled,10*(6-g));
  const scenarios=[[a.plan,[]],...a.options.map(option=>[option.after,[option.name]])];
  for (const [plan,bans] of scenarios) {
    checkPlan(plan.joint,['us','them'],g,bans,a.locks);
    for (const s of ['us','them']) checkPlan(plan[s],[s],g,bans,a.locks);
  }
  const lockedPicks=a.plan.joint.rounds[0];
  const fixed=model.analyze({game:g,picks:lockedPicks});
  for (const s of ['us','them']) assert.deepEqual(fixed.plan.joint.rounds[0][s],lockedPicks[s]);
  if (g>1) assert.throws(()=>model.analyze({game:g,bans:[a.locks[0]]}),/locked/);
}
assert.throws(()=>model.analyze({bans:['Poppy','Poppy']}),/already/);
assert.throws(()=>model.analyze({picks:{us:{Bot:'Poppy'}}}),/pool/);
assert.throws(()=>model.analyze({bans:v.available.slice(0,11)}),/ten/);
assert.throws(()=>model.analyze({bans:['Poppy'],picks:{them:{Jungle:'Poppy'}}}),/already/);
assert.equal(model.analyze({bans:v.available.slice(0,10)}).options.length,0);
assert.throws(()=>Coach.create({...demo,history:[demo.history[0],demo.history[0]]}),/Repeated/);
assert.throws(()=>Coach.create({...demo,pool:[...demo.pool,demo.pool[0]]}),/Duplicate/);
console.log(checkedPlans+' lineup plans replayed. Picks, bans, availability and totals passed.');

// Independent exhaustive enumeration. Every role may be left vacant and
// every legal unique-name assignment competes, with no use of engine code.
let seed=23, comparisons=0, witnesses=0;
const next=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const labels=['A','B','C','D','E'];
function exhaustive(pool,team,banned) {
  let maxCount=-1,maxScore=-1;
  function branch(index,taken,score) {
    if (index===roles.length) {
      if (taken.length>maxCount || (taken.length===maxCount && score>maxScore)) {
        maxCount=taken.length;
        maxScore=score;
      }
      return;
    }
    branch(index+1,taken,score);
    for (const t of pool) if (t.role===roles[index] && t[team]>0 &&
        !taken.includes(t.name) && t.name!==banned) {
      branch(index+1,[...taken,t.name],score+t[team]);
    }
  }
  branch(0,[],0);
  return [maxCount,maxScore];
}
for (let i=0;i<100;i++) {
  const rating=()=>next()<.5 ? 0 : 1+Math.floor(next()*100);
  const pool=roles.flatMap(role=>labels.map(name=>({name,role,us:rating(),them:rating()})));
  const small=Coach.create({us:'Left',them:'Right',pool,history:[],series:[]});
  const a=small.analyze({game:1,last:1});
  for (const [plan,ban] of [[a.plan,null],...a.options.map(o=>[o.after,o.name])]) {
    for (const team of ['us','them']) {
      const result=plan[team];
      assert.deepEqual([result.filled,result.score],exhaustive(pool,team,ban));
      comparisons++;
      if (result.filled<5) {
        const b=result.bottleneck;
        const choices=pool.filter(t=>b.roles.includes(t.role) && t[team]>0 && t.name!==ban);
        assert.deepEqual(new Set(b.choices),new Set(choices.map(t=>t.name)));
        assert.equal(b.slots-b.choices.length,b.deficit);
        assert.equal(b.deficit,5-result.filled);
        witnesses++;
      }
    }
  }
}
console.log(comparisons+' exact comparisons with exhaustive enumeration and '+witnesses+
  ' independently verified shortage certificates passed.');

// A second oracle explicitly tries each 3-game order of jungle champions.
// Every other role has an empty pool. A standard ban applies only now.
let horizonChecks=0;
for (let i=0;i<50;i++) {
  const pool=labels.map(name=>({name,role:'Jungle',us:1+Math.floor(next()*100),them:0}));
  const small=Coach.create({us:'Left',them:'Right',pool,history:[],series:[]});
  const a=small.analyze({game:1,last:3});
  for (const [plan,ban] of [[a.plan,null],...a.options.map(o=>[o.after,o.name])]) {
    let max=0;
    for (const x of pool) for (const y of pool) for (const z of pool) {
      if (x.name===ban || x===y || x===z || y===z) continue;
      max=Math.max(max,100*x.us+70*y.us+49*z.us);
    }
    assert.equal(plan.us.score,Math.round(max/10)/10);
    horizonChecks++;
  }
}
console.log(horizonChecks+' three-game discounted assignment comparisons passed.');

// Synthetic CSVs exercise the starter metadata structure without copying feeds.
const header='title,series_id,game_id,game_number,team1_name,team2_name,team1_id,team2_id,finished,session,session_valid,team1_side,started_at,patch';
const games=['\uFEFF'+header];
const roster=['title,series_id,game_id,team_id,character_name,session,player_name'];
for (let g=1;g<=5;g++) {
  games.push('lol,77,'+g+','+g+',"Frost, ""II""",Rivals,4,5,true,1,'+
    (g===5?'false':'true')+',blue,2026-01-01T12:30:00Z,Demo');
  for (let i=0;i<10;i++) {
    if (g===3 && i===9) continue;
    const name=demo.pool[g*11+i].name+'-'+g+'-'+i;
    roster.push('lol,77,'+g+','+(i<5?4:5)+','+name+',1,ignored');
  }
}
games.push('val,77,8,1,Other,Title,4,5,true,1,true,blue,2026-02-01,Demo');
const gameCsv=games.join('\r\n');
const teams=Coach.gridTeams(gameCsv);
assert.deepEqual(teams,['Frost, "II"','Rivals']);
const loaded=Coach.fromGrid(gameCsv,roster.join('\n'),teams[0],demo);
assert.deepEqual(loaded.importStats,{selected:4,accepted:2,skipped:2});
assert.equal(loaded.history[1].locked.length,10);
assert.equal(loaded.history[1].side,'Blue');
assert.ok(!JSON.stringify(loaded).includes('ignored'));
assert.equal(Coach.create(loaded).analyze().trends[0].bans,null);
assert.throws(()=>Coach.gridTeams('a,b'),/CSV/);
assert.throws(()=>Coach.gridTeams(header+'\n"broken'),/CSV/);
console.log('CSV quoting, invalid sessions, incomplete rosters and unknown bans passed.');
