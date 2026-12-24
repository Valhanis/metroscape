/* Street names: which pieces make up one road, and ideas for what to call it. */
'use strict';

const NAME_STYLES = {
  num:   {label:'Numbered'},
  trees: {label:'Trees and flowers', w:'Elm Ash Linden Hawthorn Sycamore Juniper Larch Alder Willow Chestnut Laurel Poplar Birch Cedar Hazel Magnolia Maple Rowan Aspen Walnut Cypress Holly Ivy Myrtle Briar Bramble Foxglove Sorrel Heather Thistle Primrose Wisteria Tamarack Hemlock Mulberry Beech Locust Catalpa Dogwood Spruce Hickory Persimmon Quince Bayberry Clover Fern Lilac Violet Marigold Nettle Oleander Yarrow'},
  people:{label:'Old families', w:'Ashdown Barrow Calloway Drummond Everhart Fairbanks Garrick Hollis Ingram Kessler Lockhart Mercer Norwood Pemberton Quill Rutledge Sterling Thorne Underhill Vance Whitlock Yardley Abbott Blackwood Carver Delancey Ellery Fenwick Graves Harrow Irving Keating Langdon Marlowe Nash Osgood Prescott Ransom Sinclair Tolliver Wainwright Aldrich Bishop Corwin Dunmore Farrow Goddard Hale Kincaid Ludlow Mather Orwell Pryce Radcliffe Sayer Tully Voss Winslow Bellamy Crane Dekker Finch Holloway Larkin Moran Penrose Rourke Slade Teague Weller'},
  saints:{label:'Saints', w:'St. Agnes;St. Ambrose;St. Anne;St. Anthony;St. Barbara;St. Benedict;St. Bride;St. Casimir;St. Cecilia;St. Clement;St. Columba;St. Cyril;St. Dismas;St. Dominic;St. Dymphna;St. Elmo;St. Florian;St. Francis;St. Genevieve;St. Gerard;St. Helena;St. Ignatius;St. Jerome;St. Joachim;St. Jude;St. Kilian;St. Lawrence;St. Leo;St. Lucy;St. Malachy;St. Martin;St. Monica;St. Nicholas;St. Olaf;St. Philomena;St. Raphael;St. Rita;St. Roch;St. Sebastian;St. Stanislaus;St. Teresa;St. Ursula;St. Valentine;St. Vincent;St. Xavier;St. Zita'},
  docks: {label:'Docks and the sea', w:'Anchor Ballast Beacon Bollard Bowsprit Breakwater Capstan Chandlery Cooper Cutter Drydock Ferry Fathom Foghorn Gaff Galley Halyard Harbor Hawser Helm Herring Jetty Keel Ketch Lantern Lighter Lookout Mainmast Mariner Mooring Netmaker Oakum Oyster Packet Pilot Quay Ropewalk Rudder Sailmaker Schooner Sextant Signal Spar Stevedore Tar Tidewater Topsail Trawler Wharf Windlass'},
  works: {label:'Mills and industry', w:'Anvil Bellows Boiler Brick Brass Canning Casting Cinder Coal Coke Copper Crucible Dynamo Engine Forge Foundry Freight Furnace Gantry Gasworks Girder Glassworks Hammer Ingot Iron Kiln Lathe Loom Machine Millrace Nickel Pewter Piston Plate Quarry Rail Rivet Roundhouse Sawmill Slag Smelter Soot Steam Tannery Tin Turbine Warehouse Weaver Whistle Wire Zinc'},
  money: {label:'Banks and civic pride', w:'Assembly Capital Charter Chancery Citadel Commerce Commonwealth Concord Congress Constitution Exchange Federal Fidelity Founders Franklin Guaranty Independence Justice Ledger Legation Liberty Magistrate Mercantile Merchant Mint Monument Municipal Mutual Progress Prosper Providence Prudence Republic Senate Sovereign Stock Surety Temperance Treasury Tribune Union Unity Victory Wall Warrant'},
  stage: {label:'Theaters and night life', w:'Alhambra Arcade Astor Bijou Cabaret Carousel Casino Comedy Crescent Curtain Diamond Dominion Electric Encore Empress Footlight Gaiety Gala Gramophone Harlequin Hippodrome Jubilee Lantern Lyric Majestic Marquee Matinee Minstrel Mirage Moonlight Nocturne Opera Orpheum Palace Paramount Parlor Playhouse Regal Rialto Roxy Savoy Serenade Spotlight Starling Trocadero Tuxedo Vaudeville Velvet Waltz Winter'},
  creators:{label:'Comics and TV creators', w:"Finger;Kane;Robinson;Sprang;Moldoff;Mooney;Schwartz;Schiff;Infantino;Giordano;Aparo;Adams;O'Neil;Englehart;Rogers;Austin;Novick;Robbins;Barr;Davis;Starlin;Wein;Wolfman;Pérez;Miller;Janson;Mazzucchelli;Varley;Bolland;Grant;Wagner;Breyfogle;Mandrake;Moench;Jones;Newton;Colan;Conway;Kanigher;Fox;Broome;Swan;Anderson;Haney;Brown;Dixon;Nolan;McDaniel;Story;Leonardi;Loeb;Sale;Lee;Williams;Sinclair;Snyder;Tynion;Kubert;Morrison;Quitely;Daniel;Tomasi;Gleason;Winick;Mahnke;Grayson;Puckett;Scott;Stewart;Cooke;Wrightson;McKean;Morgan;Bingham;Simonson;Golden;Conner;Palmiotti;Jock;King;Janin;Seeley;Higgins;Barrows;Bermejo;Jimenez;Mann;Timm;Burnett;Kirkland;Paur;Riba;Geda;Sebast;Lukic;Butterworth;Pasko;Reaves;Perry;Ruegger;Derek;Rogel;Goodman;Fogel;Berkowitz;Bader;Wise;Bright;Brian;Dennis;Stephens;Skir;Isenberg;Maggin;Gerber;Duane;Lansdale;Bornstein;Walker;Conroy;Hamill;Zimbalist;Hastings;Costanzo;Sorkin;Barbeau;Moll;Delany;Strong;Newmar;Vigoda;Bochner;Keach;McDowall;Lester;Everett;Ditko;Wood;Kirby;Romita;Orlando;Powell;Tuska;Goodwin;Buscema;Nocenti;Weeks;Quesada;Smith;Mack;Bendis;Maleev;Hollingsworth;Lark;Gaudiano;Waid;Samnee;Rivera;Martin;Rodriguez;Zdarsky;Checchetto;Aja;Fraction;Sienkiewicz;Gaydos;Severin;Cassaday;Garney;Cox;Woll;Henson;D'Onofrio;Dawson;Bernthal;Yung;Zurer;Gunton;Bethel;Rider;Curtis;Goddard;DeKnight;Petrie;Oleson;Jobst;Abraham;Surjik;Paesano;Ritter;Taylor;Moss;Tennant;Rosenberg;Colter;Missick;Woodard;Rossi;Coker;Shakir;Callery"},
  states:{label:'States', w:'Alabama;Alaska;Arizona;Arkansas;California;Carolina;Colorado;Connecticut;Dakota;Delaware;Florida;Georgia;Idaho;Illinois;Indiana;Iowa;Kansas;Kentucky;Louisiana;Maine;Maryland;Massachusetts;Michigan;Minnesota;Mississippi;Missouri;Montana;Nebraska;Nevada;New Hampshire;Ohio;Oklahoma;Oregon;Pennsylvania;Rhode Island;Tennessee;Texas;Utah;Vermont;Virginia;Washington;Wisconsin;Wyoming'},
  country:{label:'Suburban lanes', w:'Meadow;Orchard;Brook;Ridge;Glen;Fox Hollow;Quail Run;Millpond;Stonebridge;Hillcrest;Sunnyside;Highland;Fairview;Lakeview;Pine Hill;Cranberry;Bayberry;Deer Path;Pheasant;Partridge;Split Rail;Old Farm;Harvest;Barley;Windmill;Colonial;Heritage;Garden;Valley;Woodland;Forest;Spring;Summit;Cherry;Peach Tree;Applegate;Hunter;Surrey;Cambridge;Oxford;Windsor;Canterbury;Sussex;Dover;Salem;Bridgeton;Cumberland;Burlington;Camden;Gloucester'},
  own:   {label:'My own list'},
};
for (const s of Object.values(NAME_STYLES)) if (s.w) s.w = s.w.split(s.w.includes(';') ? ';' : ' ');

