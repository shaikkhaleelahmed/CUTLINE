/* Original practice data. Every match, player-pool rating and team is simulated. */
(function (root) {
  'use strict';
  // Each row is a role-specific coach score from 0 (out of pool) to 100.
  // The first ten entries in each group also specify a mock best-of-five.
  const groups = {
    Top: [
      ['Renekton',97,87],["K'Sante",90,96],['Gnar',94,88],['Rumble',89,94],
      ['Camille',88,57],['Jax',80,91],['Sion',84,77],['Ornn',83,84],
      ['Aatrox',86,74],['Gwen',78,81],['Gragas',81,76],['Jayce',79,65],
      ['Poppy',64,51],['Ambessa',61,75],['Kennen',74,59],['Malphite',61,64]
    ],
    Jungle: [
      ['Vi',97,95],['Maokai',95,97],['Wukong',94,91],['Xin Zhao',83,93],
      ['Sejuani',96,70],['Poppy',65,99],['Nocturne',90,60],['Jarvan IV',83,72],
      ['Viego',86,66],['Trundle',73,68],['Lee Sin',84,58],['Skarner',75,69],
      ['Zyra',58,63],['Ivern',65,61],['Gragas',72,55]
    ],
    Mid: [
      ['Orianna',97,91],['Azir',91,98],['Ahri',95,94],['Sylas',82,95],
      ['Taliyah',94,87],['Yone',71,93],['Zoe',84,74],['Akali',79,83],
      ['Viktor',87,80],['Ryze',82,79],['Syndra',83,81],['LeBlanc',78,80],
      ['Jayce',69,65],['Galio',77,68],['Aurora',72,74],['Cassiopeia',67,66]
    ],
    Bot: [
      ["Kai'Sa",96,92],['Varus',89,96],['Ezreal',97,92],['Ashe',87,93],
      ['Jinx',95,79],['Xayah',84,91],['Caitlyn',89,78],['Aphelios',85,87],
      ['Jhin',86,86],['Zeri',85,85],['Kalista',79,80],['Sivir',77,67],
      ['Miss Fortune',76,72],['Lucian',82,73],['Senna',60,70]
    ],
    Support: [
      ['Rakan',98,92],['Nautilus',90,96],['Leona',96,88],['Alistar',84,95],
      ['Thresh',95,77],['Rell',82,93],['Braum',87,86],['Lulu',76,80],
      ['Renata Glasc',88,82],['Tahm Kench',76,84],['Nami',80,81],['Karma',76,78],
      ['Poppy',81,86],['Maokai',73,68],['Senna',69,67],['Bard',79,67]
    ]
  };
  const roles = Object.keys(groups);
  const pool = roles.flatMap(role => groups[role].map(([name,us,them]) => ({name,role,us,them})));
  const round = i => Object.fromEntries(roles.map(role => [role, groups[role][i][0]]));
  const series = Array.from({length:5}, (_,g) => ({us:round(2*g),them:round(2*g+1)}));
  const names = [...new Set(pool.map(t => t.name))];
  let seed = 10771;
  const rand = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
  const one = list => list[Math.floor(rand()*list.length)];
  const history = [];
  const opponents = ['Marlin','Atlas','Bloom','Cascade','Lyric','Nova'];
  const lengths = [4,3,5,3,4,5,4,3,4,5,3,5,4,4,5,3];
  for (let s=0; s<lengths.length; s++) {
    const past = [];
    const match = 'SIM-'+String(s+1).padStart(2,'0');
    const opponent = opponents[s%opponents.length];
    for (let g=1; g<=lengths[s]; g++) {
      const occupied = new Set(past);
      const take = name => { occupied.add(name); return name; };
      const lineup = side => roles.map(role => {
        const choices = groups[role].map(x => x[0]).filter(x => !occupied.has(x));
        const preferred = series[g-1][side][role];
        const bias = role==='Jungle' && side==='them' ? 0.78 : side==='them' ? 0.49 : 0.27;
        if (choices.includes(preferred) && rand()<bias) return take(preferred);
        const eligible = choices.filter(x => x!=='Poppy' || g>=3);
        return take(one(eligible.length ? eligible : choices));
      });
      const picks = lineup('them'), versus = lineup('us');
      const bans = [], againstBans = [];
      for (const list of [bans,againstBans]) {
        while (list.length<5) {
          const eligible = names.filter(x => !occupied.has(x));
          const priority = list===bans ? 'Sejuani':'Yone';
          list.push(take(eligible.includes(priority) && rand()<.15 ? priority : one(eligible)));
        }
      }
      history.push({
        id:match+'-G'+g, series:match, game:g, opponent,
        date:new Date(Date.UTC(2026,8,1+s*5)).toISOString().slice(0,10),
        patch:['26.17','26.18','26.19','26.20'][Math.floor(s/4)],
        side:(s+g)%2?'Blue':'Red',
        picks,versus,bans,againstBans,locked:[...past]
      });
      past.push(...picks,...versus);
    }
  }
  const DEMO = {us:'Northstar',them:'Ember',synthetic:true,
    source:'Synthetic scrims · 16 series',pool,series,history};
  if (typeof module!=='undefined' && module.exports) module.exports = DEMO;
  else root.DEMO = DEMO;
})(globalThis);
