/* The shape catalog: which group every building shape is filed under, and the words that find it.
   A new shape needs a line in FORMS (shapes.js) and its key in a group here. A shape may stand in several groups;
   one that is in none turns up under More. */
'use strict';

const CATALOG=[
  ['City Icons',[
    ['Landmarks','seacathedral network press twist ringhq union grandopera moviepalace vaude vaudegym commons bunker tong clock observe'],
    ['Monuments and Gardens','obelisk clock pavilion bandshell amphitheater green herostatue vinehouse mausoleum']]],
  ['Towers',[
    ['Grand Old Towers','step spire decoround sunburst coppertop banktower wedge press exchange'],
    ['Modern Towers','blackglass brutal braced pyramid corncob postmodern cross projects'],
    ['Glass and New Money','glass setglass twin twincorp needle twist network'],
    ['Under Construction','rising stalled']]],
  ['Fairs and Amusements',[
    ['Circus','bigtop sideshow circuswagons menagerie circushall'],
    ['Carnival','fairgate midway swings teacups helter fortune clownhouse carousel ferris bumpers snackrow funhouse'],
    ['Amusement Park Rides','ferris coaster loopcoaster carousel droptower flume swingship ghosttrain bumpers swings teacups helter'],
    ['Around the Park','fairgate fairycastle clownhouse midway snackrow minigolf'],
    ['Boardwalk','planks boardarcade snackrow pierhall ferris carousel minigolf fortune']]],
  ['Noir and Hero',[
    ['Hideouts and Lairs','tankhideout secretlab cliffhouse bosscompound smugglers deadtheater funhouse bunker tong wreck fightclub waxworks asylum toylair icelair vinehouse rocketpad lodge clocklair subpen stormengine outfall airshipdock goldvault'],
    ['Ruins','deadtheater oldsubway funhouse chemworks shell heap asylum wreck toylair vinehouse'],
    ['Heroes and Rooftops','herohangar searchlight gargoyle tankhideout ringhq commons policehq herostatue rocketpad airshipdock stormengine'],
    ['On the Case','gumshoe newsstand morgue waxworks fightclub radiodeco subcontrol pawn funeral crimescene chopshop lodge impound mausoleum records']]],
  ['Public',[
    ['Government','dome temple quad wings court postoffice subcontrol embassy records goldvault'],
    ['Law and Emergency','policehq precinct precinct2 court jail fort firehouse guard cityhosp morgue asylum crimescene impound'],
    ['Schools','elemcity midcity highcity elemsub midsub highsub'],
    ['Culture and Learning','library museum bunker grandopera concerthall opera musichall observe waxworks records'],
    ['Science and Media','labs ringhq observe press network recordtower mast radiodeco newsstand'],
    ['Cathedrals and Churches','cathedral seacathedral church quaychurch onionchurch storechapel whitechurch brickchurch fieldchurch modchurch bigchurch'],
    ['Temples and Community','synagogue mosque tong commons hall lodge']]],
  ['Homes and Business',[
    ['Rowhouses and Tenements','brownrow paintedrow mews dumbbell courttenement cornerflat condemned'],
    ['Apartments','courtflats grandflats moderne penthouse balconies gardenflats projects block ell cross'],
    ['Homes and Hotels','manor hotel roofhotel motel flophouse cabins sro trailers shanty'],
    ['Food and Drink','pub cafe trattoria club diner burger'],
    ['Shops and Markets','depart store strip grocer market fishmarket pawn newsstand'],
    ['Small Shops','drugstore butcher barber toystore jeweler bookshop musicshop florist donutshop hatter cobbler optician pawn laundry cafe'],
    ['Banks and Services','bank exchange banktower postoffice funeral laundry lockers goldvault'],
    ['Theaters and Music','grandopera opera concerthall musichall vaude moviepalace cinema magictheater burlesque amphitheater bandshell showboat jazzclub recordtower deadtheater'],
    ['Nightlife and Fun','club jazzclub comedyclub burlesque magictheater poolhall casino showboat roofhotel bowl drivein boardarcade minigolf circushall arena waxworks fightclub'],
    ['Cars and Roadside','pump autoshop dealer garage motel diner burger totem trucks chopshop busterminal impound truckstop cabins carbreakers']]],
  ['Sports',[
    ['Stadiums and Gyms','football stadium ballpark arena gym vaudegym fightclub'],
    ['Playing Grounds','field track courts']]],
  ['Industry',[
    ['Factories and Mills','factory mill boiler furnace stack shell heap foundry sawmill printworks garment cementworks chemplant'],
    ['Food Factories','brewery distillery bottling breadworks cannery slaughter icehouse grainelev'],
    ['Storage and Freight','depot silos tank water stacks lockers trucks hall'],
    ['Electric Power','power powerhouse cooling switchyard pylon powerline coal conveyor stack'],
    ['Nuclear Power','reactors reactor casks intake guard cooling'],
    ['Water Treatment','clarifier basin digester intake water pumphouse outfall'],
    ['Fuel and Gas','gasholder opentank tank sphere bullets loadrack pipes refinery derrick']]],
  ['Travel',[
    ['Docks and Shore','crane stacks slip light subpen'],
    ['Ships and Boats','boxship freighter ferryboat railbarge showboat tug trawler patrol'],
    ['Railroad','union engine wagons roundhouse engshed sigbox gantry flood subcontrol busterminal'],
    ['Airport','terminal concourse atc hangar jet runway taxi apron pad garage airshipdock']]],
  ['Basics',[
    ['Simple Buildings',' block ell cross hall wall']]],
];
/* other words people look a shape up by */
const SHAPE_WORDS={ brownrow:'brownstone rowhouse townhouse terrace stoop', paintedrow:'victorian painted ladies rowhouse townhouse wooden', mews:'stables lane cottages townhouse', dumbbell:'slum walk-up fire escape old law', courttenement:'slum courtyard walk-up galleries', cornerflat:'walk-up apartments turret shop corner store', condemned:'abandoned burned boarded slum ruin derelict', courtflats:'apartment block courtyard fountain', grandflats:'apartment block mansard luxury rich dakota', moderne:'apartment block deco streamline art', penthouse:'apartment tower rooftop villa pool luxury rich', balconies:'apartment block sixties modern slab', gardenflats:'apartment low suburban brick', sro:'flophouse rooms cheap skid row boarding', trailers:'trailer mobile homes caravan', shanty:'hooverville camp shacks homeless tents', church:'chapel parish catholic', cathedral:'church catholic bishop', seacathedral:'church catholic basilica star sea mary', quaychurch:'chapel parish catholic seamen sailors harbor', whitechurch:'protestant chapel suburban village baptist methodist', brickchurch:'protestant suburban colonial presbyterian baptist methodist', fieldchurch:'protestant suburban episcopal lutheran gothic', modchurch:'protestant suburban lutheran sixties', bigchurch:'protestant suburban megachurch baptist', onionchurch:'orthodox russian greek ukrainian', synagogue:'jewish temple shul', mosque:'muslim islamic', storechapel:'church protestant baptist pentecostal shop', '':'plain block box ordinary simple', pump:'petrol fuel service station', cafe:'coffee donut bakery', pub:'bar tavern saloon irish', trattoria:'pizza restaurant food', club:'disco dance bar', diner:'restaurant food', burger:'fast food restaurant', laundry:'laundromat wash', pawn:'loan shop', funeral:'mortuary undertaker', bank:'money vault', postoffice:'mail', library:'books', museum:'gallery art dinosaur', grocer:'groceries supermarket', market:'farmers produce', fishmarket:'seafood dock',
  deadtheater:'abandoned cinema movies derelict villain gang', oldsubway:'abandoned station metro tunnel underground', tankhideout:'secret base lair rooftop apartment', secretlab:'hidden science mad scientist villain base', cliffhouse:'mansion manor cave gothic house', bosscompound:'mob mafia villa mansion gang', herohangar:'superhero jet headquarters base airplane', funhouse:'clown carnival amusement derelict villain', searchlight:'signal police light hero beacon', smugglers:'boat dock warehouse contraband harbor', chemworks:'factory toxic acid vats abandoned plant', gargoyle:'gothic skyscraper office statue',
  depart:'mall shopping', strip:'mall shops', store:'warehouse shop', cinema:'movies film', vaude:'playhouse stage', opera:'playhouse stage music ballet', vaudegym:'boxing fitness gym', gym:'boxing fitness weights', commons:'youth center rec', policehq:'cops headquarters', precinct:'cops station', precinct2:'cops station', court:'judge law', jail:'prison lockup', fort:'prison asylum', wings:'clinic asylum hospital', firehouse:'fire station', dome:'city hall capitol', temple:'city hall capitol bank', quad:'college university', labs:'science university research', ringhq:'tech headquarters office', bunker:'gallery art theater', tong:'chinatown temple', observe:'telescope planetarium',
  grandopera:'music ballet theater dome stage', musichall:'concert theater art deco stage', moviepalace:'cinema film theater moorish', jazzclub:'music bar nightclub saxophone blues', casino:'gambling cards roulette poker mob', roofhotel:'inn pool terrace nightlife', concerthall:'symphony philharmonic opera modern sails music', bandshell:'bandstand music stage park concert', amphitheater:'greek roman amphitheatre stage concert outdoor', recordtower:'music studio label recording round office', magictheater:'magician hat rabbit cards stage', burlesque:'cabaret dance feather fan club', poolhall:'billiards snooker bar', comedyclub:'stand up microphone comedian bar', showboat:'paddle steamer riverboat theater casino gambling',
  asylum:'madhouse sanatorium mental hospital abandoned gothic villain', fightclub:'boxing ring warehouse underground brawl gang', wreck:'shipwreck boat sunk villain lair base harbor', waxworks:'candle horror figures museum villain', cityhosp:'emergency room clinic ambulance doctor helipad medical', morgue:'coroner medical examiner dead bodies mortuary', radiodeco:'radio station broadcast studio art deco microphone', gumshoe:'private eye investigator noir office', newsstand:'newspaper magazines kiosk paper', subcontrol:'metro train dispatch transit operations center',
  chopshop:'stolen cars garage gang mechanic', crimescene:'murder police chalk outline tape detective', toylair:'toys clown jack in the box villain derelict', icelair:'ice frost freezer villain warehouse', vinehouse:'greenhouse plants vines villain garden', rocketpad:'missile launch villain base space', herostatue:'monument superhero memorial bronze', lodge:'cult masonic temple pyramid eye club', busterminal:'coach station depot', embassy:'consulate diplomat spy mansion flags',
  goldvault:'bullion bank vault heist fort treasury', mausoleum:'crypt tomb cemetery graveyard graves', clocklair:'gears villain steampunk time', airshipdock:'zeppelin blimp dirigible mast', subpen:'submarine base villain bunker navy dock', stormengine:'weather lightning coil villain science', outfall:'sewer pipe tunnel secret lair', records:'archive files city clerk library', pumphouse:'waterworks victorian water engine', impound:'tow yard police cars lot',
  brewery:'beer tower kettles barrels hops factory', slaughter:'meat packing stockyard cattle pigs butcher factory', printworks:'press newspaper paper print factory', bottling:'soda pop drinks bottle factory deco', foundry:'iron steel casting furnace metal factory', sawmill:'lumber timber logs wood pond', cannery:'fish tins cans harbor packing factory', breadworks:'bakery flour silo loaf bread factory',
  refinery:'petroleum gasoline flare columns plant', grainelev:'silo wheat corn farm', icehouse:'cold storage frozen blocks', distillery:'whiskey still liquor copper casks', cementworks:'concrete kiln quarry plant factory', carbreakers:'junkyard scrapyard auto wrecker salvage cars', flophouse:'cheap hotel rooming house sro', cabins:'motel motor court lodge', chemplant:'chemicals toxic vats factory acid', garment:'sweatshop clothes sewing factory coats', derrick:'oil well pump rig', truckstop:'diner gas station highway trucks',
  drugstore:'pharmacy chemist medicine apothecary shop', butcher:'meat deli pig shop', barber:'hair salon pole shop', toystore:'toys games children shop', jeweler:'jewelry diamond gold watch shop', bookshop:'books bookstore reading', musicshop:'guitar records instruments music store', florist:'flowers plants shop', donutshop:'doughnut bakery coffee', hatter:'hats clothes tailor shop', cobbler:'shoes boots repair shop', optician:'glasses eye doctor spectacles shop',
  bigtop:'circus tent', sideshow:'circus freak show carnival tent', circuswagons:'circus caravan trailer animals lion', menagerie:'circus animals zoo elephant', circushall:'hippodrome arena theater', fairgate:'amusement park carnival entrance ticket', midway:'carnival fair booths stalls games', helter:'helter skelter carnival fair ride', swings:'carnival fair ride chairs flying', teacups:'carnival fair ride spinning', fortune:'carnival fair psychic crystal ball mystic', clownhouse:'carnival fair amusement joker', ferris:'big wheel carnival fair ride boardwalk pier', coaster:'rollercoaster amusement park ride', loopcoaster:'rollercoaster amusement park ride steel', carousel:'merry go round horses carnival fair ride', droptower:'amusement park ride free fall', flume:'water ride amusement park', ghosttrain:'haunted house dark ride carnival fair', bumpers:'dodgems carnival fair ride', swingship:'viking boat carnival fair ride', fairycastle:'amusement theme park princess', planks:'promenade deck pier wooden walk', boardarcade:'games video penny machines', snackrow:'food hot dog ice cream cotton candy concession carnival', pierhall:'dance hall pavilion seaside dome', minigolf:'crazy golf putting windmill', decoround:'art deco streamline skyscraper', sunburst:'art deco skyscraper chrome eagle', coppertop:'copper green roof skyscraper gothic', banktower:'bank skyscraper gold pyramid', postmodern:'skyscraper eighties granite', blackglass:'skyscraper black modern office', brutal:'brutalist concrete office government', corncob:'round apartments parking', setglass:'glass modern skyscraper roof garden', braced:'skyscraper office black antenna', pyramid:'skyscraper pointed office', twincorp:'corporate headquarters helipad skyscraper', needle:'condo thin skyscraper apartments rich', rising:'construction crane unfinished', stalled:'construction ruin unfinished derelict', projects:'public housing apartments', exchange:'stock exchange wall street finance trading bank', step:'art deco office skyscraper', spire:'art deco office', glass:'office modern', twin:'office', wedge:'triangle', press:'daily paper globe', network:'tv television station', mast:'antenna', manor:'estate mansion house', hotel:'inn', hall:'house barn', block:'apartment office flats', ell:'apartment office flats', cross:'apartment projects housing', arena:'basketball hockey', stadium:'soccer', football:'gridiron', ballpark:'baseball', courts:'tennis basketball', field:'soccer football', depot:'freight truck', stack:'chimney', shell:'ruin abandoned burned', heap:'junk scrapyard', light:'lighthouse beacon', slip:'shipyard', patrol:'cops harbor', union:'train station', atc:'airport', jet:'airplane plane', garage:'car park', totem:'sign billboard', guard:'watchtower prison' };