const ROAD_WORDS = /\s+(street|st|avenue|ave|boulevard|blvd|road|rd|lane|ln|place|pl|row|drive|dr|way|alley|court|ct|terrace|parkway|expressway|highway|walk|square|causeway|quay|wharf)\.?$/i;
const ORD = 'First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth Thirteenth Fourteenth Fifteenth Sixteenth Seventeenth Eighteenth Nineteenth Twentieth'.split(' ');
const ordinal = n => ORD[n-1] || n + (n%100>10 && n%100<14 ? 'th' : ['th','st','nd','rd'][n%10] || 'th');
const baseName = n => n.trim().replace(ROAD_WORDS,'').toLowerCase();

/* Does a road run more north and south than east and west? */
const upright = p => { const a=p[0], b=p[p.length-1]; return Math.abs(b[1]-a[1]) > Math.abs(b[0]-a[0]); };
function roadWord(k, up, style, base){
  if (k==='highway') return 'Expressway';
  if (style==='num') return up ? 'Avenue' : 'Street';
  if (k==='avenue') return hashStr(base)%6 ? 'Avenue' : 'Boulevard';
  if (k==='alley') return 'Alley';
  if (style==='country') return ['Lane','Drive','Road','Court','Way'][hashStr(base)%5];
  return ['Street','Street','Street','Street','Street','Lane','Place'][hashStr(base)%7];
}
/* Hands out names nobody has used yet, in one style. next() gives null when the style runs dry. */
class Namer {
  constructor(items, style, seed='', own=''){
    this.style = style; this.i = 0; this.full = new Set(); this.base = new Set();
    for (const it of items.values()) if (it.n && isRoad(it.k)) this.take(it.n);
    if (style==='own') this.w = own.split('\n').map(q=>q.trim()).filter(Boolean);
    else if (style!=='num'){ const r = rng(hashStr(seed+style)); this.w = NAME_STYLES[style].w.map(q=>[r(),q]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]); }
  }
  take(n){ this.full.add(n.trim().toLowerCase()); this.base.add(baseName(n)); }
  next(k, up){
    if (this.style==='num'){ for (let i=1;i<1000;i++){ const n = ordinal(i)+' '+roadWord(k,up,'num'); if (!this.full.has(n.toLowerCase())){ this.take(n); return n; } } return null; }
    while (this.i < this.w.length){ const q = this.w[this.i++]; if (this.base.has(baseName(q))) continue;
      const n = ROAD_WORDS.test(q) ? q : q+' '+roadWord(k,up,this.style,q); this.take(n); return n; }
    return null;
  }
}

