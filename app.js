/* Cutline — a local, reversible draft desk. No remote services or persisted match data. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const dialog = $('#pop');
const esc = x => String(x ?? '').replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]);
const copy = a => JSON.parse(JSON.stringify(a));
const games = [1,2,3,4,5], sides = ['us','them'], roles = Coach.roles;
const round = v => Math.round(v*10)/10;
const signed = n => n>0 ? '+'+round(n) : n<0 ? '−'+round(-n) : '0';
const pct = n => n==null ? '—' : round(n)+'%';
const names = a => [...new Set(a)];
const paths = {
  scope:'M2 12h5m10 0h5M12 2v5m0 10v5M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M11 12h2',
  board:'M3 4h6v16H3zM15 4h6v16h-6zM8 9h8M8 15h8',
  map:'M3 5h6v5H3zM15 14h6v5h-6zM6 10v6h9M9 7h9v7',
  data:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6m-16 6c0 4 16 4 16 0',
  doc:'M5 2h10l4 4v16H5zM9 10h6m-6 4h6m-6 4h4M14 2v5h5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  tick:'M5 12l5 5 9-10', cross:'M6 6l12 12M18 6 6 18',
  add:'M12 5v14M5 12h14', next:'M3 12h17M13 5l7 7-7 7',
  swap:'M3 8h17l-5-5M21 16H4l5 5', undo:'M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-2',
  ban:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M6 6l12 12',
  search:'M3 10a7 7 0 1 0 14 0a7 7 0 1 0-14 0M15 15l6 6',
  arrow:'M9 6l6 6-6 6', down:'M6 9l6 6 6-6',
  info:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0m9-1v5m0-9v.1',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2',
  export:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  load:'M12 16V4M7 9l5-5 5 5M4 16v5h16v-5',
  reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  sparkle:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
  filter:'M4 6h16M7 12h10m-7 6h4',
  Top:'M4 19V5h14M4 5l8 8M9 4v5H4M14 19h6v-6',
  Jungle:'M4 3l6 5 2 12-6-5zm16 1-5 6-3 10 6-6zm-7 2V2',
  Mid:'M4 4h9L4 13zm16 16h-9l9-9zM4 20 20 4',
  Bot:'M20 5v14H6m14 0-8-8m3 9v-5h5M10 5H4v6',
  Support:'M2 6h6l4 5 4-5h6l-5 7-5 3-5-3zM12 4v2m0 10v5'
};
const icon = (name,size=17) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
const attr = (act,val='') => `data-act="${act}" data-val="${esc(val)}"`;
const button = (act,val,body,cls='',tip='') =>
  `<button type="button" ${attr(act,val)} class="${cls}" ${tip?`title="${esc(tip)}" aria-label="${esc(tip)}"`:''}>${body}</button>`;
const choose = (list,sel) => list.map(([val,word])=>`<option value="${esc(val)}" ${sel===val?'selected':''}>${esc(word)}</option>`).join('');
const score = n => `<span class="num ${n>0?'mint':n<0?'red':'dim'}">${signed(n)}</span>`;
const rank = n => String(n+1).padStart(2,'0');
const number = n => Number.isInteger(n) ? n : round(n);

// A procedural glyph for each name. Geometry and palette are generated locally.
function sigil(name, size=36) {
  if (!name) return `<span class="empty-glyph" style="--sz:${size}px">${icon('add')}</span>`;
  let seed=41;
  for (const c of name) seed=(seed*31+c.charCodeAt(0))>>>0;
  const tones=['#a792fe','#6ad6ff','#ffab71','#b3e78a','#ee94bb','#8cafff','#f9dc84','#5ddccd'];
  const color=tones[(seed>>>4)%tones.length];
  const a=4+seed%8, b=14+((seed>>>3)%6), c=7+(seed>>>8)%8;
  const wings=`M 21 30 L ${a} ${b} L 19 ${c} L 12 22 L 20 18 Z`;
  const middle=(seed%3===0)?'M24 6L29 18L24 37L19 18Z':(seed%3===1)?'M24 9L29 20L24 25L19 20ZM24 29L28 33L24 40L20 33Z':'M24 7L30 21L24 19L18 21ZM24 23L27 29L24 40L21 29Z';
  return `<svg aria-hidden="true" class="sigil" style="--sz:${size}px;color:${color}" viewBox="0 0 48 48" fill="currentColor"><rect width="48" height="48" rx="10" opacity=".105"/><path d="M6 24L24 6L42 24L24 42Z" stroke="currentColor" stroke-width=".75" fill="none" opacity=".24"/>
  <path d="${wings}" opacity=".75"/><path d="${wings}" transform="translate(48) scale(-1 1)" opacity=".75"/><path d="${middle}"/><path d="M10 31L19 36L24 42L29 36L38 31L24 44Z" opacity=".52"/></svg>`;
}
let data=copy(DEMO), model=Coach.create(data);
const blank=()=>({us:{},them:{}});
function initial(d) {
  return {game:Math.min(3,d.series.length+1),series:copy(d.series),bans:[],picks:blank(),
          patch:'All',side:'All',page:'lab',focus:'',compare:'',sort:'edge',role:'All',search:'',marks:[]};
}
let state=initial(data), v, stack=[], pendingCSV={}, toastTimer;
const team = s=>esc(data[s]);
const countPicks=()=>sides.reduce((n,s)=>n+Object.keys(state.picks[s]).length,0);
const analysis = s=>model.analyze(s);
const selected = ()=>v.options.find(t=>t.name===state.focus);
function render() {
  v=analysis(state);
  if (!selected()) state.focus=v.options[0]?.name || '';
  $('#tabs').innerHTML=[['lab','scope','Ban lab'],['board','board','Draft board'],['plan','map','Series plan']]
    .map(([a,b,c])=>`<button ${attr('page',a)} ${state.page===a?'aria-current="page"':''}>${icon(b)}${c}</button>`).join('');
  $('#tools').innerHTML=button('data','',icon('data')+'<span>Data</span>','muted-btn','Data and comfort ratings')+
    button('brief','',icon('doc')+'<span>Match brief</span>','soft-btn','Open match brief');
  $('#series').innerHTML=`<div class="match">
    <div class="eyebrow series-meta"><i></i> ${data.synthetic?'Synthetic scrims':'Imported history'} <span>·</span> Best of 5</div>
    <h1><b>${team('us')}</b><span>vs</span><b>${team('them')}</b></h1></div>
    <div class="series-center" role="group" aria-label="Choose a game">${games.map(g=>`<button ${attr('game',g)} aria-label="Game ${g}" aria-pressed="${g===state.game}" ${g>state.series.length+1?'disabled':''} class="${g<state.game?'earlier':''}">${g<state.game?icon('tick',14):''}<span>G${g}</span></button>`).join('')}</div>
    <div class="series-ops">${button('locks','',icon('lock',16)+`<b>${v.locks.length}</b> locked`,'outline','Review Fearless locks')}
    <button type="button" data-act="undo" aria-label="Undo last draft change" title="Undo last draft change" ${stack.length?'':'disabled'} class="icon-btn">${icon('undo')}</button>
    ${button('reset','',icon('reset'),'icon-btn','Reset this series')}</div>`;
  $('#tray').innerHTML=`<div class="tray-heading">G${state.game} bans <span>${v.bans.length}/10</span></div>
    <div class="chips">${v.bans.map(name=>button('unban',name,icon('ban',13)+esc(name)+icon('cross',14),'chip','Remove ban on '+name)).join('')}
    ${!v.bans.length?'<span class="tray-hint">Bans expire after this game. Picks lock for both teams.</span>':''}
    ${v.bans.length<10?button('addban','',icon('add',14)+'Add ban','add-ban'):''}</div>
    <div class="avail">${v.available.length} available</div>`;
  $('#content').innerHTML=state.page==='lab'?lab():state.page==='board'?board():seriesPlan();
  $('#footer').innerHTML=`<span>${data.synthetic?'Simulated series and coach ratings':data.practiceSynthetic?'Imported history · simulated series and coach ratings':'Imported data · verify ratings'} &nbsp; / &nbsp; Offline workspace</span>${button('method','',icon('info',15)+'How scoring works','link')}`;
}
function notify(msg) {
  clearTimeout(toastTimer);
  $('#toast').textContent=msg;
  $('#toast').classList.add('on');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),2300);
}
function commit(update,msg) {
  const old=copy(state);
  try {
    update();
    render();
    stack.push(old);
    if (stack.length>50) stack.shift();
    $('.series-ops [data-act="undo"]').disabled=false;
    if (dialog.open) dialog.close();
    if (msg) notify(msg);
  } catch(err) {
    state=old;
    render();
    notify(err.message);
  }
}
function byGame(o,g) {
  const games=o.evidence.filter(x=>x.game===g);
  const picks=games.filter(x=>x.picks.includes(o.name)).length;
  return {games:games.length,picks,rate:games.length?round(100*picks/games.length):null};
}
function chart(o) {
  return `<div class="chart">
    <div class="chart-title"><span>Pick rate by game</span><small>When unlocked</small></div>
    <div class="plot">${games.map(g=>{
      const r=byGame(o,g);
      return `<button class="barwrap ${state.game===g?'here':''}" ${attr('sample',g)} title="G${g} · ${r.picks} of ${r.games} eligible games · inspect history">
        <span class="bar-track"><i style="height:${r.rate || 0}%"></i><b style="bottom:${r.rate||0}%">${pct(r.rate)}</b></span><span>G${g}</span></button>`;
    }).join('')}</div></div>`;
}
function lab() {
  const focus=selected();
  if (!focus) return `<div class="box empty-state"><h2>Ban phase complete</h2><p>${v.bans.length} bans this game. Choose a legal lineup or review the next games.</p>${button('page','board','Open draft board '+icon('next'),'primary')}</div>`;
  const {current:c,name}=focus;
  const patches=names(data.history.map(g=>g.patch).filter(Boolean)).sort();
  return `<div class="lab-grid">
    <div class="leftpanels">
      <article class="box readout">
        <div class="panel-head"><div class="eyebrow"><i class="beacon"></i>${team('them')} scouting</div>
          <div class="inline filters"><select aria-label="Filter by patch" id="patch">${choose([['All','All patches'],...patches.map(p=>[p,p])],state.patch)}</select>
          <select aria-label="Filter opponent side" id="side">${choose([['All','Both sides'],['Blue','Blue side'],['Red','Red side']],state.side)}</select></div></div>
        <div class="hero">
          <div class="focus">
            <div class="hero-name">${sigil(name,54)}<div><h2>${esc(name)}</h2><span title="Best-rated role in the practice pool">${icon(focus.role,14)} ${esc(focus.role)} pool · Game ${state.game}</span></div></div>
            <div class="stat"><strong>${c.games?c.picks:'—'}</strong><span>/ ${c.games}</span><p>${team('them')} picks<br>in eligible games</p></div>
            <div class="confidence">${c.games?`${pct(c.rate)} pick rate &nbsp;·&nbsp; 95% interval ${pct(c.low)}–${pct(c.high)}`:'No eligible games in this sample.'}</div>
          </div>
          ${chart(focus)}
        </div>
        <div class="read-foot"><span>${c.games && c.games<5?'Small sample · ':''}${v.history.length} games across ${v.seriesCount} series</span>${button('sample',state.game,'View evidence '+icon('arrow',15),'link')}</div>
      </article>
      ${impact(focus)}
    </div>
    <aside class="box sidebar">
      <div class="panel-head"><h2>Ban shortlist</h2><select id="sort" aria-label="Sort ban shortlist">${choose([['edge','Net edge'],['rate','Pick rate'],['themCost','Rival cost'],['usCost','Own cost']],state.sort)}</select></div>
      <div class="queue-tools"><label class="search">${icon('search')}<input id="find" aria-label="Search champions" placeholder="Search champions" value="${esc(state.search)}" autocomplete="off"></label>
      <select aria-label="Filter by role" id="role">${choose([['All','All roles'],...roles.map(r=>[r,r])],state.role)}</select></div>
      <div class="list-labels"><span>Champion</span><span>G${state.game} picks</span><span>Edge</span></div>
      <div id="queue" class="queue">${queue()}</div>
    </aside>
  </div>`;
}
function queue() {
  const listed=v.options.filter(o=>(state.role==='All'||data.pool.some(p=>p.role===state.role&&p.name===o.name))
    &&o.name.toLowerCase().includes(state.search.trim().toLowerCase()));
  const metric=o=>state.sort==='rate'?(o.current.rate??-1):o[state.sort];
  listed.sort((a,b)=>metric(b)-metric(a));
  return listed.map((o,i)=>`<button class="candidate" ${attr('focus',o.name)} aria-pressed="${o.name===state.focus}">
    <span class="label-pair"><span class="ordinal">${rank(i)}</span>${sigil(o.name,34)}<span class="row-name"><b>${esc(o.name)}</b><small>${esc(o.role)}</small></span></span>
    <span class="num">${pct(o.current.rate)}</span>${score(o.edge)}</button>`).join('')||
    `<div class="no-results">No eligible matches. Check locks, picks and bans. ${button('clear-filter','','Clear filters','link')}</div>`;
}
function paired(o) {
  return v.options.find(x=>x.name===state.compare&&x.name!==o.name) ||
    v.options.find(x=>x.name!==o.name&&x.role===o.role&&x.usCost>0) ||
    v.options.find(x=>x.name!==o.name);
}
function impact(o) {
  const alt=paired(o);
  const scale=Math.max(1, ...v.options.flatMap(x=>[x.themCost,x.usCost]));
  const impactRow=(s,c)=>`<div class="impact-row"><span>${team(s)}</span><div class="rail"><b class="${s}" style="width:${Math.max(0,100*c/scale)}%"></b></div><strong class="num">${number(c)}</strong></div>`;
  return `<article class="box impact"><div class="panel-head"><h2>Cost of the ban</h2>
    ${button('method','',icon('info',16)+'Comfort points','link muted')}</div>
    <div class="effect"><div>${impactRow('them',o.themCost)}${impactRow('us',o.usCost)}</div>
      <div class="edge"><span>Net edge</span>${score(o.edge)}</div></div>
    <p class="explain">${narrative(o)}</p>
    <div class="actions">${button('ban',o.name,icon('ban')+'Ban '+esc(o.name),'primary')}
    ${alt?button('compare',alt.name,icon('swap')+'Compare with '+esc(alt.name),'outline'):''}
    ${button('page','board','Draft board '+icon('next'),'link move')}</div></article>`;
}
function narrative(o) {
  const short=o.after.joint.bottleneck;
  if(short) return `<span class="orange">Coverage warning · ${short.slots} slots share just ${short.choices.length} eligible picks. Review ${short.roles.map(esc).join(', ')} before comparing scores.</span>`;
  const misplaced=o.usLost>0 || o.themLost>0;
  if (misplaced) return `This ban leaves ${o.usLost} additional unfilled slots for ${team('us')} and ${o.themLost} for ${team('them')} across the series.`;
  if (o.edge<0) return `Banning ${esc(o.name)} costs ${team('us')} ${round(-o.edge)} more points than ${team('them')} across the remaining games.`;
  if (!o.edge) return 'The two projected lineups lose the same number of comfort points.';
  const old=v.plan.them.rounds[0].picks, next=o.after.them.rounds[0].picks;
  const role=roles.find(r=>old[r]===o.name && next[r]);
  const text=role?`${team('them')} could switch to <strong>${esc(next[role])}</strong> at ${role.toLowerCase()}. `:'';
  return text+(o.usCost===0?`${team('us')} keeps its full projected comfort score.`:`The change costs ${team('us')} ${o.usCost} points across the remaining games.`);
}
// DRAFT WORKSPACE

function shortage(plan) {
  const b=plan.bottleneck;
  if(!b)return '';
  const labels=b.positions.map(p=>'G'+p.game+' · '+team(p.side)+' · '+esc(p.role));
  return `<details class="warning"><summary>${b.deficit} uncovered · ${b.slots} positions depend on ${b.choices.length} distinct choices</summary>
  <p>${labels.join(' / ')}</p><p>Eligible choices · ${b.choices.map(esc).join(', ')||'None'}</p>
  <p>Revisit a pick or ban, or edit the team pools under Data before using this plan.</p></details>`;
}
function board() {
  const joint=v.plan.joint, now=joint.rounds[0];
  const slot=(s,r)=>{
    const locked=state.picks[s][r];
    const n=locked||now[s][r];
    return button('slot',s+' '+r,`${sigil(n,40)}<span class="row-name"><b>${esc(n||'Choose a pick')}</b><small>${locked?'Selected':n?'Suggested':'No coverage'}</small></span><span class="num">${n?model.rating(s,r,n):'—'}</span>${icon('arrow')}`,'slot '+s+(locked?' chosen':''));
  };
  const complete=countPicks()===10;
  return `<article class="box board"><div class="panel-head"><div><div class="eyebrow">Game ${state.game} / ${countPicks()} of 10 picks</div><h2>Draft board</h2></div>
  ${button('page','plan','Series plan '+icon('next'),'outline')}</div>
  <div class="banner">${state.bans.length?'This game only · '+state.bans.map(esc).join(', ')+' banned. ':''}${complete?'Both lineups are set.':'Choose any slot to edit. Suggestions maximize combined comfort without repeating picks.'}</div>
  ${shortage(joint)}
  <div class="match-head"><strong class="mint">${team('us')}</strong><span>Role</span><strong class="orange">${team('them')}</strong></div>
  ${roles.map(r=>`<div class="match-row">${slot('us',r)}<span class="lane">${icon(r,20)}${r}</span>${slot('them',r)}</div>`).join('')}
  <div class="actions">${complete?(state.game<5?button('advance','','Lock picks &amp; start G'+(state.game+1)+' '+icon('next'),'primary'):button('brief','','Review match brief','primary')):button('fill','',icon('sparkle')+'Apply lineup','primary')}
  ${button('clear','','Clear picks','outline')}
  <span class="move subtle">${joint.filled}/${joint.needed} slots covered through G5</span></div></article>`;
}
function seriesPlan(){
  const j=v.plan.joint;
  const rounds=games.map(g=>g<state.game?state.series[g-1]:j.rounds[g-state.game]);
  const alert=j.filled!==j.needed;
  return `<article class="box plan"><div class="panel-head"><div><div class="eyebrow">Best of 5 / Shared champion pool</div><h2>Series plan</h2></div>
  ${button('page','board','Edit draft '+icon('next'),'outline')}</div>
  <div class="banner">${alert?`${j.needed-j.filled} unfilled slots. Review the team pools and bans.`:`${j.filled} unique picks projected from G${state.game} to G5. No repeats across teams.`} ${state.bans.length && state.game<5?`G${state.game} bans expire before G${state.game+1}.`:''}</div>
  ${shortage(j)}
  <div class="table-wrap"><table class="series-table"><thead><tr><th>Role</th>${games.map(g=>`<th class="${g===state.game?'mint':''}">G${g} · ${g<state.game?'Locked':g===state.game?'Current':'Projected'}</th>`).join('')}</tr></thead>
  ${sides.map(s=>`<tbody><tr><th colspan="6" class="${s==='us'?'mint':'orange'}">${team(s)}</th></tr>
  ${roles.map(r=>`<tr><td>${icon(r,15)} ${r}</td>${rounds.map((game,i)=>{
    const n=game[s][r], highlight=i>=state.game&&state.bans.includes(n);
    return `<td class="${i+1<state.game?'past':i+1===state.game?'now':''} ${highlight?'returning':''}">${esc(n||'—') } ${highlight?'↩':''}</td>`;
  }).join('')}</tr>`).join('')}</tbody>`).join('')}</table></div>
  <div class="read-foot"><span>↩ Returning after a one-game ban · Later games assume no new bans</span>${button('brief','','Open brief '+icon('arrow'),'link')}</div></article>`;
}
function pop(title,html,wider=false){
  dialog.className=wider?'wide':'';
  dialog.innerHTML=`<div class="panel-head"><h2 id="dialog-title">${title}</h2>${button('close','',icon('cross',21),'icon-btn','Close')}</div><div class="modal-body">${html}<div id="error" role="alert"></div></div>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
function comparison(){
  const a=selected(), b=paired(a);
  const item=o=>{
    const later=o.after.them.rounds.slice(1).find(r=>Object.values(r.picks).includes(o.name));
    return `<div class="comp"><div class="hero-name">${sigil(o.name,44)}<h3>${esc(o.name)}</h3></div>
    <dl>${[['G'+state.game+' pick rate',pct(o.current.rate)],['Rival cost now',o.themNow],['Rival series cost',o.themCost],['Own series cost',o.usCost],['Net edge',score(o.edge)]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
    <p>${narrative(o)} ${later?esc(o.name)+' returns in G'+later.game+' in their projection.':''}</p>
    ${button('ban',o.name,icon('ban')+'Ban '+esc(o.name),o.edge>=Math.max(a.edge,b.edge)?'primary':'outline')}</div>`;
  };
  pop('Compare bans',`<div class="panel-head"><span>Against ${esc(a.name)} in G${state.game}</span><select id="other" aria-label="Other ban">${choose(v.options.filter(o=>o!==a).map(o=>[o.name,o.name]),b.name)}</select></div>
  <div class="split">${item(a)}${item(b)}</div>
  <p>Costs compare each team’s best remaining comfort score with and without this ban. Positive edge favors ${team('us')}. It does not estimate win probability.</p>`,true);
}
function sample(g){
  const o=selected(), rows=o.evidence.filter(h=>h.game===g), num=byGame(o,g);
  pop(`${esc(o.name)} · Game ${g} evidence`,`<p>${num.picks} picks across all roles in ${rows.length} eligible games. Earlier picks remove a champion from the sample. A standard ban still counts as a draft opportunity.</p>
  <div class="table-wrap"><table><thead><tr><th>Series</th><th>Patch</th><th>Side</th><th>${team('them')} picks</th></tr></thead><tbody>${rows.map(h=>`<tr><td>${esc(h.series)}</td><td>${esc(h.patch||'—')}</td><td>${esc(h.side||'—')}</td><td>${h.picks.map(n=>n===o.name?'<strong class="mint">'+esc(n)+'</strong>':esc(n)).join(' · ')}</td></tr>`).join('')}</tbody></table></div>
  <p>${data.synthetic?'Synthetic scrims':'Imported history'} · ${state.patch==='All'?'All patches':'Patch '+esc(state.patch)} · ${state.side==='All'?'Both sides':esc(state.side)+' side'}</p>`,true);
}
function picker(s,r) {
  const row=v.rows.find(x=>x.role===r);
  const available=row?row[s]:[...v.available].sort();
  const old=row?state.picks[s][r]:'';
  pop(row?team(s)+' · '+r:'Add a game-only ban',`<label class="search">${icon('search')}<input id="lookup" placeholder="Find champion" aria-label="Find champion" autocomplete="off"></label>
  ${old?button('remove',s+' '+r,'Remove '+esc(old),'outline'):''}<div id="picker">${available.map(n=>button(row?'pick':'ban',n,`${sigil(n,30)}${esc(n)}<span class="move">${row?model.rating(s,r,n):icon('ban')}</span>`,'pick-row')).join('')||'<p>No available champions.</p>'}</div>`);
  dialog.dataset.slot=s+' '+r;
  $('#lookup').focus();
}
function method(){
  pop('How scoring works',`<h3>1 · Scout eligible games</h3><p>Pick rate counts only games in which a champion was unlocked at draft start. The 95% Wilson interval shows sampling uncertainty. Patch and side filters change the evidence, leaving comfort ratings fixed.</p>
  <h3>2 · Compare one extra ban</h3><p>We separately optimize each team’s role assignments through Game 5, before and after the ban. Net edge equals their loss minus ours. Ratings run from 1 to 100. Zero excludes a pick. Games use weights of 100%, 70%, 49%, 34% and 24% starting now.</p>
  <h3>3 · Build a shared plan</h3><p>The board combines both teams into one assignment. Ten unique picks lock each game. Standard bans expire. Future games assume no additional bans. Filled slots take priority, then current coverage and weighted comfort. This is a planning scenario, not a turn simulator or outcome forecast.</p>
  <h3>Attribution</h3><p>Cutline isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>`);
}
// IMPORTS

function dataView() {
  pendingCSV={};
  pop('Data & ratings',`<p>${data.synthetic?'Synthetic practice dataset':esc(data.source||'Imported dataset')} · ${data.history.length} games · ${data.pool.length} role ratings. Replacing the dataset clears the current draft and undo history.</p>
  <div class="actions">${button('ratings','',icon('filter')+'Edit ratings','outline')}${button('demo','','Restore demo','muted-btn')}</div>
  <hr><h3>Import GRID history</h3><p>Use only authorized starter files. Picks replace the scouting history. The practice pool and series stay in place. CSV files remain in memory while this form is open.</p>
  <label class="field">Games CSV <input type="file" id="gamesCsv" accept=".csv"></label>
  <label class="field">Rosters CSV <input type="file" id="rostersCsv" accept=".csv"></label>
  <label class="field">Scout team <select id="gridTeam" disabled><option>Choose games first</option></select></label>
  <button type="button" class="primary" data-act="grid" id="gridLoad" disabled>Use GRID history</button>
  <hr><h3>Custom JSON</h3><p>Start with the template to supply your own games, initial series and role ratings. Reloading the page restores the original demo.</p>
  <div class="actions">${button('json','',icon('load')+'Import JSON','outline')}${button('template','',icon('export')+'Demo template','muted-btn')}</div>`);
}
function install(next,msg){
  const prepared=Coach.create(next);
  const s=initial(next);
  prepared.analyze(s);
  data=next; model=prepared; state=s; stack=[];
  dialog.close(); render(); notify(msg);
}
function ratings(){
  pop('Team comfort',`<p>Use whole points from 0 to 100. Zero removes this option for that team and role. Saving clears undo history but keeps legal picks.</p>
  <div class="actions">${button('save','','Save ratings','primary')}${button('close','','Cancel','outline')}</div>
  <div class="table-wrap ratings"><table><thead><tr><th>Role</th><th>Choice</th><th>${team('us')}</th><th>${team('them')}</th></tr></thead><tbody>
  ${data.pool.map((p,i)=>`<tr><td>${p.role}</td><td>${esc(p.name)}</td>${sides.map(s=>`<td><input type="number" min="0" max="100" step="1" id="rating${i}${s}" required value="${p[s]}" aria-label="${team(s)} ${p.role} ${esc(p.name)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`,true);
}
function saveScores(){
  const next=copy(data);
  next.pool.forEach((row,i)=>sides.forEach(s=>{
    const field=$('#rating'+i+s);
    if(!field.checkValidity()) { field.reportValidity(); throw Error('Check the highlighted comfort score.'); }
    row[s]=field.valueAsNumber;
  }));
  const m=Coach.create(next);
  m.analyze(state);
  data=next; model=m; stack=[]; state.marks=[];
  render(); dialog.close(); notify('Comfort scores updated');
}
function briefText(){
  const o=selected();
  const lines=['CUTLINE   /   FEARLESS DRAFT','',data.us+' vs '+data.them+'   ·   Game '+state.game,
    (data.synthetic?'Synthetic scrims':data.practiceSynthetic?'Imported history, simulated practice pool':'Imported dataset')+'   ·   Pre-match scenario',
    '', 'FEARLESS LOCKS   '+v.locks.length, v.locks.join(', ')||'None',
    '', 'GAME-ONLY BANS   '+state.bans.length+'/10',state.bans.join(', ')||'None',
    ...state.marks.map(m=>'At selection: '+m),
    '', 'SHARED PLAN   /   Projections assume no further bans'];
  for(const r of v.plan.joint.rounds) {
    lines.push('','G'+r.game+'      '+data.us+'   /   '+data.them);
    for(const role of roles) lines.push(role.padEnd(9)+String(r.us[role]||'—').padEnd(20)+(r.them[role]||'—'));
  }
  if(v.plan.joint.bottleneck)lines.push('','INCOMPLETE PLAN   '+v.plan.joint.bottleneck.deficit+' uncovered positions. Check pools and bans.');
  if(o&&!o.after.joint.bottleneck) lines.push('','ADDITIONAL BAN TO REVIEW   '+o.name,'Rival series cost '+o.themCost+' · Own cost '+o.usCost+' · Net edge '+signed(o.edge));
  lines.push('','Scores are weighted comfort points. Selections remain hypothetical.');
  return lines.join('\n');
}
function brief(){
  pop('Match brief',`<p>Current decisions and projected shared lineups. Text edits apply to the brief only. Audit CSV uses the five-game plan.</p><textarea id="briefText" spellcheck="false" aria-label="Editable match brief">${esc(briefText())}</textarea><div class="actions">${button('download','',icon('export')+'Save text file','primary')}${button('audit','',icon('export')+'Audit CSV','outline')}${button('select','','Select all','outline')}</div>`,true);
}
function download(name,body,type='text/plain'){
  const a=document.createElement('a'), url=URL.createObjectURL(new Blob([body],{type}));
  a.download=name; a.href=url; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function changeGame(g) {
  Object.assign(state,{game:g,picks:blank(),bans:[],marks:[],focus:'',search:'',role:'All'});
}
function setBan(name){
  const o=v.options.find(o=>o.name===name);
  if(!o) return;
  commit(()=>{
    state.bans.push(name);
    state.marks.push(name+' · '+signed(o.edge)+' projected edge ('+o.themCost+' rival cost, '+o.usCost+' own)');
    state.page='board';
  },name+' banned for Game '+state.game);
}
function action(act,val) {
  $('#toast').classList.remove('on');
  switch(act){
    case 'close':dialog.close();break;
    case 'page':state.page=val;render();break;
    case 'game':if(+val!==state.game)commit(()=>changeGame(+val),'G'+val+' scenario loaded · current picks and bans cleared');break;
    case 'undo':if(stack.length){state=stack.pop(); render();notify('Draft change undone');}break;
    case 'reset':commit(()=>{state=initial(data);},'Practice series restored');break;
    case 'locks':pop('Fearless locks',`<p>These picks are unavailable to both teams through Game 5.</p>${state.series.slice(0,state.game-1).map((r,i)=>`<h3>Game ${i+1}</h3>${sides.map(s=>`<p><strong>${team(s)}</strong> · ${roles.map(role=>esc(r[s][role])).join(' / ')}</p>`).join('')}`).join('')||'<p>No prior picks.</p>'}`);break;
    case 'sample':sample(+val);break;
    case 'compare':state.compare=val;comparison();break;
    case 'focus':{
      const offset=$('#queue').scrollTop;
      state.focus=val; render();$('#queue').scrollTop=offset;
      if(matchMedia('(max-width: 860px)').matches)$('#content').scrollIntoView();
      break;
    }
    case 'clear-filter':Object.assign(state,{role:'All',search:''});render();break;
    case 'addban':picker();break;
    case 'ban':setBan(val);break;
    case 'unban':commit(()=>{state.bans=state.bans.filter(n=>n!==val);state.marks=[];},val+' is available');break;
    case 'slot':picker(...val.split(' '));break;
    case 'pick':case 'remove':{
      const [s,r]=dialog.dataset.slot.split(' ');
      commit(()=>{if(act==='remove')delete state.picks[s][r];else state.picks[s][r]=val;});break;
    }
    case 'fill':commit(()=>{
      const now=v.plan.joint.rounds[0];
      for(const s of sides)for(const r of roles)if(now[s][r])state.picks[s][r]=now[s][r];
    });break;
    case 'clear':commit(()=>{state.picks=blank();});break;
    case 'advance':if(state.game<5&&countPicks()===10)commit(()=>{
      state.series=state.series.slice(0,state.game-1);state.series.push({...copy(state.picks),bans:[...state.bans]});
      changeGame(state.game+1);state.page='lab';
    },'Ten picks locked · bans released');break;
    case 'method':method();break;
    case 'data':dataView();break;
    case 'demo':install(copy(DEMO),'Synthetic practice dataset restored');break;
    case 'json':$('#file').click();break;
    case 'ratings':ratings();break;
    case 'save':saveScores();break;
    case 'template':download('cutline-demo.json',JSON.stringify(DEMO,null,2),'application/json');break;
    case 'grid':{
      const d=Coach.fromGrid(pendingCSV.gamesCsv,pendingCSV.rostersCsv,$('#gridTeam').value,data);
      install(d,d.importStats.accepted+' games loaded · '+d.importStats.skipped+' skipped');break;
    }
    case 'brief':brief();break;
    case 'download':download('cutline-g'+state.game+'.txt',$('#briefText').value);break;
    case 'audit':download('cutline-series.csv',Coach.toCSV(v,state.series,data),'text/csv;charset=utf-8');break;
    case 'select':$('#briefText').select();break;
  }
}
function showError(err){
  if(dialog.open){$('#error').textContent=err.message;$('#error').scrollIntoView({block:'nearest'});}
  else notify(err.message);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(b&&!b.disabled){try{action(b.dataset.act,b.dataset.val);}catch(err){showError(err);}}
});
document.addEventListener('input',({target:t})=>{
  if(t.id==='find'){state.search=t.value;$('#queue').innerHTML=queue();}
  if(t.id==='lookup')document.querySelectorAll('#picker button').forEach(b=>b.hidden=!b.dataset.val.toLowerCase().includes(t.value.trim().toLowerCase()));
});
dialog.addEventListener('close',()=>{pendingCSV={};dialog.innerHTML='';});
document.addEventListener('change',async ({target:t})=>{
  try {
    if(['sort','role','patch','side'].includes(t.id)){state[t.id]=t.value;render();}
    if(t.id==='other'){state.compare=t.value;comparison();}
    if(t.type==='file'){
      const file=t.files[0];
      if(!file)return;
      const csv=t.id!=='file';
      if(csv){delete pendingCSV[t.id];$('#gridLoad').disabled=true;}
      else t.value='';
      if(file.size>(csv?100000000:16000000))throw Error('File too large. Use CSVs under 100 MB and JSON under 16 MB.');
      const batch=pendingCSV;
      const raw=await file.text();
      if(!dialog.open||batch!==pendingCSV)return;
      if(!csv){install(JSON.parse(raw),'JSON dataset loaded');return;}
      if(!t.isConnected||t.files[0]!==file)return;
      if(t.id==='gamesCsv') {
        const teams=Coach.gridTeams(raw);
        if(!teams.length)throw Error('No valid League teams found.');
        $('#gridTeam').innerHTML=choose(teams.map(n=>[n,n]),teams[0]);$('#gridTeam').disabled=false;
      }
      pendingCSV[t.id]=raw;
      $('#gridLoad').disabled=!(pendingCSV.gamesCsv&&pendingCSV.rostersCsv);
      $('#error').textContent='';
    }
  } catch(err){showError(err);}
});
render();
})();