const shapeName=k=>k?FORMS[k].label:'Plain Block';
/* every group in order: [{name, section, keys}] */
function shapeGroups(){ const out=[], seen=new Set(); for(const [section,L] of CATALOG) for(const [name,list] of L){ const keys=(list[0]===' '?['']:[]).concat(list.split(' ').filter(k=>FORMS[k])); keys.forEach(k=>seen.add(k)); out.push({name,section,keys}); } const more=Object.keys(FORMS).filter(k=>!seen.has(k)); if(more.length) out.push({name:'More',section:'Basics',keys:more}); return out; }
/* the shapes that answer to some words; each word has to turn up */
function findShapes(words,groups=shapeGroups()){ const W=words.toLowerCase().split(/\s+/).filter(Boolean); if(!W.length) return []; const text=new Map(); for(const g of groups) for(const k of g.keys) text.set(k,(text.get(k)||[shapeName(k),SHAPE_WORDS[k]||''].join(' '))+' '+g.name);
  const at=(k,t)=>{ const n=shapeName(k).toLowerCase(); return W.every(w=>n.split(/\W+/).includes(w))?-1:n.startsWith(W[0])?0:W.every(w=>n.includes(w))?1:2; }; return [...text].filter(([k,t])=>{ const l=' '+t.toLowerCase(); return W.every(w=>l.includes(' '+w)); }).map(([k,t])=>[at(k,t),k]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]); }