/* A long road is often several pieces, end to end, one for each ward it passes
   through. This works out which piece carries on from which. */
class Runs {
  constructor(items){
    this.items = items; this.next = new Map(); const ends = [], cell = new Map(), S = 60;
    for (const it of items.values()){ if (!isRoad(it.k) || it.rp || isCrossing(it)) continue; const p = path(it), n = p.length; if (n<2) continue;
      const far = (i,d) => { let j=i, l=0; while (p[j+d] && l<25){ l += dist(p[j],p[j+d]); j += d; } return p[j]; };
      for (const [a,b,e] of [[p[0],far(0,1),0],[p[n-1],far(n-1,-1),1]]){ const q = {it, a, e, ang:Math.atan2(a[1]-b[1],a[0]-b[0])}; ends.push(q); const c = Math.floor(a[0]/S)+','+Math.floor(a[1]/S); cell.has(c) ? cell.get(c).push(q) : cell.set(c,[q]); } }
    const best = q => { let r=null, bd=1; const i=Math.floor(q.a[0]/S), j=Math.floor(q.a[1]/S);
      for (let u=-1;u<2;u++) for (let v=-1;v<2;v++) for (const o of cell.get((i+u)+','+(j+v))||[]){ if (o.it===q.it || !Runs.kin(q.it,o.it)) continue;
        const d = dist(q.a,o.a), dx=o.a[0]-q.a[0], dy=o.a[1]-q.a[1], c=Math.cos(q.ang), s=Math.sin(q.ang); if (d>16 && (d>60 || dx*c+dy*s<0 || Math.abs(dy*c-dx*s)>12)) continue; /* a gap is fine when it lies dead ahead, as across a wide junction */ let t = Math.abs(q.ang-o.ang)%(2*Math.PI); t = Math.abs(Math.PI-t); if (t>.5) continue; const w = t/.5*.6+d/16*.4; if (w<bd){ bd=w; r=o; } } return r; };
    for (const q of ends) q.to = best(q);
    for (const q of ends) if (q.to && q.to.to===q){ const l = this.next.get(q.it.id) || []; l.push(q.to.it.id); this.next.set(q.it.id,l); }
  }
  static kin(a,b){ const h = k => k==='highway', made = i => typeof i.by==='string' && i.by[0]==='~'; return h(a.k)===h(b.k) && (a.k===b.k || made(a) || made(b)); }
  /* every piece of the road this one belongs to; stops where the name changes */
  of(id){ const n0 = this.items.get(id).n || '', seen = new Set([id]), todo = [id];
    while (todo.length) for (const j of this.next.get(todo.pop())||[]) if (!seen.has(j)){ const n = this.items.get(j).n || ''; if (n!==n0 && n) continue; seen.add(j); todo.push(j); }
    return [...seen]; }
}
