/* Offline Fearless Draft analysis. No network, identifiers or external runtime. */
(function (root) {
  'use strict';
  const roles = Object.freeze(['Top','Jungle','Mid','Bot','Support']);
  const sides = ['us','them'];
  const weights = [100,70,49,34,24];
  const unique = xs => [...new Set(xs)];
  const round = x => Math.round(x*10)/10;
  const compare = (x,y) => x<y ? -1 : x>y ? 1 : 0;
  const assert = (ok,why) => { if (!ok) throw new Error(why); };
  const goodName = s => typeof s==='string' && s.trim()===s && s.length>0 &&
      s.length<=90 && !/[\x00-\x1f<>&]/.test(s);
  const names = xs => Array.isArray(xs) && xs.every(goodName);
  const isGame = n => Number.isInteger(n) && n>=1 && n<=5;

  function stats(rows, name) {
    const games = rows.length;
    const picked = rows.filter(g=>g.picks.includes(name));
    const known = rows.filter(g=>Array.isArray(g.bans));
    const bans = known.length ? known.filter(g=>g.bans.includes(name)).length : null;
    const picks = picked.length;
    if (!games) return {games,picks,bans,banGames:0,rate:null,low:null,high:null};
    const p=picks/games, z=1.959963984540054, k=z*z/games;
    const half = z*Math.sqrt((p*(1-p)+k/4)/games);
    return {games,picks,bans,banGames:known.length,rate:round(100*p),
      low:round(100*Math.max(0,(p+k/2-half)/(1+k))),
      high:round(100*Math.min(1,(p+k/2+half)/(1+k)))};
  }

  // Minimum-cost assignment, rectangular Hungarian primal-dual algorithm.
  // Extra zero-cost dummy columns represent unfilled role slots.
  function assign(cost) {
    const n=cost.length;
    if (!n) return [];
    const m=cost[0].length;
    const u=new Float64Array(n+1),v=new Float64Array(m+1);
    const p=new Int32Array(m+1),prev=new Int32Array(m+1);
    const seen=new Uint8Array(m+1),slack=new Float64Array(m+1);
    for (let i=1;i<=n;i++) {
      p[0]=i;
      seen.fill(0);
      slack.fill(Infinity);
      let j=0;
      do {
        seen[j]=1;
        const a=p[j], row=cost[a-1];
        let step=Infinity,next=0;
        for (let b=1;b<=m;b++) if (!seen[b]) {
          const reduced=row[b-1]-u[a]-v[b];
          if (reduced<slack[b]) { slack[b]=reduced; prev[b]=j; }
          if (slack[b]<step) { step=slack[b]; next=b; }
        }
        for (let b=0;b<=m;b++) {
          if (seen[b]) { u[p[b]]+=step; v[b]-=step; }
          else slack[b]-=step;
        }
        j=next;
      } while (p[j]);
      do {
        const prevCol=prev[j];
        p[j]=p[prevCol];
        j=prevCol;
      } while (j);
    }
    const result=Array(n);
    for (let b=1;b<=m;b++) if (p[b]) result[p[b]-1]=b-1;
    return result;
  }

  function validation(data) {
    assert(data && typeof data==='object' && goodName(data.us) && goodName(data.them),
      'Give both teams short, distinct names.');
    assert(data.us!==data.them,'Teams must be different.');
    assert(Array.isArray(data.pool) && data.pool.length>0 && data.pool.length<=1200,
      'Supply a pool of champion and role scores.');
    const seen=new Set();
    for (const t of data.pool) {
      assert(t && goodName(t.name) && roles.includes(t.role),'Invalid champion or role.');
      const key=t.role+'|'+t.name;
      assert(!seen.has(key),'Duplicate score for '+key+'.');
      seen.add(key);
      for (const s of sides) assert(Number.isInteger(t[s]) && t[s]>=0 && t[s]<=100,
        'Comfort ratings must be whole numbers from 0 to 100.');
    }
    assert(unique(data.pool.map(t=>t.name)).length<=250,'At most 250 champions are supported.');
    assert(Array.isArray(data.history) && data.history.length<=5000,'Supply up to 5,000 games.');
    const ids=new Set(),bySeries=new Map();
    for (const game of data.history) {
      assert(game && goodName(game.id) && goodName(game.series) && isGame(game.game),
        'Every game needs an ID, series and game number 1–5.');
      assert(!ids.has(game.id),'Repeated game ID '+game.id+'.');
      ids.add(game.id);
      if (!bySeries.has(game.series)) bySeries.set(game.series,new Map());
      const series=bySeries.get(game.series);
      assert(!series.has(game.game),'Duplicate game in '+game.series+'.');
      series.set(game.game,game);
      assert(names(game.picks) && game.picks.length===5 && names(game.versus) &&
        game.versus.length===5,'Expected five picks on each side in '+game.id+'.');
      assert(names(game.locked) && game.locked.length===10*(game.game-1),
        'Incorrect number of prior Fearless picks in '+game.id+'.');
      const all=[...game.picks,...game.versus,...game.locked];
      for (const key of ['bans','againstBans']) if (game[key]!=null) {
        assert(names(game[key]) && game[key].length<=5,'Invalid bans for '+game.id+'.');
        all.push(...game[key]);
      }
      assert(unique(all).length===all.length,'Repeated or previously locked champion in '+game.id+'.');
      for (const key of ['opponent','side','date','patch']) {
        if (game[key]!=null) assert(goodName(game[key]),'Invalid '+key+' in '+game.id+'.');
      }
    }
    for (const series of bySeries.values()) for (const g of series.values()) {
      for (const prev of series.values()) if (prev.game<g.game) {
        assert([...prev.locked,...prev.picks,...prev.versus].every(c=>g.locked.includes(c)),
          'The locks in '+g.id+' do not include all earlier picks.');
      }
    }
    assert(Array.isArray(data.series) && data.series.length<=5,'Expected a practice series.');
    const played=new Set();
    for (const g of data.series) for (const side of sides) for (const role of roles) {
      const name=g?.[side]?.[role];
      assert(goodName(name) && !played.has(name),'Duplicate or missing practice pick for '+role+'.');
      played.add(name);
    }
  }

  function create(input) {
    const data=JSON.parse(JSON.stringify(input));
    validation(data);
    const ratings={us:{},them:{}};
    const poolNames=unique(data.pool.map(t=>t.name));
    const topRole=new Map();
    for (const s of sides) for (const role of roles) {
      ratings[s][role]=new Map(data.pool.filter(c=>c.role===role && c[s]>0).map(c=>[c.name,c[s]]));
    }
    for (const t of data.pool) {
      if (!topRole.has(t.name) || topRole.get(t.name).them<t.them) topRole.set(t.name,t);
    }
    const rating=(s,role,name)=>ratings[s]?.[role]?.get(name)||0;
    const allNames=unique([...poolNames,...data.history.flatMap(g=>[...g.picks,...(g.bans||[])])]);
    const catalog=new Set(poolNames);
    function analyze(config={}) {
      const game=config.game??3, last=config.last??5;
      assert(isGame(game) && isGame(last) && game<=last,'Choose a game within the series.');
      const series=config.series??data.series;
      const locks=config.locks??series.slice(0,game-1).flatMap(g=>
        sides.flatMap(s=>roles.map(r=>g[s]?.[r])));
      assert(names(locks) && locks.length===(game-1)*10 &&
        unique(locks).length===locks.length,'Each completed game must contain ten unique picks.');
      const bans=config.bans??[];
      assert(names(bans) && bans.length<=10,'Use up to ten standard bans in this game.');
      const occupied=new Set(locks);
      const register=name=>{
        assert(catalog.has(name),'Champion missing from the practice pool.');
        assert(!occupied.has(name),name+' is already picked, banned or locked.');
        occupied.add(name);
      };
      bans.forEach(register);
      const picks={us:{},them:{}};
      for (const s of sides) {
        const selected=config.picks?.[s]??{};
        for (const [role,name] of Object.entries(selected)) {
          if (name==null || name==='') continue;
          assert(roles.includes(role) && rating(s,role,name)>0,'Pick outside the '+role+' pool.');
          register(name);
          picks[s][role]=name;
        }
      }
      const available=poolNames.filter(name=>!occupied.has(name));
      const rows=roles.map(role=>{
        const row={role};
        for (const s of sides) row[s]=available.filter(name=>rating(s,role,name)>0)
          .sort((a,b)=>rating(s,role,b)-rating(s,role,a) || compare(a,b));
        return row;
      });
      const matches=data.history.filter(g=>
        (!config.patch || config.patch==='All' || g.patch===config.patch) &&
        (!config.side || config.side==='All' || g.side===config.side));
      const trends=allNames.map(name=>{
        // Count a game only when this champion survived previous games'
        // Fearless locks. Standard bans count as opportunities at draft start.
        const evidence=matches.filter(g=>!g.locked.includes(name));
        const recent=stats(evidence.filter(g=>g.game>=3),name);
        const first=stats(evidence.filter(g=>g.game<=2),name);
        const current=stats(evidence.filter(g=>g.game===game),name);
        return {name,role:topRole.get(name)?.role||'Unknown',...stats(evidence,name),
          early:first.rate,late:recent.rate,first,recent,current,evidence,
          locked:locks.includes(name),available:available.includes(name)};
      }).sort((a,b)=>(b.current.low??-1)-(a.current.low??-1)||b.picks-a.picks||compare(a.name,b.name));
      const byName=new Map(trends.map(t=>[t.name,t]));
      // A current-game ban is reversible next game. A pick is not.
      const candidates=[...available,...bans];
      function plan(teams,ban=null) {
        const rounds=[], slots=[];
        let score=0,possible=0,filled=0;
        for (let g=game;g<=last;g++) {
          const roundData={game:g,us:{},them:{},score:0};
          rounds.push(roundData);
          const weight=weights[g-game];
          for (const s of teams) for (const role of roles) {
            const locked=g===game && picks[s][role];
            possible+=weight*100;
            if (locked) {
              const pts=rating(s,role,locked);
              roundData[s][role]=locked;
              roundData.score+=pts;
              score+=pts*weight;
              filled++;
            } else slots.push({g,s,role,weight,roundData});
          }
        }
        const m=candidates.length;
        // A filled slot is always preferred. Prioritize covering the
        // current draft before optimizing the discounted comfort total.
        const matrix=slots.map(({g,s,role,weight})=>{
          const row=new Float64Array(m+slots.length);
          const table=ratings[s][role];
          for (let j=0;j<m;j++) {
            const name=candidates[j],value=table.get(name);
            if (value && (g!==game || (name!==ban && j<available.length))) {
              row[j]=-10000000-(g===game?600000:0)-weight*value;
            } else row[j]=10000000;
          }
          return row;
        });
        const assignment=assign(matrix);
        const missing=[],owner=new Map();
        assignment.forEach((j,i)=>{
          const {roundData,s,role,weight}=slots[i];
          const name=candidates[j];
          roundData[s][role]=name??null;
          if (!name) { missing.push(i);return; }
          owner.set(j,i);
          const pts=rating(s,role,name);
          roundData.score+=pts;
          score+=weight*pts;
          filled++;
        });
        let bottleneck=null;
        if (missing.length) {
          // Alternating reachability from unmatched slots gives a concrete
          // Hall witness. These slots have too few distinct eligible names.
          const blocked=new Set(missing),neighbors=new Set();
          for (const i of blocked) for (let j=0;j<m;j++) {
            if (matrix[i][j]>=0) continue;
            neighbors.add(j);
            if (owner.has(j)) blocked.add(owner.get(j));
          }
          bottleneck={roles:unique([...blocked].map(i=>slots[i].role)),slots:blocked.size,
            choices:[...neighbors].map(j=>candidates[j]),deficit:blocked.size-neighbors.size,
            positions:[...blocked].map(i=>({game:slots[i].g,side:slots[i].s,role:slots[i].role}))};
        }
        if (teams.length===1) for (const r of rounds) r.picks=r[teams[0]];
        return {score:round(score/100),quality:round(100*score/possible),
          needed:rounds.length*5*teams.length,filled,rounds,bottleneck};
      }
      const p={us:plan(['us']),them:plan(['them']),joint:plan(sides)};
      const options=bans.length>=10 ? [] : available.map(name=>{
        const us=plan(['us'],name),them=plan(['them'],name);
        const usCost=round(p.us.score-us.score),themCost=round(p.them.score-them.score);
        return {...byName.get(name),usCost,themCost,edge:round(themCost-usCost),
          usNow:p.us.rounds[0].score-us.rounds[0].score,
          themNow:p.them.rounds[0].score-them.rounds[0].score,
          usLost:p.us.filled-us.filled,themLost:p.them.filled-them.filled,
          after:{us,them,joint:plan(sides,name)}};
      }).sort((a,b)=>b.edge-a.edge || (b.current.low??-1)-(a.current.low??-1) || compare(a.name,b.name));
      const actionOrder=[
        'us ban','them ban','us ban','them ban','us ban','them ban',
        'us pick','them pick','them pick','us pick','us pick','them pick',
        'them ban','us ban','them ban','us ban',
        'them pick','us pick','us pick','them pick'
      ];
      const nextIndex=bans.length+Object.keys(picks.us).length+Object.keys(picks.them).length;
      const turn=actionOrder[nextIndex]?.split(' ');
      const next=turn ? {side:config.blue==='them'?(turn[0]==='us'?'them':'us'):turn[0],
        type:turn[1],index:nextIndex} : null;
      return {game,last,locks:[...locks],bans:[...bans],available,picks,rows,plan:p,
        options,trends,next,history:matches,seriesCount:unique(matches.map(g=>g.series)).length};
    }
    return {analyze,rating,data};
  }

  // Parse the public starter format in memory. Keep no roster identities.
  // A quoted field may contain commas, embedded newlines or doubled quotes.
  function csv(text,required,callback) {
    assert(typeof text==='string' && text.length<=100000000,'Choose a CSV under 100 MB.');
    const content=text.replace(/^\uFEFF/,'');
    let header=null,row=[],token='',quoted=false,closed=false;
    for (let i=0;i<=content.length;i++) {
      const ch=i===content.length?'\n':content[i];
      if (quoted) {
        if (ch==='"') {
          if (content[i+1]==='"') { token+='"'; i++; }
          else { quoted=false; closed=true; }
        } else token+=ch;
      } else if (ch===',' || ch==='\n' || ch==='\r') {
        row.push(token.trim());
        token='';
        closed=false;
        if (ch===',') continue;
        if (row.length===1 && !row[0]) { row=[]; continue; }
        if (!header) {
          header=row.map(s=>s.toLowerCase());
          assert(unique(header).length===header.length,'Duplicate CSV heading.');
          for (const column of required) assert(header.includes(column),'CSV missing '+column+'.');
        } else {
          assert(row.length===header.length,'A CSV record has the wrong number of columns.');
          const record=Object.create(null);
          for (let j=0;j<header.length;j++) record[header[j]]=row[j];
          callback(record);
        }
        row=[];
      } else if (ch==='"' && !token && !closed) quoted=true;
      else {
        assert(!closed && ch!=='"','Invalid CSV quoting.');
        token+=ch;
      }
    }
    assert(header && !quoted,'Empty or incomplete CSV.');
  }
  const gameHeaders=['title','series_id','game_id','game_number','team1_name',
    'team2_name','team1_id','team2_id','finished'];
  const rosterHeaders=['title','series_id','game_id','team_id','character_name'];
  const yes=s=>/^(true|1|yes)$/i.test(s);
  const actual=g=>g.title.toLowerCase()==='lol' && yes(g.finished) &&
    (g.session_valid===undefined || yes(g.session_valid)) && isGame(Number(g.game_number));
  const gameKey=r=>JSON.stringify([r.series_id,r.session||'1',r.game_id]);
  function gridTeams(gamesCsv) {
    const counts=new Map();
    csv(gamesCsv,gameHeaders,g=>{
      if (actual(g)) for (const team of [g.team1_name,g.team2_name]) {
        if (goodName(team)) counts.set(team,(counts.get(team)||0)+1);
      }
    });
    return [...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||compare(a,b));
  }
  function fromGrid(gamesCsv,rostersCsv,teamName,base=root.DEMO) {
    assert(base && base.pool && base.series,'Supply a practice pool and series.');
    const selected=new Map(),series=new Map();
    csv(gamesCsv,gameHeaders,g=>{
      if (!actual(g) || (g.team1_name!==teamName && g.team2_name!==teamName)) return;
      const key=gameKey(g);
      assert(!selected.has(key),'Duplicate session and game in the metadata.');
      const entry={g,byTeam:new Map([[g.team1_id,new Set()],[g.team2_id,new Set()]])};
      selected.set(key,entry);
      if (!series.has(g.series_id)) series.set(g.series_id,[]);
      series.get(g.series_id).push(entry);
    });
    assert(selected.size,'No finished valid League games for that team.');
    csv(rostersCsv,rosterHeaders,r=>{
      if (r.title.toLowerCase()!=='lol' || !r.character_name) return;
      const e=selected.get(gameKey(r));
      if (!e || !e.byTeam.has(r.team_id)) return;
      e.byTeam.get(r.team_id).add(r.character_name);
    });
    const history=[];
    for (const [seriesId,entries] of series) {
      const locked=[];
      entries.sort((a,b)=>Number(a.g.game_number)-Number(b.g.game_number));
      for (const {g,byTeam} of entries) {
        const game=Number(g.game_number);
        const i=g.team1_name===teamName?1:2,j=3-i;
        const picks=[...byTeam.get(g['team'+i+'_id'])];
        const versus=[...byTeam.get(g['team'+j+'_id'])];
        // No invented lock status after a gap, partial roster or repeat.
        if (locked.length!==10*(game-1) || picks.length!==5 || versus.length!==5 ||
            unique([...locked,...picks,...versus]).length!==10*game) break;
        const color=g['team'+i+'_side']||'Unknown';
        history.push({id:seriesId+'-G'+game,series:seriesId,game,locked:[...locked],
          date:(g.started_at||'Unknown').slice(0,10),patch:g.patch||'Unknown',
          side:color[0].toUpperCase()+color.slice(1).toLowerCase(),
          opponent:g['team'+j+'_name'],picks,versus,bans:null,againstBans:null});
        locked.push(...picks,...versus);
      }
    }
    assert(history.length,'No complete League drafts. Check the matching roster and game files.');
    history.sort((a,b)=>compare(a.date,b.date)||compare(a.series,b.series)||a.game-b.game);
    const result={...base,them:teamName,history,synthetic:false,
      practiceSynthetic:base.practiceSynthetic??base.synthetic??false,
      source:'Local GRID import · picks only',
      importStats:{selected:selected.size,accepted:history.length,skipped:selected.size-history.length}};
    validation(result);
    return result;
  }
  function toCSV(view,series,data) {
    // Only the practice plan and coach ratings leave the workspace.
    // No imported match records, IDs, scouting rates or player names.
    const rows=[['game','team','role','champion','bans','alternatives']];
    const list=xs=>xs.map(name=>{
      assert(goodName(name) && !name.includes('|'),'Remove separators from champion names before CSV export.');
      return name;
    }).join('|');
    const options={us:{},them:{}};
    for (const s of sides) for (const role of roles) {
      options[s][role]=list(data.pool.filter(x=>x.role===role && x[s]>0)
        .sort((a,b)=>b[s]-a[s] || compare(a.name,b.name)).map(x=>x.name));
    }
    for (let g=1;g<=view.last;g++) {
      const row=g<view.game?series[g-1]:view.plan.joint.rounds[g-view.game];
      const bans=list(g===view.game?view.bans:row.bans||[]);
      for (const s of sides) for (const role of roles) {
        const name=row[s][role]??'';
        rows.push([g,data[s],role,name,s==='us' && role===roles[0]?bans:'',options[s][role]]);
      }
    }
    function cell(value) {
      let s=String(value);
      // Avoid starting a spreadsheet formula on imported labels.
      if (/^[=+@-]/.test(s)) s="'"+s;
      return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
    }
    return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  const api={roles,create,gridTeams,fromGrid,toCSV};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  else root.Coach=api;
})(globalThis);
