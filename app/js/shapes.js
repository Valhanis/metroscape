/* Landmark shapes. A shaped building keeps a four-cornered footprint; the edge
   from its first corner to its second is the front. Everything else here is
   worked out from that footprint, its height and its two colours. */
'use strict';

/* key: name, usual width, depth and height in metres, walls, roof or trim */
const FORMS = {
  step:   {label:'Stepped tower', size:[50,46,150], c:'#7d7462', c2:'#a08a55', free:1},
  spire:  {label:'Skyscraper with a spire', size:[56,52,270], c:'#6f7478', c2:'#a08a55'},
  glass:  {label:'Glass tower', size:[48,42,200], c:'#5d6b75', c2:'#7f929c'},
  twin:   {label:'Twin towers', size:[90,42,190], c:'#5f6468', c2:'#8b8674'},
  twist:  {label:'Twisting glass tower', size:[50,50,250], c:'#5f7480', c2:'#39464d'},
  network:{label:'Broadcast tower', size:[46,42,170], c:'#6f7478', c2:'#8b8674'},
  press:  {label:'Newspaper building', size:[50,46,110], c:'#8d7d58', c2:'#b9a878'},
  wedge:  {label:'Flatiron', size:[34,62,85], c:'#7a6a58', c2:'#a39a80'},
  clock:  {label:'Clock tower', size:[22,22,75], c:'#7a6250', c2:'#4b6a60'},
  mast:   {label:'Radio station', size:[40,34,62], c:'#b5ab92', c2:'#3f6f72'},
  dome:   {label:'City hall with a dome', size:[92,60,60], c:'#9a8f76', c2:'#4b7a6c'},
  decohall:{label:'City hall with a star tower', size:[96,64,186], c:'#9c927a', c2:'#4b6a60'},
  temple: {label:'Columned hall', size:[62,46,26], c:'#a39a80', c2:'#6d6a5c'},
  quad:   {label:'Around a courtyard', size:[80,64,37], c:'#7a4f3e', c2:'#4d5a60'},
  wardhouse:{label:'Working asylum', size:[200,120,44], c:'#8a7b5e', c2:'#3d484c'},
  wings:  {label:'Hospital or ministry', size:[110,70,48], c:'#8b8674', c2:'#4b6a60'},
  fort:   {label:'Prison in an old fort', size:[430,405,25], c:'#8a5644', c2:'#5d6668'},
  policehq:{label:'Police headquarters', size:[60,50,66], c:'#7d7462', c2:'#4d5a5e'},
  precinct:{label:'Brick station house', size:[34,26,20], c:'#74463a', c2:'#3b4a52'},
  precinct2:{label:'Postwar precinct', size:[34,26,15], c:'#7c7a70', c2:'#34567a'},
  jail:   {label:'Jail', size:[72,58,24], c:'#6e5a4c', c2:'#48535a'},
  court:  {label:'Courthouse', size:[78,56,34], c:'#a39a80', c2:'#6d7a72'},
  observe:{label:'Observatory', size:[44,30,26], c:'#8b8674', c2:'#6f8f86'},
  commons:{label:'Community center', size:[56,46,18], c:'#7a4a3c', c2:'#4d5a60'},
  bunker: {label:'Concrete arts center', size:[96,64,30], c:'#8b877a', c2:'#726e64'},
  tong:   {label:'Benevolent association hall', size:[22,20,17], c:'#7a4a3a', c2:'#386a56'},
  labs:   {label:'Research labs', size:[120,76,26], c:'#a3a59c', c2:'#6d7877'},
  ringhq: {label:'Glass ring campus', size:[130,96,20], c:'#4f6e7c', c2:'#a9b0ac'},
  library:{label:'Library', size:[46,40,18], c:'#a0957c', c2:'#4b6a60'},
  museum: {label:'Museum', size:[104,72,24], c:'#a39a80', c2:'#5f7f73'},
  postoffice:{label:'Post office', size:[40,38,13], c:'#7a4a3c', c2:'#3f4a4e'},
  bank:   {label:'Bank', size:[22,28,20], c:'#9c927a', c2:'#5f5b50'},
  market: {label:'Market hall', size:[64,28,12], c:'#75503f', c2:'#4b5a52'},
  fishmarket:{label:'Fish market', size:[64,28,12], c:'#6f6a60', c2:'#40525a'},
  obelisk:{label:'Monument', size:[24,24,45], c:'#a39a80', c2:'#6d6a5c'},
  elemcity:{label:'City elementary school', size:[54,44,15], c:'#7a4438', c2:'#4d5a60'},
  midcity:{label:'City middle school', size:[64,52,17], c:'#75503f', c2:'#4b6a60'},
  highcity:{label:'City high school', size:[92,66,30], c:'#7d5a48', c2:'#4b6a60'},
  elemsub:{label:'Suburban elementary school', size:[104,80,8], c:'#8a6250', c2:'#a0483a'},
  midsub: {label:'Suburban middle school', size:[130,96,11], c:'#8b7a66', c2:'#5c6d70'},
  highsub:{label:'Suburban high school', size:[210,170,14], c:'#86695a', c2:'#a39a80'},
  block:  {label:'Flat-roofed building', size:[50,18,20], c:'#6b4a3c', c2:'#4d5355'},
  ell:    {label:'L-shaped building', size:[52,36,20], c:'#75705f', c2:'#4d5355'},
  cross:  {label:'Cross-shaped tower', size:[36,36,48], c:'#6a4a3e', c2:'#4a4f4f'},
  store:  {label:'Big store', size:[90,56,9], c:'#6a6458', c2:'#565b59'},
  strip:  {label:'Strip mall', size:[90,17,6.5], c:'#75695a', c2:'#565b59'},
  pump:   {label:'Gas station', size:[26,16,6], c:'#6a6458', c2:'#a0483a'},
  depart: {label:'Department store', size:[84,54,18], c:'#8d7d64', c2:'#4d5a60'},
  grocer: {label:'Supermarket', size:[56,40,10], c:'#75695a', c2:'#6f7a7a'},
  cinema: {label:'Movie theater', size:[36,52,17], c:'#7a5a4a', c2:'#a0483a'},
  vaude:  {label:'Vaudeville theater', size:[30,50,20], c:'#7a4636', c2:'#5f7f73'},
  vaudegym:{label:'Gym in an old theater', size:[30,50,20], c:'#7a4636', c2:'#5f7f73'},
  gym:    {label:'Garage gym', size:[28,36,10], c:'#74463a', c2:'#a39a80'},
  pub:    {label:'Corner pub', size:[18,18,12], c:'#6b4236', c2:'#3f474a'},
  cafe:   {label:'Coffee shop', size:[16,16,8], c:'#75604a', c2:'#c2603f'},
  trattoria:{label:'Italian restaurant', size:[26,24,10], c:'#a8916c', c2:'#94503a'},
  club:   {label:'Nightclub', size:[28,34,13], c:'#3a3b42', c2:'#5b5550'},
  funeral:{label:'Funeral home', size:[28,24,12], c:'#a7a292', c2:'#3b4246'},
  laundry:{label:'Laundromat', size:[16,18,7], c:'#7f8480', c2:'#4f6a72'},
  pawn:   {label:'Pawn shop', size:[14,20,11], c:'#70483a', c2:'#54504a'},
  wall:  {label:'Brick wall', size:[24,1.4,4.6], c:'#6b5a4c', c2:'#8b8370', fine:1},
  drivein:{label:'Drive-in movie screen', size:[38,7,20], c:'#cfcab8', c2:'#5b5550'},
  bowl:   {label:'Bowling alley', size:[46,38,11], c:'#6a6458', c2:'#4b6a60'},
  diner:  {label:'Diner', size:[24,8,5], c:'#9aa0a0', c2:'#a0483a'},
  burger: {label:'Drive-through restaurant', size:[18,15,6], c:'#8b7a62', c2:'#a0483a'},
  motel:  {label:'Motel', size:[64,40,7], c:'#8b7f6a', c2:'#4b6a60'},
  dealer: {label:'Car showroom', size:[38,22,7], c:'#7f8482', c2:'#b9b4a4'},
  autoshop:{label:'Repair garage', size:[26,14,6], c:'#6b5a4a', c2:'#4d5355'},
  firehouse:{label:'Firehouse', size:[26,24,16], c:'#7a4236', c2:'#a39a80'},
  lockers:{label:'Storage units', size:[56,9,3.6], c:'#77756a', c2:'#a8662f'},
  totem:  {label:'Roadside sign', size:[5,1.6,11], c:'#6d6f6b', c2:'#a0483a', fine:1},
  field:  {label:'Playing field', size:[68,108,.4], c:'#2f4a36', c2:'#a9ab9a', flat:3},
  track:  {label:'Running track', size:[98,176,.4], c:'#5f4034', c2:'#a9ab9a', flat:3},
  courts: {label:'Ball courts', size:[68,34,.4], c:'#35474a', c2:'#a9ab9a', flat:3},
  pad:    {label:'Helipad', size:[22,22,.4], c:'#3f4648', c2:'#c4c1b2', flat:3},
  church: {label:'Church', size:[24,46,38], c:'#77685a', c2:'#3f4a4e'},
  cathedral:{label:'Cathedral', size:[54,92,78], c:'#9c9686', c2:'#4b6a60'},
  seacathedral:{label:'Harbor cathedral', size:[56,109,92], c:'#a39c88', c2:'#3f6680'},
  quaychurch:{label:'Dockside church and mission', size:[42,24,30], c:'#77584a', c2:'#414b50'},
  whitechurch:{label:'White steeple church', size:[14,30,32], c:'#c9c3b1', c2:'#434a4e'},
  brickchurch:{label:'Brick church with columns', size:[20,40,36], c:'#7d4a3c', c2:'#454c50'},
  fieldchurch:{label:'Stone church with a square tower', size:[22,36,26], c:'#807b6d', c2:'#3f4649'},
  modchurch:{label:'Modern A-frame church', size:[26,34,24], c:'#8b7a62', c2:'#5a4538'},
  bigchurch:{label:'Big highway church', size:[76,66,24], c:'#a59a83', c2:'#5a6262'},
  onionchurch:{label:'Onion-domed church', size:[24,34,42], c:'#c0b69e', c2:'#4a5a55'},
  synagogue:{label:'Synagogue', size:[26,36,28], c:'#8a5a44', c2:'#54806f'},
  mosque: {label:'Mosque', size:[34,40,42], c:'#b9ae93', c2:'#4b8468'},
  storechapel:{label:'Storefront chapel', size:[12,20,11], c:'#75493c'},
  deadtheater:{label:'Boarded-up theater', size:[26, 44, 22], c:'#6b5148', c2:'#4a4f4d'},
  oldsubway:{label:'Abandoned subway entrance', size:[16, 14, 6], c:'#5f6a62', c2:'#38564c'},
  tankhideout:{label:'Water tank hideout', size:[22, 26, 40], c:'#6a4a3e', c2:'#4a5254'},
  secretlab:{label:'Secret lab', size:[42, 36, 14], c:'#77756a', c2:'#4d5355'},
  cliffhouse:{label:'Clifftop estate', size:[80, 70, 52], c:'#6a6358', c2:'#2f383d'},
  bosscompound:{label:'Crime boss compound', size:[70, 64, 14], c:'#b3a58a', c2:'#8a4a38'},
  herohangar:{label:'Hero team hangar', size:[64, 60, 26], c:'#a9afaa', c2:'#5a6a70'},
  funhouse:{label:'Abandoned funhouse', size:[34, 32, 24], c:'#6d5a54', c2:'#6b4a5e'},
  searchlight:{label:'Rooftop searchlight', size:[30, 30, 46], c:'#7f7a6c', c2:'#454c50'},
  smugglers:{label:'Smugglers’ pier', size:[36, 54, 14], c:'#54463a', c2:'#3a4142'},
  chemworks:{label:'Derelict chemical works', size:[62, 50, 40], c:'#665c4f', c2:'#4b4f4b'},
  gargoyle:{label:'Gargoyle tower', size:[34, 34, 120], c:'#55585a', c2:'#33443f'},
  decoround:{label:'Rounded deco tower', size:[42, 38, 130], c:'#8a8069', c2:'#a08a55'},
  sunburst:{label:'Sunburst tower', size:[44, 44, 250], c:'#8f8d84', c2:'#8f9490'},
  coppertop:{label:'Copper-crowned tower', size:[42, 38, 150], c:'#8f8670', c2:'#4b7a68'},
  banktower:{label:'Old bank tower', size:[42, 40, 120], c:'#8d8368', c2:'#b8923f'},
  postmodern:{label:'Broken-pediment tower', size:[46, 34, 140], c:'#8a6a60', c2:'#6a4f4a'},
  blackglass:{label:'Dark glass office tower', size:[46, 42, 150], c:'#232a2d', c2:'#3f4749'},
  brutal:{label:'Concrete slab tower', size:[54, 34, 80], c:'#77756b', c2:'#5d6362'},
  corncob:{label:'Round apartment tower', size:[34, 34, 130], c:'#a59f8d', c2:'#5d6362'},
  setglass:{label:'Stacked glass tower', size:[46, 42, 170], c:'#54707a', c2:'#7f929c'},
  braced:{label:'Cross-braced tower', size:[52, 42, 280], c:'#2f383b', c2:'#8f9490'},
  pyramid:{label:'Needle pyramid', size:[52, 52, 240], c:'#a8a392', c2:'#8f9490'},
  twincorp:{label:'Twin towers with a skybridge', size:[84, 44, 190], c:'#5a6a72', c2:'#8f9490'},
  needle:{label:'Needle condo tower', size:[34, 34, 220], c:'#a9a798', c2:'#5d6362'},
  rising:{label:'Tower going up', size:[44, 40, 110], c:'#6f6a5c', c2:'#a0583c'},
  stalled:{label:'Abandoned construction', size:[46, 42, 70], c:'#7a7466', c2:'#7a4a36'},
  projects:{label:'Public housing towers', size:[96, 78, 42], c:'#6a4a3e', c2:'#4a4f4f'},
  exchange:{label:'Grand stock exchange', size:[76, 76, 150], c:'#9c927a', c2:'#5a7a70'},
  bigtop:{label:'Big top', size:[62,48,24], c:'#a8443a', c2:'#3f6f96'},
  sideshow:{label:'Sideshow tent', size:[30,16,9], c:'#8a4a3a', c2:'#d2a03e'},
  circuswagons:{label:'Circus wagons', size:[36,28,5], c:'#a8443a', c2:'#8a6f50'},
  menagerie:{label:'Elephant tent', size:[44,28,9], c:'#3f6f96', c2:'#a8443a'},
  circushall:{label:'Circus hall', size:[48,50,26], c:'#8a5444', c2:'#4b6a60'},
  fairgate:{label:'Fairground gate', size:[40,8,15], c:'#3f8a86', c2:'#a8443a', fine:1},
  midway:{label:'Row of carnival games', size:[52,24,7], c:'#a8443a', c2:'#d2a03e'},
  helter:{label:'Spiral slide tower', size:[13,13,20], c:'#a8443a', c2:'#3f6f96', fine:1},
  swings:{label:'Swing carousel', size:[20,20,15], c:'#3f8a86', c2:'#a8443a', fine:1},
  teacups:{label:'Teacup ride', size:[22,22,5], c:'#b8667c', c2:'#3f6f96', fine:1},
  fortune:{label:"Fortune teller's caravan", size:[9,11,7], c:'#76588f', c2:'#3f6b5a', fine:1},
  clownhouse:{label:'Clown funhouse', size:[34,26,20], c:'#a8443a', c2:'#3f6f96'},
  ferris:{label:'Ferris wheel', size:[38,14,42], c:'#c4bda8', c2:'#a8443a'},
  coaster:{label:'Wooden roller coaster', size:[112,54,34], c:'#8a4a3a', c2:'#b9b4a4'},
  loopcoaster:{label:'Looping roller coaster', size:[100,48,42], c:'#a8443a', c2:'#c9c2ae'},
  carousel:{label:'Carousel', size:[20,20,11], c:'#a8443a', c2:'#d2a03e', fine:1},
  droptower:{label:'Drop tower', size:[14,14,64], c:'#a8443a', c2:'#3f6f96', fine:1},
  flume:{label:'Log flume', size:[70,38,20], c:'#6d665a', c2:'#8a6f50'},
  ghosttrain:{label:'Ghost train', size:[36,26,17], c:'#4a4458', c2:'#3f5a50'},
  bumpers:{label:'Bumper cars', size:[30,20,8], c:'#3f6f96', c2:'#a8443a'},
  swingship:{label:'Swinging pirate ship', size:[24,12,18], c:'#7a5236', c2:'#3f8a86', fine:1},
  fairycastle:{label:'Fairy-tale castle', size:[54,40,46], c:'#a59f94', c2:'#4f6f96'},
  planks:{label:'Boardwalk', size:[120,16,1.6], c:'#7a654a', c2:'#a59c86', flat:1},
  boardarcade:{label:'Boardwalk arcade', size:[34,26,15], c:'#7a5a4a', c2:'#3f8a86'},
  snackrow:{label:'Row of snack stands', size:[34,9,7], c:'#a8443a', c2:'#d6cba8', fine:1},
  pierhall:{label:'Pier ballroom', size:[46,46,28], c:'#b5ac94', c2:'#4b7a68'},
  minigolf:{label:'Mini golf', size:[38,28,9], c:'#a8443a', c2:'#3f6f96'},
  grandopera:{label:'Grand opera house', size:[85,60,46], c:'#a89a7c', c2:'#4f8a78'},
  musichall:{label:'Music hall', size:[44,66,30], c:'#8f8468', c2:'#4b6a70'},
  moviepalace:{label:'Movie palace', size:[44,68,34], c:'#b08a5a', c2:'#9c3a36'},
  jazzclub:{label:'Jazz club', size:[20,30,17], c:'#6b3f36', c2:'#3b4a5c'},
  casino:{label:'Casino', size:[96,74,34], c:'#6d3a3c', c2:'#3d3a40'},
  roofhotel:{label:'Hotel with a rooftop bar', size:[40,36,62], c:'#7a4a3c', c2:'#3f5f66'},
  asylum:{label:'Crumbling asylum', size:[104,62,42], c:'#6e5750', c2:'#3b4448'},
  fightclub:{label:'Underground fight club', size:[28,34,11], c:'#6b4d42', c2:'#3f4647'},
  wreck:{label:'Half-sunken villain ship', size:[116,44,40], c:'#2b3336', c2:'#8a3b38'},
  waxworks:{label:'Wax museum', size:[24,36,22], c:'#6a4652', c2:'#3b3a48'},
  cityhosp:{label:'City hospital', size:[92,64,52], c:'#9a917c', c2:'#4b6a72'},
  morgue:{label:'City morgue', size:[36,32,15], c:'#6f7a78', c2:'#3f4a4e'},
  radiodeco:{label:'Deco radio studios', size:[32,34,58], c:'#b5ab92', c2:'#3f7a78'},
  gumshoe:{label:"Private detective's office", size:[15,22,24], c:'#70503f', c2:'#3f4a4e'},
  newsstand:{label:'Newsstand', size:[8,6,4.4], c:'#3f5f50', c2:'#2f4a42', fine:1},
  subcontrol:{label:'Subway control room', size:[40,28,12], c:'#7d7a6c', c2:'#3f5f6a'},
  chopshop:{label:'Chop shop', size:[38,34,9], c:'#7a6a52', c2:'#4a4f4d'},
  crimescene:{label:'Crime scene', size:[30,22,6], c:'#5f6b70', c2:'#d2a03e', fine:1},
  toylair:{label:'Abandoned toy factory', size:[44,38,34], c:'#6e4b40', c2:'#3f8a86'},
  icelair:{label:'Frozen cold store', size:[36,42,25], c:'#7f959c', c2:'#3f6f86'},
  vinehouse:{label:'Overgrown conservatory', size:[46,34,22], c:'#8f8a76', c2:'#3f6b45'},
  rocketpad:{label:'Hidden rocket silo', size:[46,46,50], c:'#77786f', c2:'#a8443a'},
  herostatue:{label:'Statue of a caped hero', size:[26,26,28], c:'#7d7a72', c2:'#6d8a78', fine:1},
  lodge:{label:'Secret society lodge', size:[32,38,27], c:'#6f6a70', c2:'#4a4658'},
  busterminal:{label:'Bus terminal', size:[64,48,18], c:'#a89f88', c2:'#3f6f96'},
  embassy:{label:'Embassy', size:[36,34,21], c:'#a59a82', c2:'#4b5a58'},
  goldvault:{label:'Gold depository', size:[44,44,18], c:'#7d7a6e', c2:'#4b5a58'},
  mausoleum:{label:'Family mausoleum', size:[22,26,15], c:'#7a776a', c2:'#4b6a5c', fine:1},
  clocklair:{label:'Clockwork lair', size:[34,34,30], c:'#6b4c3c', c2:'#8f6a36'},
  airshipdock:{label:'Airship dock', size:[40,96,50], c:'#6d7a84', c2:'#4b5a62'},
  subpen:{label:'Hidden submarine pen', size:[44,60,17], c:'#66675f', c2:'#4a5a45'},
  stormengine:{label:'Storm machine', size:[36,36,50], c:'#66706f', c2:'#3f5f6a'},
  outfall:{label:'Storm drain hideout', size:[30,26,15], c:'#66635a', c2:'#4a4f4d'},
  records:{label:'Hall of records', size:[44,40,35], c:'#938a74', c2:'#4b6a60'},
  pumphouse:{label:'Old pumping station', size:[40,32,32], c:'#7d5040', c2:'#4b5a58'},
  impound:{label:'Impound lot', size:[50,40,11], c:'#8b8674', c2:'#3f6f96'},
  concerthall:{label:'Concert hall of white shells', size:[96,66,34], c:'#f0ebdf', c2:'#c9c4b4'},
  bandshell:{label:'Band shell in a park', size:[46,50,17], c:'#cfc6b0', c2:'#3f8a86'},
  amphitheater:{label:'Open-air theater', size:[92,70,16], c:'#a39a80', c2:'#8b8472'},
  recordtower:{label:'Record company tower', size:[38,36,58], c:'#c4beac', c2:'#b5503a'},
  magictheater:{label:'Magic theater', size:[30,44,30], c:'#4f4266', c2:'#2f2b45'},
  burlesque:{label:'Burlesque theater', size:[26,40,24], c:'#6b3f45', c2:'#b9a070'},
  poolhall:{label:'Pool hall', size:[26,38,11], c:'#6b4a3c', c2:'#3f7a58'},
  comedyclub:{label:'Comedy club', size:[22,30,22], c:'#7a4334', c2:'#3b3f44'},
  showboat:{label:'Showboat', size:[22,84,24], c:'#d8d2be', c2:'#a0483a', fine:1, boat:1},
  brewery:{label:'Brewery', size:[56,42,40], c:'#7d4638', c2:'#3f4a4e'},
  slaughter:{label:'Slaughterhouse and stock pens', size:[64,46,17], c:'#74463a', c2:'#4a4f4f'},
  printworks:{label:'Printing works', size:[48,38,28], c:'#6f6a5c', c2:'#434a4c'},
  bottling:{label:'Bottling plant', size:[54,34,24], c:'#c9c3b1', c2:'#a8443a'},
  foundry:{label:'Foundry', size:[70,46,38], c:'#4d3f39', c2:'#3f4243'},
  sawmill:{label:'Sawmill', size:[70,46,18], c:'#7a5f42', c2:'#5a5f58'},
  cannery:{label:'Fish cannery', size:[62,34,20], c:'#5f7f86', c2:'#6d7272'},
  breadworks:{label:'Bread factory', size:[50,36,24], c:'#c9bfa4', c2:'#a0583c'},
  drugstore:{label:"Drugstore", size:[15,20,16], c:'#8a6a52', c2:'#3f6a58', fine:1},
  butcher:{label:"Butcher's shop", size:[15,20,16], c:'#a39a86', c2:'#8a3b38', fine:1},
  barber:{label:"Barber shop", size:[15,20,16], c:'#8b8576', c2:'#3f5a78', fine:1},
  toystore:{label:"Toy store", size:[15,20,16], c:'#6f7f8a', c2:'#a0483a', fine:1},
  jeweler:{label:"Jeweler's shop", size:[15,20,16], c:'#8d8368', c2:'#33405a', fine:1},
  bookshop:{label:"Bookshop", size:[15,20,16], c:'#6b4a3c', c2:'#3f4f45', fine:1},
  musicshop:{label:"Music shop", size:[15,20,16], c:'#5f5068', c2:'#3a3444', fine:1},
  florist:{label:"Flower shop", size:[15,20,16], c:'#8f9a84', c2:'#4a6a50', fine:1},
  donutshop:{label:"Donut shop", size:[15,20,16], c:'#c0b49a', c2:'#a85a70', fine:1},
  hatter:{label:"Hat shop", size:[15,20,16], c:'#77655a', c2:'#3b3f4a', fine:1},
  cobbler:{label:"Shoe shop", size:[15,20,16], c:'#7d5a44', c2:'#4a3a30', fine:1},
  optician:{label:"Eyeglass shop", size:[15,20,16], c:'#7f8a88', c2:'#3f6f72', fine:1},
  refinery:{label:"Oil refinery", size:[84,56,52], c:'#8f9490', c2:'#a8662f'},
  grainelev:{label:"Grain elevator", size:[62,32,52], c:'#b0a78f', c2:'#5d6362'},
  icehouse:{label:"Ice house", size:[38,30,20], c:'#a9b0a8', c2:'#4b6a78'},
  distillery:{label:"Distillery", size:[52,38,32], c:'#75503f', c2:'#3f4a4e'},
  cementworks:{label:"Cement works", size:[70,44,46], c:'#a09a8a', c2:'#6d6a5e'},
  carbreakers:{label:"Car wrecking yard", size:[60,44,18], c:'#6b5a4a', c2:'#c99a3a'},
  flophouse:{label:"Flophouse hotel", size:[16,24,28], c:'#6b4438', c2:'#4a4f4f'},
  cabins:{label:"Roadside cabins", size:[58,40,9], c:'#8a6f50', c2:'#a0483a'},
  chemplant:{label:"Chemical plant", size:[72,50,44], c:'#8b8f86', c2:'#4b6a60'},
  garment:{label:"Garment loft", size:[26,34,34], c:'#75503f', c2:'#4b6a60'},
  derrick:{label:"Oil derrick", size:[22,20,36], c:'#6b5a4a', c2:'#5d6668'},
  truckstop:{label:"Truck stop", size:[62,44,12], c:'#8b7f6a', c2:'#a0483a'},
  brownrow:  {label:'Row of brownstones', size:[36,24,15], c:'#6a4536', c2:'#8f7a64', fine:1},
  paintedrow:{label:'Painted Victorian houses', size:[34,24,15], c:'#8c9160', c2:'#3f484c', fine:1},
  dumbbell:  {label:'Pair of old tenements', size:[32,32,23], c:'#6b4030', c2:'#4f6a60', fine:1},
  courttenement:{label:'Tenement around a yard', size:[38,38,20], c:'#6d4a38', c2:'#8f7f64', fine:1},
  cornerflat:{label:'Corner walk-up with a round tower', size:[22,24,20], c:'#74493a', c2:'#4f7568', fine:1},
  courtflats:{label:'Courtyard apartments', size:[56,44,24], c:'#6e4a3a', c2:'#b9ae96', fine:1},
  grandflats:{label:'Grand old apartment house', size:[64,60,44], c:'#8a7450', c2:'#4c6660', fine:1},
  moderne:   {label:'Streamlined apartments', size:[48,30,28], c:'#b5ab93', c2:'#5f7f78', fine:1},
  sro:       {label:'Residential hotel', size:[20,28,28], c:'#5f4436', c2:'#8f7f64', fine:1},
  balconies: {label:'Apartment slab with balconies', size:[56,24,42], c:'#77705f', c2:'#a59f8e', fine:1},
  condemned: {label:'Condemned tenement', size:[24,26,20], c:'#5c4438', c2:'#3a3834', fine:1},
  gardenflats:{label:'Garden apartments', size:[72,56,10], c:'#7a4f3e', c2:'#4a5254', fine:1},
  trailers:  {label:'Trailer park', size:[70,54,5], c:'#a5aba6', c2:'#6b3a30', fine:1},
  shanty:    {label:'Shantytown', size:[54,42,6], c:'#6b5a42', c2:'#5f6664', fine:1},
  penthouse: {label:'Apartments with a penthouse', size:[40,34,46], c:'#7d6a55', c2:'#b9ae96', fine:1},
  mews:      {label:'Mews houses', size:[52,34,8], c:'#7d5a48', c2:'#474c4c', fine:1},
  cityhall:{label:'City hall with a clock tower', size:[66,52,76], c:'#9a8f76', c2:'#4b6a60'},
  starprison:{label:'Star-shaped prison', size:[92,76,28], c:'#7a6a5a', c2:'#4a5254'},
  planetarium:{label:'Planetarium', size:[42,42,28], c:'#a59c86', c2:'#2c4a63'},
  aquarium:{label:'Aquarium', size:[58,40,16], c:'#8a938c', c2:'#3c6671'},
  hauntedhouse:{label:'Haunted house', size:[30,34,33], c:'#77707c', c2:'#46525c'},
  skullrock:{label:'Skull rock lair', size:[62,52,50], c:'#8a8676', c2:'#4a4d46'},
  saucer:{label:'Crashed flying saucer', size:[38,38,13], c:'#8b9596', c2:'#5f8f9c'},
  giantrobot:{label:'Giant robot', size:[34,28,40], c:'#6d7f8a', c2:'#a8443a'},
  bailbonds:{label:'Bail bonds office', size:[14,18,15], c:'#6e5344', c2:'#3f5a78'},
  soupkitchen:{label:'Soup kitchen and mission', size:[22,26,16], c:'#75503f', c2:'#454c4d'},
  customs:{label:'Customs house', size:[60,40,42], c:'#9c8a6c', c2:'#4b5a58'},
  phonexch:{label:'Telephone exchange', size:[34,32,52], c:'#75594a', c2:'#454c4d'},
  baths:{label:'Public baths', size:[46,34,20], c:'#8a5f4a', c2:'#4b6a60'},
  backroom:{label:'Tailor with a secret bar', size:[22,28,12], c:'#6e5040', c2:'#3f4648'},
  armory:{label:'Armory and drill hall', size:[62,62,30], c:'#7a4a3e', c2:'#4a5654'},
  airwreck:{label:'Crashed airship', size:[108,42,30], c:'#9aa09a', c2:'#7f8682'},
  octopus:{label:'Giant octopus', size:[62,54,32], c:'#8a4452', c2:'#a86470'},
  portal:{label:'Strange gateway', size:[32,30,23], c:'#7d7a6c', c2:'#66645a'},
  meteor:{label:'Meteor crater', size:[50,46,11], c:'#5b5142', c2:'#4a4541'},
  volcano:{label:'Volcano lair', size:[96,94,62], c:'#5f5850', c2:'#4b4642'},
  millcabaret:{label:'Windmill cabaret', size:[28,38,32], c:'#9c3a36', c2:'#c9a54a'},
  pianobar:{label:'Piano bar', size:[24,32,10], c:'#24292c', c2:'#c9a54a'},
  rollerrink:{label:'Roller rink', size:[44,36,16], c:'#8a7f6c', c2:'#3f6f86'},
  icerink:{label:'Outdoor ice rink', size:[60,46,12], c:'#d8d2be', c2:'#6b4a3a'},
  tikibar:{label:'Tiki bar', size:[28,26,15], c:'#8a6a42', c2:'#a58a52'},
  filmstudio:{label:'Film studio', size:[112,84,24], c:'#b0a486', c2:'#5f7068'},
  speakeasy:{label:'Speakeasy', size:[18,26,15], c:'#6b4236', c2:'#4a7058'},
  racetrack:{label:'Racetrack', size:[200,126,20], c:'#b5ac94', c2:'#4b6a58'},
  rockclub:{label:'Rock club', size:[28,36,15], c:'#3f3a3c', c2:'#54504f'},
  ballroom:{label:'Ballroom', size:[46,44,26], c:'#7a6a88', c2:'#c9bfa4'},
  pierhouse:{label:'Warehouse on a pier', size:[36,104,20], c:'#5d4438', c2:'#46545a'},
  ferryhouse:{label:'Ferry terminal', size:[72,46,40], c:'#8a7458', c2:'#5f8a76'},
  drydock:{label:'Dry dock with a ship', size:[50,130,34], c:'#5d4438', c2:'#d2a03e'},
  shipyard:{label:'Shipyard', size:[100,66,48], c:'#4f5a5c', c2:'#59605f'},
  busgarage:{label:'Bus depot', size:[72,50,16], c:'#6b4a3c', c2:'#56635f'},
  cabgarage:{label:'Taxi garage', size:[38,38,22], c:'#7a5a3e', c2:'#3a4042'},
  crossdock:{label:'Truck terminal', size:[112,46,18], c:'#6a6a60', c2:'#4d5b62'},
  marina:{label:'Marina and boat club', size:[64,62,16], c:'#c4bda6', c2:'#46606a'},
  coastguard:{label:'Coast guard station', size:[42,36,30], c:'#c4bda6', c2:'#9a4a3e'},
  trambarn:{label:'Streetcar barn', size:[58,60,20], c:'#6e4436', c2:'#47534f'},
  rocklight:{label:'Lighthouse on a rock', size:[46,42,48], c:'#d0c9b4', c2:'#a04438'},
  seaplanes:{label:'Seaplane base', size:[60,60,20], c:'#7c8078', c2:'#5c6e70'},
  puppettheater:{label:'Puppet theater', size:[24,32,24], c:'#a8443a', c2:'#3f4f6a'},
  chessclub:{label:'Chess club', size:[28,30,14], c:'#7a5a48', c2:'#8a6a4a'},
  karaoke:{label:'Karaoke bar', size:[16,24,22], c:'#3f3f4a', c2:'#54505f'},
  bingohall:{label:'Bingo hall', size:[38,42,13], c:'#8a7a66', c2:'#7a3a4a'},
  wrestling:{label:'Wrestling hall', size:[46,48,18], c:'#6a4a42', c2:'#4a4f52'},
  dogtrack:{label:'Dog track', size:[130,84,12], c:'#a59f8c', c2:'#3f6f6a'},
  videoarcade:{label:'Video arcade', size:[26,34,20], c:'#2f2f3c', c2:'#4a3f6a'},
  weddingchapel:{label:'Wedding chapel', size:[18,32,20], c:'#d8d2be', c2:'#7a5a68'},
  radiotheater:{label:'Radio theater', size:[26,36,22], c:'#7a4f30', c2:'#a58a52'},
  fortuneparlor:{label:'Fortune teller\u2019s parlor', size:[14,22,18], c:'#5a4660', c2:'#c9a54a'},
  conservatory:{label:'Glass conservatory', size:[70,34,24], c:'#8f8672', c2:'#5f8a78', fine:1},
  bigfountain:{label:'Grand fountain', size:[40,40,10], c:'#a39d8a', c2:'#b8b09a', fine:1},
  triumph:   {label:'Triumphal arch', size:[36,18,32], c:'#a39a80', c2:'#8a8169', fine:1},
  horseman:  {label:'Statue of a rider', size:[26,26,16], c:'#8f8872', c2:'#5f8a78', fine:1},
  hedgemaze: {label:'Hedge maze', size:[56,56,5], c:'#3f6a48', c2:'#a39d8a', fine:1},
  boathouse: {label:'Boathouse on a lake', size:[34,26,11], c:'#a58d66', c2:'#4f6f5a', fine:1},
  yachtclub: {label:'Yacht club', size:[46,38,17], c:'#c9c3b1', c2:'#3f5560', fine:1},
  liner:     {label:'Ocean liner', size:[30,220,52], c:'#23282b', c2:'#a5502f', fine:1, boat:1},
  fishharbor:{label:'Fishing harbor', size:[70,46,12], c:'#74463a', c2:'#6b4436', fine:1},
  lido:      {label:'Outdoor swimming pool', size:[70,50,10], c:'#b5ac94', c2:'#8a5a44', fine:1},
  playpark:  {label:'Playground', size:[44,36,7], c:'#a0483a', c2:'#3f6f86', fine:1},
  warmemorial:{label:'War memorial', size:[50,44,24], c:'#3a3f41', c2:'#5f8a78', fine:1},
  windmill:  {label:'Old windmill', size:[18,18,22], c:'#a39a86', c2:'#54443a', fine:1},
  farmyard:  {label:'Farm', size:[70,56,16], c:'#7d3a30', c2:'#454d50', fine:1},
  gravegate: {label:'Cemetery with a chapel', size:[70,64,18], c:'#77705f', c2:'#3f474a', fine:1},
  zoogarden: {label:'Zoo', size:[96,80,12], c:'#8f8672', c2:'#4f6f45', fine:1},
  glassworks:{label:'Glassworks', size:[62,44,34], c:'#7a4a38', c2:'#4d5a5c'},
  brickworks:{label:'Brickworks with kilns', size:[66,48,40], c:'#8a5040', c2:'#5a4a42'},
  minehead:{label:'Mine with a winding tower', size:[60,48,42], c:'#6a4438', c2:'#4a5456'},
  quarry:{label:'Quarry', size:[90,70,16], c:'#7d7664', c2:'#5b6468'},
  candyworks:{label:'Candy factory', size:[52,38,30], c:'#d0c4b0', c2:'#b8586a'},
  paintworks:{label:'Paint factory', size:[50,38,30], c:'#8a8474', c2:'#3f6f86'},
  tireworks:{label:'Tire factory', size:[60,42,34], c:'#6b4a3c', c2:'#525c5e'},
  carplant:{label:'Car plant with a rooftop test track', size:[130,64,24], c:'#8a7f6c', c2:'#5a6a70'},
  planeworks:{label:'Aircraft factory', size:[92,72,24], c:'#77796f', c2:'#53666c'},
  lumberyard:{label:'Lumberyard', size:[62,46,12], c:'#8a6a4a', c2:'#55604f'},
  incinerator:{label:'City incinerator', size:[56,44,62], c:'#6e5444', c2:'#4a5254'},
  watchworks:{label:'Watch factory', size:[50,34,42], c:'#7c5444', c2:'#4f6a62'},
  /* the red light district, see redlight.js */
  redwindows:{label:'Row of red windows', size:[22,20,17], c:'#6b3f36', c2:'#4a3a38'},
  madamhouse:{label:'Madam’s house', size:[26,26,23], c:'#8a5a62', c2:'#46424e'},
  girlsclub:{label:'Gentlemen’s club', size:[26,32,18], c:'#26262c', c2:'#4a3a48'},
  peepshow:{label:'Peep show', size:[14,22,20], c:'#5f4038', c2:'#8a7a5a'},
  xxxcinema:{label:'Adult movie house', size:[20,36,22], c:'#7a5a50', c2:'#7a2a34'},
  adultbooks:{label:'Adult bookshop', size:[13,18,17], c:'#66483c', c2:'#8a7f6a'},
  hourhotel:{label:'Hotel by the hour', size:[15,22,36], c:'#64443a', c2:'#97896f'},
  lovehotel:{label:'Love hotel', size:[32,28,30], c:'#c98a9a', c2:'#7a4a76'},
  massage:{label:'Massage parlor', size:[14,20,20], c:'#5a4c44', c2:'#5f8a80'},
  lingerie:{label:'Lingerie shop', size:[15,18,20], c:'#7a5058', c2:'#c0a08a'},
  tattoo:{label:'Tattoo parlor', size:[13,18,18], c:'#4c4a48', c2:'#7d7f7a'},
  dragclub:{label:'Drag cabaret', size:[20,28,18], c:'#4a3450', c2:'#8a6a9a'},
  dungeon:{label:'Dungeon club', size:[20,22,17], c:'#26252b', c2:'#5a3438'},
  dancehall:{label:'Taxi dance hall', size:[28,32,22], c:'#75503f', c2:'#8a7450'},
  champagne:{label:'Champagne lounge', size:[14,22,26], c:'#4d3f45', c2:'#a0854a'},
  lanternlane:{label:'Lane of little bars', size:[22,34,12], c:'#5a4038', c2:'#8a2a2c'},
  redgate:{label:'Red light gate', size:[26,4,15], c:'#23262a', c2:'#8a2a2c'},
  vicepost:{label:'Vice squad post', size:[16,12,9], c:'#33485e', c2:'#d8d2be'},
  streetclinic:{label:'Street clinic', size:[18,20,14], c:'#8f948a', c2:'#3f7a6a'},
  plain:  {label:'Plain Block', size:[18,16,14], c:'#6b4a3c', c2:'#a39880', free:1, hidden:1}, // what a building with no shape is drawn as; see everyday.js
  /* restaurants, see kitchens.js */
  pizzeria:{label:'Pizzeria', size:[15,18,19], c:'#7a4a3a', c2:'#c9bfa4'},
  deli:{label:'Delicatessen', size:[17,18,15], c:'#8a8674', c2:'#2f5a72'},
  steaks:{label:'Cheesesteak stand', size:[20,20,13], c:'#a49a80', c2:'#c8702a'},
  hotdog:{label:'Hot dog stand', size:[14,12,9], c:'#a8443a', c2:'#d2a03e'},
  automat:{label:'Automat', size:[20,24,20], c:'#8a7f68', c2:'#b9ae90'},
  pancakes:{label:'Pancake house', size:[22,22,18], c:'#8a5f44', c2:'#2f6f9a'},
  friedchicken:{label:'Fried chicken place', size:[22,22,18], c:'#c9bfa4', c2:'#b8342c'},
  soulfood:{label:'Soul food kitchen', size:[20,24,15], c:'#8f9a7a', c2:'#7a3f36'},
  smokehouse:{label:'Barbecue smokehouse', size:[28,26,15], c:'#6e4a34', c2:'#4a3426'},
  crabhouse:{label:'Crab house', size:[28,28,16], c:'#7f8a88', c2:'#33586a'},
  taqueria:{label:'Taqueria', size:[18,22,15], c:'#3f8f8a', c2:'#b84e36'},
  jerk:{label:'Jerk shack', size:[18,20,12], c:'#2f7a4a', c2:'#e0b22e'},
  cuban:{label:'Cuban café', size:[20,22,16], c:'#c98a6e', c2:'#d8c89a'},
  rotisserie:{label:'Peruvian chicken house', size:[16,20,18], c:'#8a6a54', c2:'#a82c24'},
  takeout:{label:'Chinese takeout', size:[12,16,16], c:'#6f5648', c2:'#a83a30'},
  noodlehouse:{label:'Ramen shop', size:[13,20,19], c:'#4f443c', c2:'#3a3432'},
  koreanbbq:{label:'Korean barbecue', size:[20,22,17], c:'#46484a', c2:'#6a6f70'},
  phohouse:{label:'Vietnamese pho house', size:[10,20,24], c:'#c2a85c', c2:'#2f7a4a'},
  kebab:{label:'Kebab shop', size:[12,16,18], c:'#6a5648', c2:'#d08a2e'},
  taverna:{label:'Greek taverna', size:[24,22,13], c:'#cfccbf', c2:'#2f6a9c'},
  ethiopian:{label:'Ethiopian restaurant', size:[22,24,15], c:'#a8784e', c2:'#a8854a'},
  pierogi:{label:'Polish kitchen', size:[18,18,17], c:'#7a5634', c2:'#5c463a'},
  trucklot:{label:'Food truck lot', size:[32,26,8], c:'#3f8a86', c2:'#c8402e'},
  steakhouse:{label:'Steakhouse', size:[26,28,17], c:'#5a3630', c2:'#8a7a58'},
  brasserie:{label:'French brasserie', size:[24,24,20], c:'#a89c80', c2:'#5a666c'},
  finedining:{label:'Fine dining room', size:[18,26,19], c:'#8f8b7c', c2:'#d8d2be'},
  oyster:{label:'Oyster house', size:[20,20,18], c:'#6e4236', c2:'#1f4448'},
  sushi:{label:'Sushi house', size:[18,26,13], c:'#7a5c40', c2:'#3c464a'},
  dimsum:{label:'Dim sum palace', size:[34,30,22], c:'#8a3a30', c2:'#3f7a62'},
  thai:{label:'Thai restaurant', size:[24,26,20], c:'#7a4e30', c2:'#b8622e'},
  indian:{label:'Indian restaurant', size:[24,24,24], c:'#a8604c', c2:'#d6cba8'},
  meze:{label:'Lebanese courtyard restaurant', size:[26,28,13], c:'#b8a888', c2:'#3f8a8a'},
  tapas:{label:'Spanish tapas house', size:[22,26,16], c:'#c29a5c', c2:'#5a3426'},
  tearoom:{label:'Russian tea room', size:[16,20,24], c:'#2f5f52', c2:'#c9a54a'},
  beerhall:{label:'German beer hall', size:[34,36,23], c:'#c2b596', c2:'#7a4032'},
  greenhouse:{label:'Farm-to-table restaurant', size:[28,30,14], c:'#744a3a', c2:'#8a7f6a'},
  foodhall:{label:'Food hall', size:[44,36,20], c:'#7a4c3c', c2:'#40584f'},
  revolving:{label:'Revolving restaurant', size:[34,34,110], c:'#a8a698', c2:'#6a7276'},
  manor:  {label:'Mansion', size:[52,30,17], c:'#7d5548', c2:'#3b4246'},
  hotel:  {label:'Grand hotel', size:[66,50,72], c:'#8d7d58', c2:'#4b6a60'},
  hall:   {label:'Pitched-roof hall', size:[36,22,12], c:'#6b4a3e', c2:'#3f4a4e'},
  football:{label:'Football stadium', size:[250,206,46], c:'#8b8674', c2:'#7d3a35'},
  stadium:{label:'Open stadium', size:[180,150,32], c:'#7f7b6c', c2:'#4d5a60'},
  ballpark:{label:'Classic ballpark', size:[214,204,34], c:'#7d4b3d', c2:'#3d5a4d'},
  arena:  {label:'Covered arena', size:[130,110,36], c:'#5c6468', c2:'#7f8a8e'},
  opera:  {label:'Theater or opera house', size:[56,80,34], c:'#8d7d58', c2:'#5f7f73'},
  pavilion:{label:'Round pavilion', size:[34,34,16], c:'#8a5a4a', c2:'#b0695a'},
  green:  {label:'Greenhouse', size:[46,54,13], c:'#7a5646', c2:'#4d5a56'},
  factory:{label:'Factory', size:[110,60,42], c:'#6a4a3e', c2:'#4a4f4f'},
  power:  {label:'Power station', size:[150,70,110], c:'#6b4a3e', c2:'#54504a'},
  stack:  {label:'Smokestack', size:[10,10,90], c:'#7c4a3c', c2:'#a39a80', fine:1},
  furnace:{label:'Blast furnace', size:[28,28,62], c:'#4a3a33', c2:'#6b4a3e'},
  tank:   {label:'Storage tank', size:[38,38,16], c:'#77756a', c2:'#8b8674', round:1},
  water:  {label:'Water tower', size:[18,18,38], c:'#6b5a4a', c2:'#54504a'},
  slip:   {label:'Ship on a slipway', size:[30,130,20], c:'#5b4a42', c2:'#6d6a5c'},
  mill:   {label:'Long mill with roof lights', size:[84,130,17], c:'#5a463c', c2:'#434a4c'},
  depot:  {label:'Warehouse with loading docks', size:[96,42,10], c:'#5b5a52', c2:'#4a5052'},
  boiler: {label:'Boiler house', size:[26,22,26], c:'#5e4438', c2:'#3f4446'},
  silos:  {label:'Silos', size:[44,16,28], c:'#8b8674', c2:'#6d6a5c'},
  shell:  {label:'Burned-out shell', size:[64,40,12], c:'#4d3b33', c2:'#3b3a37'},
  pipes:  {label:'Pipe rack', size:[5,70,7], c:'#6d6f6b', c2:'#8a6a4c', fine:1},
  heap:   {label:'Heap of scrap or ore', size:[28,20,7], c:'#4a4038', c2:'#5c4030', fine:1},
  crane:  {label:'Harbor crane', size:[24,60,62], c:'#a8542f', c2:'#7c4a3c'},
  stacks: {label:'Shipping containers', size:[72,14,11], c:'#6b3f36', c2:'#3f5563'},
  light:  {label:'Lighthouse', size:[12,12,38], c:'#cfc6b0', c2:'#a0483a'},
  powerhouse:{label:'Power station with a turbine hall', size:[200,90,135], c:'#6b4a3e', c2:'#4b4f4e'},
  reactors:{label:'Nuclear station, two reactors', size:[190,120,64], c:'#a8a493', c2:'#53636a'},
  reactor:{label:'Domed reactor', size:[46,46,62], c:'#a8a493', c2:'#8d8a7c', round:1},
  casks:  {label:'Spent fuel casks', size:[64,38,6], c:'#a8a493', c2:'#4b4d49'},
  intake: {label:'Water intake', size:[48,24,9], c:'#85837a', c2:'#a08a45'},
  guard:  {label:'Guard tower', size:[6,6,16], c:'#6d6f6b', c2:'#3f4446', fine:1},
  powerline:{label:'Power line', size:[24,600,46], c:'#8f9490', c2:'#6d6f6b', fine:1},
  cooling:{label:'Cooling tower', size:[68,68,96], c:'#8b8878', c2:'#6d6a5c', round:1},
  switchyard:{label:'Switchyard', size:[96,64,14], c:'#8f9490', c2:'#5f6b6e'},
  pylon:  {label:'Transmission tower', size:[9,9,44], c:'#8f9490', c2:'#6d6f6b', fine:1},
  conveyor:{label:'Coal conveyor', size:[6,80,30], c:'#6d6a5c', c2:'#4d5355', fine:1},
  coal:   {label:'Long stockpile', size:[32,110,12], c:'#26282a', c2:'#33363a'},
  clarifier:{label:'Round settling tank', size:[44,44,4], c:'#8b8878', c2:'#2a4a50', round:1},
  basin:  {label:'Treatment basins', size:[60,90,4], c:'#8b8878', c2:'#2f4a49'},
  digester:{label:'Sludge digester', size:[26,26,20], c:'#85806f', c2:'#5f7f73', round:1},
  gasholder:{label:'Gasholder', size:[56,56,50], c:'#6b5a4a', c2:'#7a6f5c', round:1},
  opentank:{label:'Floating-roof tank', size:[52,52,16], c:'#8a877a', c2:'#5f625c', round:1},
  sphere: {label:'Gas sphere', size:[20,20,23], c:'#a39f90', c2:'#6d6f6b', round:1},
  bullets:{label:'Pressure tanks', size:[34,24,6], c:'#98958a', c2:'#6d6f6b'},
  loadrack:{label:'Loading rack', size:[12,90,8], c:'#6d6f6b', c2:'#7c5a2c'},
  boxship:{label:'Container ship', size:[43,300,50], c:'#34424c', c2:'#b9b4a4', fine:1, boat:1},
  freighter:{label:'Freighter', size:[22,150,32], c:'#5e3a34', c2:'#b0a992', fine:1, boat:1},
  ferryboat:{label:'Ferry', size:[20,90,20], c:'#9c5a34', c2:'#c4bda8', fine:1, boat:1},
  railbarge:{label:'Rail barge with freight cars', size:[14,104,6.5], c:'#3c4247', c2:'#8a5a2c', fine:1, boat:1},
  tug:    {label:'Tugboat', size:[10,30,15], c:'#2f3a3f', c2:'#a8542f', fine:1, boat:1},
  trawler:{label:'Fishing boat', size:[7,22,12], c:'#41606a', c2:'#cfc6b0', fine:1, boat:1},
  patrol: {label:'Police boat', size:[5,15,7], c:'#2c4668', c2:'#d3d0c4', fine:1, boat:1},
  engine: {label:'Locomotive', size:[3.2,21,5], c:'#3a4a44', c2:'#b08a3c', fine:1, rail:1},
  wagons: {label:'String of freight cars', size:[3.2,137,4.4], c:'#6b3f34', c2:'#4d5a60', fine:1, rail:1},
  roundhouse:{label:'Roundhouse and turntable', size:[130,122,13], c:'#5e4438', c2:'#3b3a37'},
  engshed:{label:'Engine shed', size:[34,92,14], c:'#64463a', c2:'#3f4446'},
  sigbox: {label:'Signal tower', size:[7,13,13], c:'#6b4a3e', c2:'#3f4a4e'},
  gantry: {label:'Container crane over the tracks', size:[46,18,24], c:'#a87a2f', c2:'#7c5a2c', fine:1, rail:2},
  flood:  {label:'Floodlight mast', size:[5,5,32], c:'#6d6f6b', c2:'#54585a', fine:1},
  trucks: {label:'Row of parked trucks', size:[62,17,4.2], c:'#8b8674', c2:'#6b3f36', fine:1},
  union:  {label:'Grand union station', size:[108,188,180], c:'#8f8062', c2:'#4b7568', hub:1},
  terminal:{label:'Airport terminal', size:[340,170,24], c:'#a39a80', c2:'#5c7470'},
  concourse:{label:'Gate concourse', size:[200,34,14], c:'#6f7a7e', c2:'#8b8f8a'},
  atc:    {label:'Control tower', size:[18,18,68], c:'#a39a80', c2:'#4b5a60'},
  hangar: {label:'Hangar', size:[84,66,22], c:'#5c6468', c2:'#7c7f78'},
  garage: {label:'Parking garage', size:[110,64,18], c:'#77756a', c2:'#4d504e'},
  jet:    {label:'Parked airliner', size:[36,40,12], c:'#b9bab2', c2:'#7c3a34', fine:1},
  runway: {label:'Runway', size:[2600,50,.4], c:'#15191b', c2:'#c4c1b2', flat:3},
  taxi:   {label:'Taxiway', size:[600,24,.4], c:'#353b3d', c2:'#a08a45', flat:2},
  apron:  {label:'Concrete apron', size:[400,180,.4], c:'#4b5152', c2:'#5a5f5e', flat:1, free:1},
};
/* flat things (runways, aprons) lie under everything that stands */
/* boat: it belongs on the water, so it ties up at a pier instead of facing a street */
/* hub: a station the raised lines run through. Tracks and platforms show through its glass, and it wears the colors of the lines that call there */
/* these keep their shape even where buildings are drawn as plain footprints */
const shaped=(it,up)=>{ const F=FORMS[it.bf]; return !!F&&(up>0||!!F.flat||!!F.fine); };
const layerOf=it=>it&&(FORMS[it.bf]||{}).flat||9;
/* a harbor crane reaches out over the ship it is unloading, so in a sorted list it comes after any boat under it */
function cranesOver(list,of=q=>q){ const is=(q,f)=>{ const it=of(q); return !!it&&(f==='crane'?it.bf===f:!!(FORMS[it.bf]||{}).boat); }; if(!list.some(q=>is(q,'boat'))) return list;
  for(const q of list.filter(q=>is(q,'crane'))){ const i=list.indexOf(q), b=box(of(q)); let last=i; for(let j=i+1;j<list.length;j++) if(is(list[j],'boat')&&boxHit(box(of(list[j])),b)) last=j; if(last>i){ list.splice(i,1); list.splice(last,0,q); } } return list; }

/* Where a building sits and which way it faces */
function frameOf(p){
  const a=p[0], b=p[1], l=dist(a,b)||1, u=[(b[0]-a[0])/l,(b[1]-a[1])/l], cw=area(p)>0?1:-1, v=[-u[1]*cw,u[0]*cw]; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const q of p){ const x=(q[0]-a[0])*u[0]+(q[1]-a[1])*u[1], y=(q[0]-a[0])*v[0]+(q[1]-a[1])*v[1]; x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); }
  const at=(x,y)=>[a[0]+u[0]*x+v[0]*y,a[1]+u[1]*x+v[1]*y]; return {u,v,w:x1-x0,d:y1-y0,c:at((x0+x1)/2,(y0+y1)/2),ang:Math.atan2(u[1],u[0]),cw}; }
const boxAt=(c,w,d,ang,cw=1)=>{ const u=[Math.cos(ang),Math.sin(ang)], v=[-u[1]*cw,u[0]*cw]; return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[0,1].map(q=>r1(c[q]+u[q]*w/2*i+v[q]*d/2*j))); };
/* the compass bearing the front looks along, 0 north, 90 east */
const facing=f=>((Math.round(Math.atan2(-f.v[0],f.v[1])*180/Math.PI)%360)+360)%360;
const turnTo=(p,deg)=>{ const f=frameOf(p), a=(deg-facing(f))*Math.PI/180, c=Math.cos(a), s=Math.sin(a), m=f.c; return p.map(q=>[r1(m[0]+(q[0]-m[0])*c-(q[1]-m[1])*s),r1(m[1]+(q[0]-m[0])*s+(q[1]-m[1])*c)]); };
/* a plain four-cornered footprint for a shape that needs one */
const squared=p=>{ if(p.length===4) { const f=frameOf(p); return boxAt(f.c,f.w,f.d,f.ang,f.cw); } if(p.length>8){ const b=boxOf(p); return boxAt([(b[0]+b[2])/2,(b[1]+b[3])/2],b[2]-b[0],b[3]-b[1],0); } const f=frameOf(p); return boxAt(f.c,f.w,f.d,f.ang,f.cw); };

/* Solids: a base outline lofted to a top outline. Local metres, x across the
   front, y from the front (-) to the back (+). m: 0 walls, 1 trim, 2 lit, or a colour. */
const _form=new WeakMap();
function solidsOf(it){ let r=_form.get(it); if(r) return r; if(it.rl&&it.rl.as){ const {rl,...o}=it; o.id=rl.as; if(rl.tar) o.tar=1; _form.set(it,r=solidsOf(o)); return r; } // small details go by the id it had on the street
  const F=frameOf(it.p), w=F.w, d=F.d, H=it.h||20, M_=[]; let mass;
  const put=q=>[F.c[0]+F.u[0]*q[0]+F.v[0]*q[1],F.c[1]+F.u[1]*q[0]+F.v[1]*q[1]];
  const group=()=>{ mass=[]; M_.push(mass); };
  const R=(x,y,a,b)=>[[x-a/2,y-b/2],[x+a/2,y-b/2],[x+a/2,y+b/2],[x-a/2,y+b/2]];
  const O=(x,y,a,b=a,n=14)=>Array.from({length:n},(_,i)=>{ const t=(i+.5)/n*2*Math.PI; return [x+Math.cos(t)*a/2,y+Math.sin(t)*b/2]; });
  const to=(p,k,k2=k)=>{ const c=[(Math.min(...p.map(q=>q[0]))+Math.max(...p.map(q=>q[0])))/2,(Math.min(...p.map(q=>q[1]))+Math.max(...p.map(q=>q[1])))/2]; return p.map(q=>[c[0]+(q[0]-c[0])*k,c[1]+(q[1]-c[1])*k2]); };
  const S=(b,z0,z1,m=0,t=b,x)=>mass.push({b:b.map(put),t:t.map(put),z0:z0*H,z1:Array.isArray(z1)?z1.map(q=>q*H):z1*H,m,...x});
  const gable=(x,y,a,b,z0,z1,m=1,along='y')=>{ const p=R(x,y,a,b); S(p,z0,z1,m,along==='y'?[[x,y-b/2],[x,y-b/2],[x,y+b/2],[x,y+b/2]]:[[x-a/2,y],[x+a/2,y],[x+a/2,y],[x-a/2,y]]); };
  const hip=(x,y,a,b,z0,z1,m=1,k=.5)=>S(R(x,y,a,b),z0,z1,m,R(x,y,a*k,b*k));
  const dome=(x,y,a,z0,z1,m=1,b=a)=>{ const p=O(x,y,a,b), f=i=>Math.sin(i*Math.PI/8), g_=i=>Math.cos(i*Math.PI/8); for(let i=0;i<4;i++) S(to(p,g_(i)),lerp(z0,z1,f(i)),lerp(z0,z1,f(i+1)),m,to(p,Math.max(.02,g_(i+1)))); };
  const columns=(y,a,n,z0,z1)=>{ for(let i=0;i<n;i++) S(O(-a/2+a*(i+.5)/n,y,Math.min(2.6,a/n*.5),undefined,6),z0,z1,0); };
  /* a flat picture on an upright wall. side: 0 front, 1 right, 2 back, 3 left; at: how far that wall stands from the middle; P: [along the wall, height] */
  const art=(side,at,P,look)=>{ const w3=P.map(([a,z])=>[put([[a,-at],[at,a],[-a,at],[-at,-a]][side]),z*H]), n=[[0,-1],[1,0],[0,1],[-1,0]][side]; /* ny: how far the wall turns to the viewer */ mass.push({art:F.cw<0&&!look.open?w3.reverse():w3,b:w3.map(q=>q[0]),ny:F.u[1]*n[0]+F.v[1]*n[1],...look}); };
  /* pictures of one look on the wall from a to b, seen with b on the right: [along it from a, height] */
  const wallArt=(a,b,L,look)=>{ const l=dist(a,b)||1, ux=(b[0]-a[0])/l, uy=(b[1]-a[1])/l, ny=F.u[1]*uy-F.v[1]*ux; if(ny>=.03) mass.push({many:L.map(P=>P.map(([t,z])=>[put([a[0]+ux*t,a[1]+uy*t]),z*H])),art:1,b:[put(a),put(b)],ny,...look}); };
  let kit=false; /* parts from the kit may lap a little: a porch let into a wall still stands in front of it */
  const boxed=()=>(kit=true,{S,R,O,gable,group:b=>{ group(); if(b) mass.box=b; },F,w,d,H,art,wallArt,it,/* add to what was laid down first, under everything else */ floor:f=>{ const was=mass; mass=M_.find(m=>m.length)||mass; f(); mass=was; }});
  group();
  if(it.make) it.make({S,R,O,group,gable,hip,dome,columns,to,w,d}); else switch(it.bf){
    case 'policehq': case 'precinct': case 'precinct2': if(it.bf==='precinct'){ S(R(0,d*.1,w*.98,d*.8),0,.02,'#2b2d2c',undefined,{dull:1,plain:1}); mass.low=1; group(); } policeForm({S,R,O,group,hip,w,d,H,art,it}); break;
    case 'wedge': { if(!it.tar){ skylineForm(boxed()); break; } /* one among a street's own buildings: a tarred roof like theirs, with a stair and a water tank */
      const p=[[-w*.07,-d/2],[w*.07,-d/2],[w/2,d/2],[-w/2,d/2]]; S(p,0,.94); S(to(p,1.05),.94,.97,1); S(to(p,.95),.97,.972,'#3a3c3b',undefined,{dull:1,plain:1}); group(); mass.nudge=1; S(R(w*.1,d*.33,3.4,2.8),.97,.97+2.4/H,'#5a5c59',undefined,{dull:1,plain:1}); if(w>12) S(O(-w*.14,d*.22,2.8,undefined,8),.97+1/H,.97+3.8/H,'#6b4f3c',undefined,{dull:1,plain:1}); break; }
    case 'clock': { S(R(0,0,w,d),0,.14); S(R(0,0,w*.72,d*.72),.14,.6); S(R(0,0,w*.84,d*.84),.6,.76,0,undefined,{face:1}); S(R(0,0,w*.92,d*.92),.76,.78,1); S(R(0,0,w*.6,d*.6),.78,.84); S(R(0,0,w*.74,d*.74),.84,1,1,R(0,0,.4,.4)); break; }
    case 'dome': case 'decohall': case 'quad': case 'green': case 'mast': case 'wings': case 'wardhouse': hallForm(boxed()); break;
    case 'temple': S(R(0,0,w,d),0,.1); S(R(0,d*.06,w*.84,d*.78),.1,.68); group(); columns(-d*.42,w*.86,8,.1,.68); group(); S(R(0,0,w*.94,d*.94),.68,.76); gable(0,0,w*.94,d*.94,.76,1); break;
    case 'fort': fortForm(boxed()); break;
    case 'observe': S(R(0,0,w,d),0,.42); { const k=Math.min(w*.62,d*.96); S(O(0,0,k),.42,.56); dome(0,0,k,.56,1); S(R(0,-k*.24,k*.09,k*.5),.8,.93,'#15181a'); } break;
    case 'obelisk': S(R(0,0,w,d),0,.05,1); S(R(0,0,w*.66,d*.66),.05,.1,1); S(R(0,0,w*.26,d*.26),.1,.92,0,R(0,0,w*.17,d*.17),{plain:1}); S(R(0,0,w*.17,d*.17),.92,1,0,R(0,0,.2,.2)); break;
    case 'church': { const t=Math.min(w*.4,d*.24); S(R(0,t*.4,w*.82,d-t*.8),0,.3); gable(0,t*.4,w*.9,d-t*.8,.3,.52); group(); S(R(0,-d/2+t/2,t,t),0,.6); S(R(0,-d/2+t/2,t*1.1,t*1.1),.6,1,1,R(0,-d/2+t/2,.3,.3)); break; }
    case 'cathedral': { const t=w*.25; S(R(0,d*.06,w*.5,d*.84),0,.3); gable(0,d*.06,w*.54,d*.84,.3,.5); S(R(0,d*.16,w,d*.2),0,.28); gable(0,d*.16,w,d*.22,.28,.5,1,'x'); S(O(0,d*.16,w*.18,undefined,8),.42,.6); S(O(0,d*.16,w*.2,undefined,8),.6,.86,1,O(0,d*.16,.4,undefined,8)); for(const i of [-1,1]){ group(); S(R(i*w*.27,-d/2+t/2,t,t),0,.66); S(R(i*w*.27,-d/2+t/2,t*.86,t*.86),.66,1,1,R(i*w*.27,-d/2+t/2,.3,.3)); } group(); S(R(0,-d/2+t*.4,w*.3,t*.7),0,.44); gable(0,-d/2+t*.4,w*.3,t*.7,.44,.56,0); break; }
    case 'manor': for(const i of [-1,1]){ group(); S(R(i*w*.36,-d*.02,w*.26,d*.96),0,.5); hip(i*w*.36,-d*.02,w*.28,d,.5,.76,1,.3); } group(); S(R(0,0,w*.5,d*.8),0,.6); hip(0,0,w*.54,d*.86,.6,.9,1,.45); for(const i of [-1,1]) S(R(i*w*.18,0,1.8,1.8),.6,1,0); group(); columns(-d*.45,w*.24,4,0,.46); S(R(0,-d*.45,w*.27,d*.12),.46,.52); break;
    case 'hall': S(R(0,0,w,d),0,.55); w>d?gable(0,0,w*1.03,d*1.06,.55,1,1,'x'):gable(0,0,w*1.06,d*1.03,.55,1); break;
    case 'stadium': case 'football': bowlForm({S,R,group,mass:()=>mass,F,w,d,H,it}); break;
    case 'jail': jailForm({S,R,O,group,gable,mass:()=>mass,w,d,H,art,it}); break;
    case 'court': courtForm({S,R,O,group,gable,dome,columns,w,d,H,art,it}); break;
    case 'ballpark': { // home plate behind the front gate; right field is on the batter's right, whichever way the plan was drawn
      const X=w/210*-F.cw, Y=d/200, q=p=>[p[0]*X,p[1]*Y], HX=0, HY=-51, k=Math.SQRT1_2, flat={dull:1,plain:1}, dull={plain:1}, seat=['#41624f','#38564a','#476a56'], iron='#cbc4ac', dirt='#7b5d45', turf=['#3f6346','#466c4d'];
      const poly=(l,z0,z1,m,x)=>S(l.map(q),z0,z1,m,undefined,x), arc=(cx,cy,r,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{ const a=lerp(a0,a1,i/n); return [cx+Math.cos(a)*r,cy+Math.sin(a)*r]; }), mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
      const wall=[[70,19],[66,40],[50,58],[27,68],[0,70],[-27,66],[-53,50],[-70,19]];
      // the horseshoe of stands: along first base, round behind the plate, along third
      const In=[], Out=[], add=(x,y,nx,ny,o)=>{ In.push([x+nx*o,y+ny*o]); Out.push([x+nx*(o+33),y+ny*(o+33)]); }, line=[98,82,66,50,34,17]; for(const t of line) add(HX+k*t,HY+k*t,k,-k,9+8*(1-Math.min(t,50)/50)); for(let i=0;i<=6;i++){ const a=-Math.PI/4-i*Math.PI/12; add(HX,HY,Math.cos(a),Math.sin(a),17); } for(const t of [...line].reverse()) add(HX-k*t,HY+k*t,-k,-k,9+8*(1-Math.min(t,50)/50));
      // the field, drawn first
      mass.low=1; poly([...In,...[...wall].reverse()],0,.01,dirt,flat); const C=[0,8], inner=[...In.slice(1,-1),...[...wall].reverse()].map(p=>mix(p,C,.055)); poly(inner,.01,.012,turf[0],flat);
      for(let i=0;i<4;i++){ const g=t=>[[-k*t,HY+k*t],...arc(HX,HY,t,Math.PI*.75,Math.PI*.25,14).slice(1,-1),[k*t,HY+k*t]], a=58+i*13; poly([...g(a+6.5),...g(a).reverse()],.012,.013,turf[1],flat); }
      poly([[HX,HY-5],[k*30+4,HY+k*30-6],...arc(0,HY+18.4,29,-.1,Math.PI+.1,16),[-k*30-4,HY+k*30-6]],.013,.014,dirt,flat); const b=25.5; poly([[0,HY+3],[k*b,HY+k*b+1],[0,HY+2*k*b-1.5],[-k*b,HY+k*b+1]],.014,.015,turf[1],flat);
      poly(arc(0,HY+18.4,3.2,0,Math.PI*2,12).slice(0,-1),.015,.016,dirt,flat); poly(arc(0,HY,4.5,0,Math.PI*2,12).slice(0,-1),.015,.016,dirt,flat); for(const i of [-1,1]) poly([[i*.3,HY],[i*.3+.9,HY],[i*k*97+.9,HY+k*97],[i*k*97,HY+k*97]],.016,.017,'#cfcab8',flat); for(const [x,y] of [[k*27.4,HY+k*27.4],[0,HY+k*54.8],[-k*27.4,HY+k*27.4],[0,HY]]) poly([[x-1,y],[x,y-1],[x+1,y],[x,y+1]],.017,.018,'#e6e1d0',flat);
      const away=(a,c)=>{ const v=q([c[0]-a[0],c[1]-a[1]]); return F.u[1]*v[0]+F.v[1]*v[1]<0; }, bank=(a,b,c,e,z0,z1,n,g0=0)=>{ for(let i=0;i<n;i++){ const t=i/n,u=(i+1)/n, y0=lerp(z0,z1,t), y1=lerp(z0,z1,u); poly([mix(a,c,t),mix(b,e,t),mix(b,e,u),mix(a,c,u)],i?y0:g0,[y0,y0,y1,y1],seat[i%3],flat); } };
      for(let i=1;i<In.length;i++){ const a=In[i-1],b=In[i],c=Out[i-1],e=Out[i], m=t=>[mix(a,c,t),mix(b,e,t)], L=m(.46), U=m(.4), V=m(.94), T=m(.52), far=away(mix(a,b,.5),mix(c,e,.5)), shell=()=>{ poly([V[0],V[1],e,c],0,.8,0,{}); poly([V[0],V[1],e,c],.8,.83,iron,flat); }; group(); if(far) shell();
        bank(a,b,L[0],L[1],.05,.27,3); bank(U[0],U[1],V[0],V[1],.46,.76,3,.41); poly([U[0],U[1],m(.43)[1],m(.43)[0]],.41,.5,iron,flat); if(!far) shell();
        poly([T[0],T[1],...[m(.56)[1],m(.56)[0]]],.84,.95,iron,flat); poly([T[0],T[1],e,c],.95,.98,1,flat); }
      // the outfield: bleachers over the water in right, a scoreboard in center, the tall green wall in left
      const back=(p,t)=>{ const x=p[0],y=p[1]-6,l=Math.hypot(x,y); return [p[0]+x/l*t,p[1]+y/l*t]; };
      const ends=[[In[0],Out[0],back(wall[0],27),wall[0]],[In[In.length-1],Out[Out.length-1],back(wall[wall.length-1],12.5),wall[wall.length-1]]]; group(); mass.low=1; for(const e of ends) poly(e,0,.01,'#474b48',flat);
      for(let i=1;i<wall.length;i++){ const a=wall[i-1],b=wall[i], left=i>5, D=left?11:i<4?25:20, e=left?1.500:2, far=away(mix(a,b,.5),back(mix(a,b,.5),9)), shell=()=>poly([back(a,D),back(b,D),back(b,D+e),back(a,D+e)],0,left?.52:i<4?.5:.38,0,dull); group(); if(far) shell(); if(left){ const g=()=>poly([a,b,back(b,3),back(a,3)],0,.42,'#2f5f49',dull); if(!far) g(); bank(back(a,3),back(b,3),back(a,11),back(b,11),.4,.5,2); if(far) g(); }
        else { poly([a,b,back(b,1.5),back(a,1.5)],0,.1,'#35573f',flat); bank(back(a,1.5),back(b,1.5),back(a,D),back(b,D),.1,i<4?.44:.34,i<4?4:3); } if(!far) shell(); }
      // brick walls close the corners by the foul poles
      for(const [,a,b] of ends){ group(); poly([a,b,[b[0]*.98,b[1]],[a[0]*.98,a[1]]],0,.24,0,dull); }
      group(); poly([[-19,88],[19,88],[19,93],[-19,93]],.3,1.02,'#2b4a3c',dull); poly([[-16,87],[16,87],[16,87.6],[-16,87.6]],.5,.94,2); poly([[-16,93.4],[16,93.4],[16,94],[-16,94]],.86,.94,2); poly([[-5,88],[5,88],[5,93],[-5,93]],1.02,1.3,'#2b4a3c',{face:1}); poly([[-5.6,87.6],[5.6,87.6],[5.6,93.4],[-5.6,93.4]],1.3,1.34,iron,flat);
      // lights on the roof
      for(const i of [1,4,8,11,14,17]){ if(i>=Out.length) continue; const p=mix(In[i],Out[i],.86).map((v,j)=>v*[X,Y][j]); group(); mass.top=4; S(R(p[0],p[1],2.4,2.4),.98,1.42,'#54585a',undefined,{plain:1}); S(R(p[0],p[1],13,1.8),1.42,1.66,2); }
      for(const [x,y] of [[70,58],[-74,56]]){ const p=q([x,y]); group(); S(R(p[0],p[1],2.4,2.4),0,1.4,'#54585a',R(p[0],p[1],1.5,1.5),{plain:1}); S(R(p[0],p[1],13,1.8),1.4,1.66,2); }
      // the front gate behind home plate
      group(); { const g=q([0,-96]); mass.nudge=away([0,0],[0,-1])?-40:40; S(O(g[0],g[1],25,18,14),0,.86,0); S(O(g[0],g[1],26.5,19.5,14),.86,.92,iron,undefined,flat); S(O(g[0],g[1],26,19,14),.92,1.12,1,O(g[0],g[1],6,4,14)); S(R(g[0],g[1]-9.4*Y,20,1.6),.3,.56,'#a5362c',undefined,flat); S(R(g[0],g[1]-10.3*Y,16,.5),.37,.49,2); } break; }
    case 'arena': { const n=24; S(O(0,0,w,d,n),0,.52,0,O(0,0,w*.97,d*.97,n)); S(O(0,0,w*1.01,d*1.01,n),.52,.58,2); S(O(0,0,w*.99,d*.99,n),.58,.84,1,O(0,0,w*.7,d*.7,n)); S(O(0,0,w*.7,d*.7,n),.84,1,1,O(0,0,w*.12,d*.12,n)); break; }
    case 'pavilion': S(O(0,0,w*.86,d*.86,16),0,.42); S(O(0,0,w,d,16),.42,.84,1,O(0,0,w*.22,d*.22,16)); S(O(0,0,w*.2,d*.2,8),.84,.9,2); S(O(0,0,w*.26,d*.26,8),.9,1,1,O(0,0,.3,.3,8)); break;
    case 'power': S(R(0,d*.12,w*.86,d*.7),0,.36); S(R(0,d*.12,w*.7,d*.4),.36,.44,1); group(); S(R(0,-d*.36,w,d*.28),0,.22); for(const [i,j] of [[-1,1],[1,1],[-1,-1],[1,-1]]){ group(); const x=i*w*.43,y=j*d*.36+d*.06; S(R(x,y,w*.1,w*.1),0,.42); S(O(x,y,w*.075),.42,1,'#a39a80',O(x,y,w*.055)); } break;
    case 'plain': case 'block': case 'ell': everydayForm(boxed()); break;
    // along the main road
    case 'cinema': { const x={dull:1,plain:1}, p1={plain:1}, lit=it.dk?'#3a3833':2, sd=hashStr(it.id||'x'); S(R(0,d*.13,w,d*.74),0,.72,0,undefined,p1); S(R(0,d*.13,w*.98,d*.72),.72,.75,'#4d5355',undefined,x); for(let i=0;i<3;i++) S(R((i-1)*w*.26,d*.24,3,2.6),.75,.88,'#74868a',undefined,x);
      group(); S(R(0,-d*.37,w*.96,d*.26),0,.56,0,undefined,p1); S(R(0,-d*.37,w*.6,d*.24),.56,.78,0,undefined,p1); S(R(0,-d*.37,w*.32,d*.22),.78,.98,0,undefined,p1); S(R(0,-d*.37,w*.34,d*.23),.98,1,1,undefined,x); for(const e of [-1,1]) S(R(e*w*.22,-d/2-.3,1.6,.6),.4,.76,1,undefined,x);
      group(); mass.nudge=1; S(R(0,-d/2-.3,w*.5,.5),.02,.22,lit,undefined,x); S(R(0,-d/2-2.8,w*.72,5.6),.27,.3,1,undefined,x); S(R(0,-d/2-2.8,w*.7,5.4),.3,.41,lit,undefined,x); S(R(0,-d/2-5.7,w*.6,.2),.325,.34,'#3a2a24',undefined,x); S(R(0,-d/2-5.7,w*.5,.2),.37,.385,'#3a2a24',undefined,x); S(R(0,-d/2-2.8,w*.72,5.6),.41,.44,1,undefined,x); S(R(0,-d/2-1.8,2.4,3.4),.46,1.42,1,undefined,x); S(R(0,-d/2-3.7,1.3,.4),.5,1.36,lit,undefined,x); break; }
    case 'wall': { const x={dull:1,plain:1}; mass.low=1; S(R(0,0,w,d),0,.93,0,undefined,x); S(R(0,0,w,d*1.35),.93,1,1,undefined,x); break; }
    case 'drivein': { const x={dull:1,plain:1}, n=clamp(Math.round(w/9),2,8); if(F.v[1]>=.35) for(let i=0;i<=n;i++) S([[(i/n-.5)*w*.94-.4,0],[(i/n-.5)*w*.94+.4,0],[(i/n-.5)*w*.94+.4,d/2],[(i/n-.5)*w*.94-.4,d/2]],0,[.98,.98,.1,.1],1,undefined,x); group(); mass.nudge=1; S(R(0,-d*.2,w,1.4),.2,1,1,undefined,x); if(F.v[1]<.35) S(R(0,-d*.2-.9,w*.96,.4),.23,.97,it.dk?'#77756a':2,undefined,x); break; }
    case 'firehouse': { const x={dull:1,plain:1}, p1={plain:1}, n=clamp(Math.round(w/8),2,4); S(R(0,0,w,d),0,.52,0); S(R(0,0,w*1.02,d*1.02),.52,.56,1,undefined,x); if(F.v[1]<.35) for(let i=0;i<n;i++){ const X=(i-(n-1)/2)*w*.92/n; S(R(X,-d/2-.2,w*.92/n*.72,.4),0,.31,'#b0392c',undefined,x); S(R(X,-d/2-.4,w*.92/n*.6,.2),.18,.24,it.dk?'#17181a':2,undefined,x); } S(R(w*.34,d*.3,6,6),.56,.92,0,undefined,p1); S(R(w*.34,d*.3,6.6,6.6),.92,1,1,R(w*.34,d*.3,.6,.6)); break; }
    case 'totem': { const x={dull:1,plain:1}; for(const e of [-.3,.3]) S(R(e*w,0,.5,.5),0,.5,0,undefined,x); S(R(0,0,w,d*.7),.46,1,1,undefined,x); for(const e of [-1,1]) if(e*F.v[1]>-.35) S(R(0,e*d*.4,w*.8,.2),.72,.94,it.dk?0:2,undefined,x); if(F.v[1]<.35) S(R(0,-d*.4,w*.8,.2),.54,.66,'#d9d3c2',undefined,x); break; }
    case 'slip': { const x={dull:1,plain:1}, sd=hashStr(it.id||'x'), up=H>4, k=1/H; S(R(0,0,w,d),0,1.2*k,'#4b4a44',undefined,x); mass.low=1; for(let i=0;i<Math.floor(d/9);i++) S(R(0,-d/2+4.5+i*9,w*.86,1),1.2*k,1.5*k,'#3b3a36',undefined,x); if(!up) break;
      const b=w*.56, l=d*.86, done=.35+hash2(1,1,sd)*.45, side=t=>{ const u=clamp((t<.5?t:1-t)*(t<.5?4.2:5.5),0,1); return b/2*Math.sqrt(u*(2-u)); }, y=t=>-l/2+l*t, N=14; for(let i=0;i<N;i++){ const t0=i/N,t1=(i+1)/N, a0=Math.max(.4,side(t0)), a1=Math.max(.4,side(t1)), whole=t1<=done, top=whole?.82:.3; group(); S([[-a0,y(t0)],[a0,y(t0)],[a1,y(t1)],[-a1,y(t1)]],1.6*k,top,0,undefined,x); if(whole) S([[-a0*.9,y(t0)],[a0*.9,y(t0)],[a1*.9,y(t1)],[-a1*.9,y(t1)]],top,top+.01,1,undefined,x); else for(const e of [-1,1]) S(R(e*(a0+a1)/2*.96,y((t0+t1)/2),.8,.8),.3,.86,1,undefined,x); }
      group(); if(done>.55) S(R(0,y(.3),b*.6,8),.83,1.2,1,undefined,{plain:1}); for(const e of [-1,1]) for(let i=0;i<5;i++){ group(); S(R(e*w*.42,-l/2+l*(i+.5)/5,1,1),1.2*k,.95,'#6d6a5c',undefined,x); } for(const e of [-1,1]){ group(); S(R(e*w*.42,0,1.6,l*.86),.6,.64,'#6d6a5c',undefined,x); } break; }
    case 'field': case 'track': case 'courts': case 'pad': { const x={dull:1,plain:1}, c2=it.c2||'#a9ab9a', L=(x0,y0,a,b,c=1)=>S(R(x0,y0,a,b),1,1,c,undefined,x), ring=(rx,ry,t,X=0,Y=0)=>{ const n=20; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2, q=(r,s,u)=>[X+Math.cos(u)*r,Y+Math.sin(u)*s]; S([q(rx,ry,a),q(rx,ry,b),q(rx-t,ry-t,b),q(rx-t,ry-t,a)],1,1,1,undefined,x); } }, pitch=(a,b)=>{ const n=8; for(let i=0;i<n;i+=2) L(0,-b/2+b*(i+.5)/n,a,b/n,'#35523c'); for(const e of [-1,1]){ L(e*a*.47,0,.5,b*.95); L(0,e*b*.475,a*.94,.5); L(0,e*b*.4,a*.5,.4); for(const i of [-1,1]) L(i*a*.25,e*b*.437,.4,b*.075); } L(0,0,a*.94,.4); ring(a*.14,a*.14,.5); };
      if(it.bf==='pad'){ S(R(0,0,w,d),0,1,0,undefined,x); ring(w*.42,d*.42,.8); L(-w*.12,0,1.4,d*.4); L(w*.12,0,1.4,d*.4); L(0,0,w*.24,1.4); break; }
      const tall=d>=w, a=tall?w:d, b=tall?d:w; if(it.bf==='field'){ S(R(0,0,w,d),0,1,0,undefined,x); if(tall) pitch(w,d); else { L(0,0,w*.95,.01); for(const e of [-1,1]){ L(0,e*d*.47,w*.95,.5); L(e*w*.475,0,.5,d*.94); } L(0,0,.4,d*.94); ring(d*.14,d*.14,.5); } break; }
      if(it.bf==='track'){ const oval=(A,B)=>{ const r=A/2, s=B/2-r, p=[]; for(let i=0;i<=12;i++){ const t=Math.PI+i/12*Math.PI; p.push([Math.cos(t)*r,-s+Math.sin(t)*r]); } for(let i=0;i<=12;i++){ const t=i/12*Math.PI; p.push([Math.cos(t)*r,s+Math.sin(t)*r]); } return tall?p:p.map(q=>[q[1],-q[0]]); }; S(oval(a,b),0,1,0,undefined,x); for(const i of [2.4,5]) { S(oval(a-i*2,b-i*2),1,1,'#7d6a5c',undefined,x); S(oval(a-i*2-.8,b-i*2-.8),1,1,0,undefined,x); } S(oval(a-15,b-15),1,1,'#2f4a36',undefined,x); if(tall) pitch(a*.66,b*.58); break; }
      S(R(0,0,w,d),0,1,'#3a3f40',undefined,x); const n=Math.max(1,Math.round(w/17)), sd=hashStr(it.id||'x'), C=['#35474a','#4d3f38','#34493c']; for(let i=0;i<n;i++){ const X=-w/2+w*(i+.5)/n, t=w/n*.84, u=d*.88; L(X,0,t,u,i?C[Math.floor(hash2(i,1,sd)*3)]:0); for(const e of [-1,1]){ L(X+e*t*.46,0,.3,u*.94); L(X,e*u*.47,t*.92,.3); L(X,e*u*.32,t*.36,.3); for(const j of [-1,1]) L(X+j*t*.18,e*u*.395,.3,u*.15); } L(X,0,t*.92,.3); ring(2,2,.3,X,0); } break; }
    case 'shell': { const t=1.2, sd=hashStr(it.id||'x'), x={plain:1}, wall=(ax,ay,bx,by,n,o)=>{ for(let i=0;i<n;i++){ const h=.35+.6*hash2(i,o,sd); if(hash2(i,o+7,sd)<.1) continue; const X=lerp(ax,bx,(i+.5)/n), Y=lerp(ay,by,(i+.5)/n); S(R(X,Y,Math.abs(bx-ax)/n+t,Math.abs(by-ay)/n+t),0,h,0,undefined,x); } }, nx=Math.max(3,Math.round(w/8)), ny=Math.max(2,Math.round(d/8));
      S(R(0,0,w,d),0,.02,'#1d1c1a',undefined,{dull:1,plain:1}); mass.low=1; group(); wall(-w/2,d/2,w/2,d/2,nx,1); group(); wall(-w/2,-d/2,-w/2,d/2,ny,2); wall(w/2,-d/2,w/2,d/2,ny,3);
      for(let i=0;i<5;i++){ const X=(hash2(i,20,sd)-.5)*w*.7,Y=(hash2(i,21,sd)-.5)*d*.6,q=4+hash2(i,22,sd)*8; group(); S(O(X,Y,q,q*.7,7),0,.16+.14*hash2(i,23,sd),'#4a4038',O(X,Y,q*.3,q*.2,7),{dull:1,plain:1}); }
      group(); const e=hash2(5,5,sd)<.5?-1:1; S(R(e*w*.32,0,w*.34,d*.98),.6,.66,1,undefined,x); for(let i=0;i<4;i++) S(R(-e*w*(.05+i*.12),0,.5,d),.72,.76,'#54504a',undefined,{dull:1,plain:1}); group(); wall(-w/2,-d/2,w/2,-d/2,nx,4); break; }
    case 'pipes': { const x={dull:1,plain:1}, n=Math.max(2,Math.round(d/9)), C=['#77756a',1,'#5f6b6e','#8b8674'], m=Math.max(2,Math.min(4,Math.round(w/1.3))); for(let i=0;i<n;i++){ const y=-d/2+d*(i+.5)/n; for(const e of [-1,1]) S(R(e*w*.46,y,.45,.45),0,.86,0,undefined,x); S(R(0,y,w,.5),.72,.78,0,undefined,x); } for(let i=0;i<m;i++) S(R(-w*.36+w*.72*i/(m-1),0,w*.13,d),.8,1,C[i%4],undefined,x); break; }
    case 'heap': { const sd=hashStr(it.id||'x'), n=Math.max(2,Math.round(w*d/130)), x={dull:1,plain:1}; for(let i=0;i<Math.min(n,9);i++){ const X=(hash2(i,1,sd)-.5)*w*.6, Y=(hash2(i,2,sd)-.5)*d*.55, a=Math.min(w,d)*(.5+.4*hash2(i,3,sd)), h=.45+.55*hash2(i,4,sd); group(); S(O(X,Y,a,a*.8,9),0,h,hash2(i,5,sd)<.4?1:0,O(X+(hash2(i,6,sd)-.5)*a*.2,Y,a*.22,a*.16,9),x); } break; }
    case 'stack': S(O(0,0,w,d,12),0,.86,0,O(0,0,w*.68,d*.68,12)); S(O(0,0,w*.7,d*.7,12),.86,1,1,O(0,0,w*.64,d*.64,12)); break;
    case 'tank': S(O(0,0,w,d,20),0,.84); S(O(0,0,w,d,20),.84,1,1,O(0,0,w*.08,d*.08,20)); break;
    case 'crane': { const y1=-d*.02,y2=d*.3; for(const y of [y2,y1]) for(const i of [-1,1]){ group(); S(R(i*w*.42,y,2.4,2.4),0,.62); } group(); for(const i of [-1,1]) S(R(i*w*.42,(y1+y2)/2,1.8,y2-y1),.4,.45); S(R(0,y2,w*.84,2.2),.58,.64); S(R(0,y1,w*.84,2.2),.58,.64); S(R(0,0,3.4,d),.64,.7); S(R(0,y2*.6,7,9),.7,.8,1); S(R(0,y1,3,3),.7,1,1,R(0,y1,.8,.8)); S(R(0,-d*.3,4.4,4),.55,.62,2); break; }
    case 'stacks': { const L=12.6, T=2.7, nx=Math.max(1,Math.round(w/L)), ny=Math.max(1,Math.round(d/T)), nz=Math.max(1,Math.round(H/2.7)), sd=hashStr(it.id||'x'), C=[it.c||FORMS.stacks.c,it.c2||FORMS.stacks.c2,'#5d5a45','#4d5a60','#7c4a3c']; for(let j=ny-1;j>=0;j--) for(let i=0;i<nx;i++){ const n=Math.max(1,Math.round(nz*(.45+.55*hash2(i,j,sd)))), x=-w/2+(i+.5)*w/nx, y=-d/2+(j+.5)*d/ny; group(); for(let z=0;z<n;z++) S(R(x,y,w/nx*.95,d/ny*.9),z/nz,(z+1)/nz,C[Math.floor(hash2(i*7+z,j,sd+3)*C.length)],undefined,{dull:1}); } break; }
    case 'light': S(O(0,0,w,undefined,12),0,.05,1); for(let i=0;i<4;i++) S(O(0,0,w*lerp(.66,.42,i/4),undefined,12),.05+i*.19,.05+(i+1)*.19,i%2,O(0,0,w*lerp(.66,.42,(i+1)/4),undefined,12)); S(O(0,0,w*.6,undefined,12),.81,.84,1); S(O(0,0,w*.34,undefined,10),.84,.93,2); S(O(0,0,w*.44,undefined,10),.93,1,1,O(0,0,.2,undefined,10)); break;
    case 'railbarge': { const x={dull:1,plain:1}, sd=hashStr(it.id||'x'), C=['#6b3f34','#4b5a55','#6d5a3a','#4d5560','#7a4a38','#2b2e30','#8b887c'], n=Math.max(1,Math.round(w/4.7)), m=Math.max(1,Math.round(d*.9/17)), z=.34, gap=w*.92/n, L=d*.92/m; mass.low=1;
      S(R(0,0,w*.95,d*.97),0,.1,'#6b3029',R(0,0,w,d),x); S(R(0,0,w,d),.1,z-.02,0,undefined,x); S(R(0,0,w*.97,d*.985),z-.02,z-.01,'#54483a',undefined,x);
      for(let j=0;j<n;j++) for(const e of [-.75,.75]) S(R((j+.5-n/2)*gap+e,0,.25,d*.985),z-.01,z,'#9a988e',undefined,x);
      for(let i=0;i<m;i++) for(let j=0;j<n;j++){ if(hash2(i,j,sd)<.1) continue; group(); S(R((j+.5-n/2)*gap,(i+.5-m/2)*L,3,L*.93),z+.06,.93+.07*hash2(j,i,sd),C[Math.floor(hash2(i,j+9,sd)*C.length)],undefined,x); } break; }
    // power, water and fuel
    case 'powerhouse': { const x={dull:1,plain:1}, p1={plain:1}, lit=it.dk?'#17181a':'#e0c98a', n=clamp(Math.round(w/14),4,20), m=clamp(Math.round(w/50),2,6), T=d*.36, ty=-d/2+T/2;
      S(R(0,d*.2,w*.94,d*.56),0,.36); S(R(0,d*.2,w*.95,d*.57),.36,.375,1,undefined,x); S(R(0,d*.06,w*.88,d*.24),.375,.47,0,undefined,p1); S(R(0,d*.06,w*.89,d*.25),.47,.48,1,undefined,x); for(let i=0;i<m*2;i++) S(R((i-m+.5)*w*.84/m/2,d*.4,6,6),.375,.42,1,undefined,x);
      for(let i=0;i<m;i++){ const X=(i-(m-1)/2)*w*.84/m, r=Math.min(13,w/m*.3); group(); mass.nudge=d*.3; S(O(X,d*.27,r*1.25,undefined,12),.375,.42,1,undefined,x); S(O(X,d*.27,r,undefined,12),.42,.9,'#7c4a3c',O(X,d*.27,r*.72,undefined,12),x); S(O(X,d*.27,r*.72,undefined,12),.9,1,'#a39a80',O(X,d*.27,r*.68,undefined,12),x); S(O(X,d*.27,r*.46,undefined,10),1,1,'#15181a',undefined,x); }
      for(const e of [-1,1]){ group(); S(R(e*w*.47,d*.16,w*.06,d*.62),0,.42,0,undefined,p1); S(R(e*w*.47,d*.16,w*.045,d*.5),.42,.5,0,undefined,p1); S(R(e*w*.47,d*.16,w*.05,d*.52),.5,.51,1,undefined,x); }
      group(); S(R(0,ty,w*.94,T),0,.23,0,undefined,p1); S(R(0,ty,w*.95,T*1.02),.23,.24,1,undefined,x); S(R(0,ty,w*.88,T*.4),.24,.275,'#74868a',undefined,x); S(R(0,ty,w*.89,T*.46),.275,.285,1,undefined,x);
      if(F.v[1]>.2) break; for(let i=0;i<n;i++){ const X=(i-(n-1)/2)*w*.9/n, dark=hash2(i,3,hashStr(it.id||'x'))<.22; S(R(X,-d/2-.4,w*.9/n*.5,.8),.045,.185,dark?'#3a4448':lit,undefined,x); S(R(X,-d/2-.7,w*.9/n*.5,.3),.11,.118,0,undefined,x); } break; }
    case 'reactors': case 'reactor': { const x={dull:1,plain:1}, p1={plain:1}, dk=it.dk, unit=(X,Y,r)=>{ group(); S(O(X,Y,r*1.06,undefined,22),0,.06,1,undefined,x); S(O(X,Y,r,undefined,22),.06,.62,0,undefined,x); S(O(X,Y,r*1.03,undefined,22),.62,.65,1,undefined,x); const o=O(X,Y,r*.99,undefined,22); for(let i=0;i<5;i++) S(to(o,Math.cos(i*Math.PI/10)),.65+.33*Math.sin(i*Math.PI/10),.65+.33*Math.sin((i+1)*Math.PI/10),0,to(o,Math.max(.03,Math.cos((i+1)*Math.PI/10))),x); S(O(X,Y,r*.09,undefined,8),.97,1,dk?1:'#c8483a',undefined,x); };
      if(it.bf==='reactor'){ unit(0,0,Math.min(w,d)*.94); break; }
      const r=Math.min(w*.25,d*.42), y=d*.27, T=d*.36, ty=-d/2+T/2, n=clamp(Math.round(w/12),4,24); group(); S(R(0,y-r*.1,w*.94,r*.72),0,.26,0,undefined,p1); S(R(0,y-r*.1,w*.93,r*.7),.26,.27,1,undefined,x); mass.nudge=-d; unit(-w*.29,y,r); unit(w*.29,y,r);
      group(); S(R(0,y-r*.1,w*.22,r*1.02),0,.44,0); S(R(0,y-r*.1,w*.215,r),.44,.455,1,undefined,x); S(R(w*.04,y,8,7),.455,.52,1,undefined,x); group(); S(O(-w*.05,y-r*.25,4.4,undefined,10),.45,1.2,0,O(-w*.05,y-r*.25,3,undefined,10),x); S(O(-w*.05,y-r*.25,3.2,undefined,8),1.2,1.24,dk?1:'#ff5a45',undefined,x);
      group(); S(R(0,ty,w*.97,T),0,.2,0,undefined,p1); S(R(0,ty,w*.972,T*1.005),.2,.3,1,undefined,p1); S(R(0,ty,w*.97,T),.3,.38,0,undefined,p1); S(R(0,ty,w*.96,T*.97),.38,.39,'#6a7376',undefined,x); for(let i=0;i<n/2;i++) S(R((i-(n/2-1)/2)*w*.9/(n/2),ty+T*.12,5,T*.34),.39,.43,'#7f8a8c',undefined,x);
      if(F.v[1]<.2) for(let i=0;i<n;i++) S(R((i-(n-1)/2)*w*.92/n,-d/2-.3,w*.92/n*.6,.5),.05,.1,hash2(i,3,hashStr(it.id||'x'))<.3||dk?'#33393b':'#e0c98a',undefined,x); break; }
    case 'casks': { const x={dull:1,plain:1}, n=Math.max(1,Math.round(w/8)), m=Math.max(1,Math.round(d/8)), sd=hashStr(it.id||'x'), a=w*.94/n, b=d*.94/m, r=Math.min(a,b)*.62; mass.low=1; S(R(0,0,w,d),0,.06,1,undefined,x); for(let j=0;j<m;j++) for(let i=0;i<n;i++){ if(hash2(i,j,sd)<.16) continue; const X=(i-(n-1)/2)*a, Y=(j-(m-1)/2)*b; group(); S(O(X,Y,r,undefined,12),.06,.92,0,undefined,x); S(O(X,Y,r*.72,undefined,10),.92,1,'#8b8878',undefined,x); } break; }
    case 'intake': { const x={dull:1,plain:1}, n=clamp(Math.round(w/8),2,10); S(R(0,0,w,d),0,.42,0,undefined,x); S(R(0,d*.26,w*.7,d*.4),.42,.9,1,undefined,{plain:1}); S(R(0,d*.26,w*.72,d*.42),.9,.95,0,undefined,x); if(F.v[1]<.2) for(let i=0;i<n;i++) S(R((i-(n-1)/2)*w*.94/n,-d/2-.3,w*.94/n*.62,.5),0,.32,'#14191b',undefined,x); group(); mass.nudge=1; for(const e of [-1,1]) S(R(e*w*.44,-d*.3,.9,d*.3),.42,1,2,undefined,x); S(R(0,-d*.3,w*.92,1.6),.95,1.06,1,undefined,x); for(let i=0;i<n;i++) S(R((i-(n-1)/2)*w*.94/n,-d*.3,2,d*.18),.42,.55,'#4d5659',undefined,x); break; }
    case 'guard': { const x={dull:1,plain:1}; for(const [i,j] of [[-1,1],[1,1],[-1,-1],[1,-1]]) S(R(i*w*.36,j*d*.36,.7,.7),0,.6,0,undefined,x); S(R(0,0,w,d),.58,.63,1,undefined,x); S(R(0,0,w*.8,d*.8),.63,.72,0,undefined,x); S(R(0,0,w*.76,d*.76),.72,.86,it.dk?1:2,undefined,x); hip(0,0,w*1.1,d*1.1,.86,1,1,.2); break; }
    /* one straight run of line: towers a few hundred metres apart with their cables */
    case 'powerline': { const x={dull:1,plain:1}, l={lattice:1}, n=clamp(Math.round(d/290),1,40), a=d/n, K=6, sag=t=>.6*t*(1-t); for(let i=0;i<=n;i++){ const y=-d/2+a*i, q=9; group(); mass.nudge=1; S(R(0,y,q,q),0,.6,0,R(0,y,q*.26,q*.26),l); S(R(0,y,q*.26,q*.26),.6,1,0,R(0,y,.6,.6),l); for(const [z,k] of [[.66,.94],[.8,.7]]) S(R(0,y,w*k,.9),z,z+.025,1,undefined,x); if(i<n) for(const [e,z] of [[-.45,.66],[.45,.66],[-.33,.8],[.33,.8]]){ group(); for(let j=0;j<K;j++){ const t=j/K,u=(j+1)/K, p=z-sag(t), o=z-sag(u); S(R(e*w,y+a*(t+u)/2,.5,a/K),Math.min(p,o)-.006,[p,p,o,o],'#a3a59f',undefined,x); } } } break; }
    case 'cooling': { const x={dull:1,plain:1}, Z=[.05,.14,.28,.44,.6,.76,.9,1], K_=[1,.93,.83,.74,.67,.645,.66,.69], o=k=>O(0,0,w*k,d*k,22); S(o(.97),0,.05,'#1b1e1f',undefined,x); for(let i=1;i<Z.length;i++) S(o(K_[i-1]),Z[i-1],Z[i],0,o(K_[i]),x); S(o(.69),1,1,1,undefined,x); S(o(.645),1,1,'#1a1d1f',undefined,x); S(O(0,d*.05,w*.5,d*.42,18),1,1,'#111415',undefined,x); break; }
    case 'switchyard': { const x={dull:1,plain:1}, m=clamp(Math.round(w/16),1,12), n=clamp(Math.round(d/18),1,8), sd=hashStr(it.id||'x'), gx=w*.94/m; mass.low=1; S(R(0,0,w,d),0,.03,'#44443d',undefined,x); S(R(0,-d*.36,w*.96,d*.1),.03,.03,'#34373a',undefined,x);
      for(let j=0;j<=n;j++){ const y=d*.46-j*d*.74/n; group(); for(let i=0;i<=m;i++) S(R((i-m/2)*gx,y,1,1),.03,j%2?.72:.95,1,undefined,x); S(R(0,y,w*.95,.9),j%2?.68:.88,j%2?.75:.95,0,undefined,x); if(j<n) for(let i=0;i<m;i++){ if(hash2(i,j,sd)<.18) continue; const X=(i-m/2+.5)*gx, Y=y-d*.37/n; S(R(X,Y,gx*.55,2),.03,.26,hash2(i,j+20,sd)<.4?'#7a5a48':1,undefined,x); for(const e of [-1,0,1]) S(R(X+e*gx*.2,Y,.8,.8),.26,.5,'#a8a596',undefined,x); } }
      for(let i=0;i<Math.max(1,Math.round(m/2));i++){ const k=Math.max(1,Math.round(m/2)), X=(i-(k-1)/2)*w*.9/k; group(); S(R(X,-d*.36,7,4.6),.03,.4,1,undefined,{plain:1}); for(const e of [-1,1]) S(R(X+e*4.6,-d*.36,1.4,4),.06,.34,'#4d5659',undefined,x); for(const e of [-1,0,1]) S(R(X+e*2,-d*.36,.8,.8),.4,.62,'#a8a596',undefined,x); } break; }
    case 'pylon': { const x={dull:1,plain:1}, l={lattice:1}; S(R(0,0,w,d),0,.62,0,R(0,0,w*.24,d*.24),l); S(R(0,0,w*.24,d*.24),.62,1,0,R(0,0,.6,.6),l); for(const [z,k] of [[.64,1.5],[.76,1.9],[.88,1.3]]) S(R(0,0,w*k,.9),z,z+.02,1,undefined,x); break; }
    case 'conveyor': { const x={dull:1,plain:1}, n=clamp(Math.round(d/9),2,24), z=t=>.1+.78*t; for(let i=0;i<n;i++){ const a=z(i/n), b=z((i+1)/n), y=-d/2+d*(i+.5)/n; group(); if(i%2) for(const e of [-1,1]) S(R(e*w*.32,y,.7,.7),0,a,1,undefined,x); S(R(0,y,w*.62,d/n*1.03),Math.max(0,a-.02),[a+.09,a+.09,b+.09,b+.09],0,undefined,x); } group(); S(R(0,-d/2,w,w*.9),0,.3,1,undefined,{plain:1}); group(); S(R(0,d/2-w*.5,w,w),0,1,1,undefined,{plain:1}); break; }
    case 'coal': { const x={dull:1,plain:1}, sd=hashStr(it.id||'x'), n=clamp(Math.round(d/34),1,8), oct=(X,Y,a,b)=>{ const c=Math.min(a,b)*.3; return [[X-a/2+c,Y-b/2],[X+a/2-c,Y-b/2],[X+a/2,Y-b/2+c],[X+a/2,Y+b/2-c],[X+a/2-c,Y+b/2],[X-a/2+c,Y+b/2],[X-a/2,Y+b/2-c],[X-a/2,Y-b/2+c]]; }; S(oct(0,0,w,d),0,.5,0,oct(0,0,w*.5,d-w*.5),x); mass.nudge=-d; for(let i=0;i<n;i++){ const y=(i-(n-1)/2)*(d-w*.4)/n, h=.72+.28*hash2(i,1,sd); group(); S(oct(0,y,w*.62,(d-w*.4)/n*.98),.34,h,hash2(i,2,sd)<.45?1:0,oct((hash2(i,3,sd)-.5)*w*.1,y,w*.1,(d-w*.4)/n*.5),x); } break; }
    case 'clarifier': { const x={dull:1,plain:1}, a=hash2(5,5,hashStr(it.id||'x'))*Math.PI, c=Math.cos(a), s_=Math.sin(a), arm=(l,t)=>[[-l,-t],[l,-t],[l,t],[-l,t]].map(q=>[q[0]*c-q[1]*s_,q[0]*s_+q[1]*c]); S(O(0,0,w,d,24),0,.8,0,undefined,x); S(O(0,0,w*.955,d*.955,24),.8,.8,'#1b2b2e',undefined,x); S(O(0,0,w*.92,d*.92,24),.8,.8,0,undefined,x); S(O(0,0,w*.89,d*.89,24),.8,.8,1,undefined,x); S(O(0,0,w*.52,d*.52,20),.8,.8,'#31555a',undefined,x); if(w<14) break; group(); S(O(0,0,w*.15,undefined,12),.8,1,0,undefined,x); group(); mass.nudge=.5; S(arm(w*.49,.9),1,1.25,'#a39f8c',undefined,x); S(O(0,0,Math.max(3,w*.07),undefined,8),1.25,1.9,'#5f7f73',undefined,x); break; }
    case 'basin': { const x={dull:1,plain:1}, sd=hashStr(it.id||'x'), n=clamp(Math.round(w/14),1,12), a=w/n, C=[1,1,'#3a5450','#4a5b50']; S(R(0,0,w,d),0,.8,0,undefined,x); for(let i=0;i<n;i++){ const X=(i-(n-1)/2)*a, foam=hash2(i,1,sd)<.6; S(R(X,0,a*.82,d-a*.2),.8,.8,C[Math.floor(hash2(i,2,sd)*4)],undefined,x); if(foam) for(let j=0;j<Math.floor(d/7);j++) for(const e of [-1,1]) if(hash2(j,i*3+e,sd)<.7) S(O(X+e*a*.18,-d/2+5+j*7,a*.2,3.6,7),.8,.8,'#6f8078',undefined,x); } group(); for(const e of [-.25,.25]) S(R(0,d*e,w,1.4),1,1.25,'#a39f8c',undefined,x); break; }
    case 'digester': { const x={dull:1,plain:1}; S(O(0,0,w,d,20),0,.62,0,undefined,x); S(O(0,0,w*1.03,d*1.03,20),.62,.66,1,undefined,x); dome(0,0,w*.98,.66,.94,1,d*.98); mass.forEach(q=>q.dull=1); S(O(0,0,w*.18,undefined,8),.92,1,0,undefined,x); group(); S(R(w*.5,-d*.2,3.6,3.6),0,.74,1,undefined,{plain:1}); break; }
    case 'gasholder': { const x={dull:1,plain:1}, n=14, r=[w*.485,d*.485], at=i=>{ const a=(i+.5)/n*2*Math.PI; return [Math.cos(a)*r[0],Math.sin(a)*r[1]]; }, full=.34+.5*hash2(2,2,hashStr(it.id||'x')); S(O(0,0,w*.94,d*.94,24),0,full*.55,0,undefined,x); S(O(0,0,w*.9,d*.9,24),full*.55,full*.94,0,undefined,x); S(O(0,0,w*.9,d*.9,24),full*.94,full,0,O(0,0,w*.6,d*.6,24),x);
      for(let i=0;i<n;i++){ const p=at(i), q=at(i+1); group(); S(R(p[0],p[1],1.5,1.5),0,1,1,undefined,x); const l=Math.hypot(q[0]-p[0],q[1]-p[1]), o=[-(q[1]-p[1])/l*.5,(q[0]-p[0])/l*.5], bar=[p,q,[q[0]+o[0],q[1]+o[1]],[p[0]+o[0],p[1]+o[1]]]; for(const z of [.32,.64,.96]) S(bar,z,z+.035,1,undefined,x); } break; }
    case 'opentank': { const x={dull:1,plain:1}; S(O(0,0,w,d,24),0,.94,0,undefined,x); S(O(0,0,w*1.025,d*1.025,24),.94,1,0,undefined,x); S(O(0,0,w*.96,d*.96,24),1,1,'#2b2d2c',undefined,x); S(O(0,-d*.02,w*.9,d*.88,24),1,1,1,undefined,x); S(O(0,-d*.02,w*.2,d*.2,12),1,1,'#74766e',undefined,x); S(R(w*.22,0,w*.46,1.3),1,1.03,'#a39f8c',undefined,x); break; }
    case 'sphere': { const x={dull:1,plain:1}, L=8; for(let i=0;i<L;i++){ const a=(i+.5)/L*6.283; S(R(Math.cos(a)*w*.44,Math.sin(a)*d*.44,.9,.9),0,.55,1,undefined,x); } const f=i=>.56-.4*Math.cos(i/10*Math.PI), k=i=>Math.max(.05,Math.sin(i/10*Math.PI)); for(let i=0;i<10;i++) S(O(0,0,w*k(i),d*k(i),16),f(i),f(i+1),i<3?1:0,O(0,0,w*k(i+1),d*k(i+1),16),x); S(O(0,0,w*.16,undefined,8),.95,1,1,undefined,x); break; }
    case 'bullets': { const x={dull:1,plain:1}, n=clamp(Math.round(w/5.4),1,14), a=w/n; for(let i=0;i<n;i++){ const X=(i-(n-1)/2)*a, t=a*.72; group(); for(const e of [-1,1]) S(R(X,e*d*.3,t*.8,1),0,.3,1,undefined,x); S(R(X,0,t*.5,d*.9),.2,.42,0,R(X,0,t,d),x); S(R(X,0,t,d),.42,.72,0,undefined,x); S(R(X,0,t,d),.72,.92,0,R(X,0,t*.45,d*.9),x); } group(); S(R(0,-d*.2,w,.8),.94,1,1,undefined,x); break; }
    case 'loadrack': { const x={dull:1,plain:1}, n=Math.max(2,Math.round(d/11)); S(R(0,0,w*.26,d),0,.32,'#5b5a52',undefined,x); mass.low=1; for(let i=0;i<n;i++){ const y=-d/2+d*(i+.5)/n; group(); for(const e of [-1,1]) S(R(e*w*.4,y,.8,.8),0,.84,0,undefined,x); S(R(0,y,w*.7,.7),.6,.68,1,undefined,x); S(R(0,y,w,d/n*1.01),.84,[.84,1,1,.84].map((_,j)=>j===0||j===3?.88:1),0,undefined,x); S(R(0,y,.7,d/n*1.01),.98,1.04,1,undefined,x); } break; }
    // ships: the front is the bow
    case 'boxship': case 'freighter': case 'ferryboat': case 'tug': case 'trawler': case 'patrol': { const x={dull:1,plain:1}, p1={plain:1}, both=it.bf==='ferryboat', sd=hashStr(it.id||'x');
      const plan=(k,e,bow)=>{ const a=w/2*k, y=d/2*e, b=d*bow, f=[[-a*.55,-y+b*.36],[-a*.18,-y+b*.06],[a*.18,-y+b*.06],[a*.55,-y+b*.36],[a*.9,-y+b*.72],[a,-y+b]]; return both?[[-a,-y+b],...f,[a,y-b],[a*.9,y-b*.72],[a*.55,y-b*.36],[a*.18,y-b*.06],[-a*.18,y-b*.06],[-a*.55,y-b*.36],[-a*.9,y-b*.72],[-a,y-b]]:[[-a*.9,-y+b*.72],...f,[a,y*.9],[a*.86,y],[-a*.86,y],[-a,y*.9],[-a,-y+b]]; };
      const hull=(z,bow,deck,flare=.93)=>{ mass.low=1; S(plan(flare,.985,bow),0,z*.3,'#6b3029',plan(.97,.99,bow),x); S(plan(.97,.99,bow),z*.3,z,0,plan(1,1,bow),x); S(plan(.95,.985,bow),z,z+.005,deck,undefined,x); };
      if(it.bf==='boxship'){ hull(.26,.13,'#4a3d36'); S(plan(1,1,.13).filter(q=>q[1]<-d*.38),.26,.33,0,undefined,x); const C=['#7c4a3c','#3f5563','#6b6a55','#8a5a35','#4d6058','#8b8674','#5a3b3b'], n=Math.max(1,Math.round(w*.9/5)), bay=d/21, hy=Math.floor(15);
        for(let i=0;i<18;i++){ const y=-d*.375+(i+.5)*bay; if(i===hy-1||i===hy) continue; for(let j=0;j<n;j++){ group(); const k=.56+.34*hash2(i,j,sd)-(i<2?.16:0), z1=.27+k*.42, m=lerp(.27,z1,.5), X=-w*.45+w*.9*(j+.5)/n, bw=w*.9/n*.96, c=q=>C[Math.floor(hash2(i*3+q,j,sd)*C.length)]; S(R(X,y,bw,bay*.9),.27,m,c(0),undefined,x); S(R(X,y,bw,bay*.9),m,z1,c(1),undefined,x); } }
        const y=-d*.375+hy*bay; group(); S(R(0,y,w*.9,bay*1.5),.26,.8,1); S(R(0,y-bay*.2,w,bay*.8),.8,.88,2,undefined,p1); S(R(0,y,w*1.02,bay),.88,.91,1,undefined,x); S(R(0,y+bay*.35,w*.22,bay*.7),.91,1,0,undefined,p1); break; }
      if(it.bf==='freighter'){ hull(.34,.16,'#5b4a3c'); S(plan(1,1,.16).filter(q=>q[1]<-d*.33),.34,.43,0,undefined,x); for(let i=0;i<5;i++){ const y=-d*.27+i*d*.115; group(); S(R(0,y,w*.62,d*.085),.34,.42,i%2?'#6d6a5c':'#5f665f',undefined,x); if(i<4){ const Y=y+d*.0575; group(); S(R(0,Y,1.8,1.8),.34,.9,1,R(0,Y,1,1),p1); S([[-.5,Y-d*.07],[.5,Y-d*.07],[.7,Y],[-.7,Y]],.72,.75,1,undefined,x); S([[-w*.4,Y-.4],[w*.4,Y-.4],[w*.4,Y+.4],[-w*.4,Y+.4]],.78,.81,1,undefined,x); } }
        group(); S(R(0,d*.35,w*.86,d*.13),.34,.68,1); S(R(0,d*.33,w*.98,d*.06),.68,.78,2,undefined,p1); S(R(0,d*.335,w,d*.075),.78,.81,1,undefined,x); S(O(0,d*.385,w*.24,d*.05,8),.68,1,0,undefined,p1); break; }
      if(both){ hull(.3,.2,'#5d5748',.9); group(); S(plan(.96,.9,.2),.3,.52,0,undefined,x); S(plan(.965,.87,.19),.52,.6,2,undefined,p1); S(plan(.97,.88,.19),.6,.7,1,undefined,x); S(R(0,0,w*.6,d*.5),.7,.78,0,undefined,x); for(const i of [-1,1]){ group(); S(O(0,i*d*.33,w*.36,undefined,8),.7,.86,2,undefined,p1); S(O(0,i*d*.33,w*.42,undefined,8),.86,.9,0,undefined,x); } for(const i of [-1,1]){ group(); S(O(i*w*.16,0,w*.13,d*.045,8),.78,1,'#2b2f30',undefined,p1); } break; }
      if(it.bf==='tug'){ hull(.26,.34,'#5b4a3c'); S(plan(1.04,1.02,.34),.2,.25,'#1d1f1e',undefined,x); S(plan(.95,.985,.34),.255,.262,'#5b4a3c',undefined,x); group(); S(R(0,-d*.06,w*.6,d*.36),.26,.5,1); S(R(0,-d*.12,w*.5,d*.18),.5,.68,2,undefined,p1); S(R(0,-d*.12,w*.58,d*.22),.68,.72,1,undefined,x); S(O(0,d*.05,w*.26,undefined,8),.5,.86,'#2b2f30',undefined,p1); S(R(0,-d*.06,.5,.5),.72,1,1,undefined,x); group(); S(R(0,d*.27,w*.3,1.4),.26,.36,'#2b2f30',undefined,x); break; }
      if(it.bf==='trawler'){ hull(.24,.36,'#7a6748'); group(); S(R(0,-d*.1,w*.56,d*.24),.24,.46,1); S(R(0,-d*.12,w*.56,d*.18),.46,.54,'#28343a',undefined,x); S(R(0,-d*.1,w*.66,d*.27),.54,.58,1,undefined,x); S(R(0,d*.02,.4,.4),.58,1,1,undefined,x); group(); S(R(0,d*.18,w*.5,d*.12),.24,.32,'#4a4a3e',undefined,x); group(); for(const i of [-1,1]) S(R(i*w*.4,d*.4,.4,.4),.24,.7,1,undefined,x); S(R(0,d*.4,w*.84,.5),.66,.7,1,undefined,x); S(R(0,d*.44,w*.3,1.2),.24,.34,'#8a5a35',undefined,x); break; }
      hull(.32,.42,'#b9b6aa'); group(); S(R(0,-d*.03,w*.66,d*.32),.32,.62,1,undefined,p1); S(R(0,-d*.05,w*.6,d*.28),.62,.8,'#28343a',undefined,x); S(R(0,-d*.02,w*.7,d*.34),.8,.86,1,undefined,x); for(const i of [-1,1]) S(R(i*w*.15,-d*.04,w*.24,.7),.86,.98,i<0?'#4f8fe0':'#d8483c',undefined,x); group(); S(R(0,d*.42,w*.5,d*.06),.32,.55,'#1d1f1e',undefined,x); break; }
    // the railroad
    case 'engine': { const x={dull:1,plain:1}, y=q=>q*d; S(R(0,0,w,d),.12,.3,'#2a2c2b',undefined,x); S(R(0,y(.09),w*.78,y(.74)),.3,.84,0,undefined,x); S(R(0,y(.09),w*.8,y(.74)),.84,.86,1,undefined,x); S(R(0,y(-.35),w*.98,y(.15)),.3,.98,0,undefined,{plain:1}); S(R(0,y(-.35),w,y(.17)),.98,1,1,undefined,x); S(R(0,y(-.465),w*.8,y(.06)),.3,.72,1,undefined,x); S(R(0,y(-.43),w*.8,.3),.74,.92,2,undefined,x); for(const q of [-.1,.08,.26,.4]) S(R(0,y(q),w*.55,y(.09)),.86,.93,'#1d1f1e',undefined,x); break; }
    case 'wagons': { const x={dull:1,plain:1}, n=Math.max(1,Math.round(d/17.2)), sd=hashStr(it.id||'x'), C=[it.c||FORMS.wagons.c,it.c2||FORMS.wagons.c2,'#4b5a55','#5a4a3c','#6d5a3a','#3b3c3b']; for(let i=0;i<n;i++){ const y=-d/2+d*(i+.5)/n, l=d/n-1.1, r=hash2(i,2,sd), c=C[Math.floor(hash2(i,1,sd)*C.length)]; group(); S(R(0,y,w*.9,l),.14,.3,'#232423',undefined,x); if(r<.55){ S(R(0,y,w,l),.3,1,c,undefined,x); S(R(0,y,w*.1,l*.96),1,1.01,'#232423',undefined,x); } else if(r<.8){ S(O(0,y,w*.94,l*.96,10),.3,.9,'#3a3f42',O(0,y,w*.6,l*.92,10),x); S(R(0,y,1.2,1.2),.9,1.02,'#232423',undefined,x); } else { S(R(0,y,w,l),.3,.62,c,undefined,x); S(R(0,y,w*.8,l*.94),.62,.63,'#1b1c1b',undefined,x); } } break; }
    case 'roundhouse': { const x={dull:1,plain:1}, cy=-d*.16, ro=Math.min(w/2,d*.66), ri=ro*.56, pit=ro*.29, n=15, a0=Math.PI*-.08, a1=Math.PI*1.08, P=(a,r)=>[Math.cos(a)*r,cy+Math.sin(a)*r]; mass.low=1;
      S(O(0,cy,ri*1.98,undefined,28),0,.01,'#37342e',undefined,x); const ray=(a,r0,r1_,t,c,z)=>{ const p=P(a,r0),q=P(a,r1_),nx=-Math.sin(a)*t/2,ny=Math.cos(a)*t/2; S([[p[0]+nx,p[1]+ny],[q[0]+nx,q[1]+ny],[q[0]-nx,q[1]-ny],[p[0]-nx,p[1]-ny]],z,z+.01,c,undefined,x); };
      for(let i=0;i<n;i++) ray(lerp(a0,a1,(i+.5)/n),pit,ri+2,1.6,'#8d8b82',.02); for(const a of [-1.75,-1.57,-1.39]) ray(a,pit,Math.min(ri*1.25,d*.33/.98),1.6,'#8d8b82',.02);
      S(O(0,cy,pit*2.12,undefined,24),.03,.05,'#6d6a5c',undefined,x); S(O(0,cy,pit*2,undefined,24),.05,.06,'#1c1d1b',undefined,x); const ta=lerp(a0,a1,.36); ray(ta,-pit*.97,pit*.97,4.4,'#6b5a45',.1); ray(ta,-pit*.97,pit*.97,1.6,'#b4b2a8',.12); const cab=P(ta+.16,pit*.8); S(R(cab[0],cab[1],3,3),.1,.42,1,undefined,x);
      for(let i=0;i<n;i++){ const a=lerp(a0,a1,i/n), b=lerp(a0,a1,(i+1)/n), m=(a+b)/2, k=.5, rm=lerp(ri,ro,.42); group(); S([P(a,ri),P(a,ro),P(b,ro),P(b,ri)],0,[.72,.6,.6,.72],0,undefined,x); S([P(a,rm-3),P(a,rm+3),P(b,rm+3),P(b,rm-3)],.62,.92,hash2(i,2,3)<.25?2:0,undefined,x); S([P(a,rm-3.6),P(a,rm+3.6),P(b,rm+3.6),P(b,rm-3.6)],.92,.96,1,undefined,x); const s0=P(m,lerp(ri,ro,.76)); S(O(s0[0],s0[1],2,undefined,6),.6,1.1,'#1d1f1e',undefined,x); const g0=lerp(a,b,.14), g1=lerp(a,b,.86); S([P(g0,ri-.3),P(g0,ri+.2),P(g1,ri+.2),P(g1,ri-.3)],.02,.5,hash2(i,5,7)<.2?'#c9a85e':'#1b1b19',undefined,x); } break; }
    case 'engshed': { S(R(0,0,w,d),0,.55); for(const i of [-1,1]) gable(i*w*.25,0,w*.51,d*1.01,.55,.84); for(const i of [-1,1]){ S(R(i*w*.25,0,w*.09,d*.8),.78,.96,1); } group(); for(let i=0;i<4;i++) S(R(-w*.36+i*w*.24,-d/2-.4,w*.15,1),0,.42,i===2?'#d9b76a':'#161716',undefined,{dull:1,plain:1}); group(); for(const i of [-1,1]) S(O(i*w*.25,d*.34,2.4,undefined,8),.7,1.12,'#2a2624'); break; }
    case 'sigbox': S(R(0,0,w*.82,d*.86),0,.5); S(R(0,0,w,d),.5,.54,1); S(R(0,0,w*.96,d*.96),.54,.76,2,undefined,{plain:1}); S(R(0,0,w*1.18,d*1.14),.76,.8,1); hip(0,0,w*1.18,d*1.14,.8,1,1,.3); break;
    case 'gantry': { const x={plain:1}, X=w*.46, Y=d*.4; for(const y of [Y,-Y]) for(const i of [-1,1]){ group(); S(R(i*X,y,1.6,1.6),0,.82,0,undefined,x); } group(); for(const i of [-1,1]) S(R(i*X,0,1.8,d*.94),.03,.1,1,undefined,x); for(const i of [-1,1]) S(R(i*X,0,1.4,d*.8),.76,.82,0,undefined,x); for(const y of [Y*.5,-Y*.5]) S(R(0,y,w,1.7),.82,.92,0,undefined,x); const tx=w*(hash2(1,2,hashStr(it.id||'x'))-.5)*.6; S(R(tx,0,6,Y*1.5),.92,1.02,1,undefined,x); S(R(tx,-Y*.2,3.2,3.4),.66,.8,2,undefined,x); mass.nudge=-20; group(); S(R(tx,0,2.6,12.2),.46,.57,'#7c4a3c',undefined,{dull:1,plain:1}); mass.nudge=-21; break; }
    case 'flood': S(R(0,0,1.1,1.1),0,.92,0,R(0,0,.7,.7),{plain:1}); S(R(0,0,w,1.2),.92,.99,1); S(R(0,-.7,w*.9,.6),.93,.98,2); S(R(0,.7,w*.9,.6),.93,.98,2); break;
    case 'trucks': { const x={dull:1,plain:1}, n=Math.max(1,Math.round(w/4.4)), sd=hashStr(it.id||'x'), C=[it.c||FORMS.trucks.c,it.c2||FORMS.trucks.c2,'#3f5563','#5d5a45','#8a5a35','#a39a80']; for(let i=0;i<n;i++){ if(hash2(i,1,sd)<.16) continue; const X=-w/2+w*(i+.5)/n, c=C[Math.floor(hash2(i,2,sd)*C.length)]; group(); S(R(X,d*.12,2.6,d*.72),.22,1,c,undefined,x); if(hash2(i,3,sd)<.72){ S(R(X,-d*.36,2.4,d*.15),.1,.82,C[Math.floor(hash2(i,4,sd)*C.length)],undefined,x); S(R(X,-d*.41,2.1,.5),.5,.78,'#28343a',undefined,x); } } break; }
    case 'terminal': terminalForm({F,S,R,O,group,mass:()=>mass,w,d,H,art,it}); break;
    case 'concourse': concourseForm({S,R,group,w,d,art,it}); break;
    case 'atc': towerForm({S,R,O,group,w,d,H,art,it}); break;
    case 'hangar': hangarForm({F,S,R,O,group,w,d,H,art,it}); break;
    case 'garage': for(let i=0;i<4;i++){ S(R(0,0,w*.97,d*.96),i*.23,i*.23+.13,1,undefined,{plain:1}); S(R(0,0,w,d),i*.23+.13,i*.23+.23,0,undefined,i<3?{plain:1}:{plain:1,deck:{w,d,at:put}}); } S(R(w*.38,d*.3,9,9),.92,1,0,undefined,{plain:1}); break;
    case 'twist': case 'network': case 'press': case 'commons': case 'bunker': case 'tong': case 'labs': case 'ringhq': case 'vaude': case 'vaudegym': case 'gym': case 'pub': case 'cafe': case 'trattoria': case 'club': case 'funeral': case 'laundry': case 'pawn': landmarkForm(boxed()); break;
    case 'elemcity': case 'midcity': case 'highcity': case 'elemsub': case 'midsub': case 'highsub': case 'library': case 'museum': case 'postoffice': case 'bank': case 'market': case 'fishmarket': civicForm(boxed()); break;
    case 'seacathedral': case 'quaychurch': case 'whitechurch': case 'brickchurch': case 'fieldchurch': case 'modchurch': case 'bigchurch': case 'onionchurch': case 'synagogue': case 'mosque': case 'storechapel': faithForm(boxed()); break;
    case 'deadtheater': case 'oldsubway': case 'tankhideout': case 'secretlab': case 'cliffhouse': case 'bosscompound': case 'herohangar': case 'funhouse': case 'searchlight': case 'smugglers': case 'chemworks': case 'gargoyle': noirForm(boxed()); break;
    case 'asylum': case 'fightclub': case 'wreck': case 'waxworks': case 'cityhosp': case 'morgue': case 'radiodeco': case 'gumshoe': case 'newsstand': case 'subcontrol': case 'chopshop': case 'crimescene': case 'toylair': case 'icelair': case 'vinehouse': case 'rocketpad': case 'herostatue': case 'lodge': case 'busterminal': case 'embassy': case 'goldvault': case 'mausoleum': case 'clocklair': case 'airshipdock': case 'subpen': case 'stormengine': case 'outfall': case 'records': case 'pumphouse': case 'impound': case 'cityhall': case 'starprison': case 'planetarium': case 'aquarium': case 'hauntedhouse': case 'skullrock': case 'saucer': case 'giantrobot': case 'bailbonds': case 'soupkitchen': case 'customs': case 'phonexch': case 'baths': case 'backroom': case 'armory': case 'airwreck': case 'octopus': case 'portal': case 'meteor': case 'volcano': shadowForm(boxed()); break;
    case 'hotel': case 'motel': case 'glassworks': case 'brickworks': case 'minehead': case 'quarry': case 'candyworks': case 'paintworks': case 'tireworks': case 'carplant': case 'planeworks': case 'lumberyard': case 'incinerator': case 'watchworks': case 'pierhouse': case 'ferryhouse': case 'drydock': case 'shipyard': case 'busgarage': case 'cabgarage': case 'crossdock': case 'marina': case 'coastguard': case 'trambarn': case 'rocklight': case 'seaplanes': case 'depart': case 'strip': case 'grocer': case 'factory': case 'mill': case 'depot': case 'store': case 'diner': case 'pump': case 'burger': case 'dealer': case 'autoshop': case 'bowl': case 'boiler': case 'silos': case 'lockers': case 'water': case 'furnace': case 'brewery': case 'slaughter': case 'printworks': case 'bottling': case 'foundry': case 'sawmill': case 'cannery': case 'breadworks': case 'drugstore': case 'butcher': case 'barber': case 'toystore': case 'jeweler': case 'bookshop': case 'musicshop': case 'florist': case 'donutshop': case 'hatter': case 'cobbler': case 'optician': case 'refinery': case 'grainelev': case 'icehouse': case 'distillery': case 'cementworks': case 'carbreakers': case 'flophouse': case 'cabins': case 'chemplant': case 'garment': case 'derrick': case 'truckstop': tradeForm(boxed()); break;
    case 'bigtop': case 'sideshow': case 'circuswagons': case 'menagerie': case 'circushall': case 'fairgate': case 'midway': case 'helter': case 'swings': case 'teacups': case 'fortune': case 'clownhouse': case 'ferris': case 'coaster': case 'loopcoaster': case 'carousel': case 'droptower': case 'flume': case 'ghosttrain': case 'bumpers': case 'swingship': case 'fairycastle': case 'planks': case 'boardarcade': case 'snackrow': case 'pierhall': case 'minigolf': fairForm(boxed()); break;
    case 'grandopera': case 'opera': case 'musichall': case 'moviepalace': case 'jazzclub': case 'casino': case 'roofhotel': case 'concerthall': case 'bandshell': case 'amphitheater': case 'recordtower': case 'magictheater': case 'burlesque': case 'poolhall': case 'comedyclub': case 'showboat': stageForm(boxed()); break;
    case 'brownrow': case 'paintedrow': case 'dumbbell': case 'courttenement': case 'cornerflat': case 'courtflats': case 'grandflats': case 'moderne': case 'sro': case 'balconies': case 'condemned': case 'gardenflats': case 'trailers': case 'shanty': case 'penthouse': case 'mews': dwellForm(boxed()); break;
    case 'grandopera': case 'opera': case 'musichall': case 'moviepalace': case 'jazzclub': case 'casino': case 'roofhotel': case 'concerthall': case 'bandshell': case 'amphitheater': case 'recordtower': case 'magictheater': case 'burlesque': case 'poolhall': case 'comedyclub': case 'showboat': case 'millcabaret': case 'pianobar': case 'rollerrink': case 'icerink': case 'tikibar': case 'filmstudio': case 'speakeasy': case 'racetrack': case 'rockclub': case 'ballroom': case 'puppettheater': case 'chessclub': case 'karaoke': case 'bingohall': case 'wrestling': case 'dogtrack': case 'videoarcade': case 'weddingchapel': case 'radiotheater': case 'fortuneparlor': stageForm(boxed()); break;
    case 'conservatory': case 'bigfountain': case 'triumph': case 'horseman': case 'hedgemaze': case 'boathouse': case 'yachtclub': case 'liner': case 'fishharbor': case 'lido': case 'playpark': case 'warmemorial': case 'windmill': case 'farmyard': case 'gravegate': case 'zoogarden': parkForm(boxed()); break;
    case 'grandopera': case 'opera': case 'musichall': case 'moviepalace': case 'jazzclub': case 'casino': case 'roofhotel': case 'concerthall': case 'bandshell': case 'amphitheater': case 'recordtower': case 'magictheater': case 'burlesque': case 'poolhall': case 'comedyclub': case 'showboat': case 'millcabaret': case 'pianobar': case 'rollerrink': case 'icerink': case 'tikibar': case 'filmstudio': case 'speakeasy': case 'racetrack': case 'rockclub': case 'ballroom': stageForm(boxed()); break;
    case 'step': case 'spire': case 'glass': case 'twin': case 'cross': case 'decoround': case 'sunburst': case 'coppertop': case 'banktower': case 'postmodern': case 'blackglass': case 'brutal': case 'corncob': case 'setglass': case 'braced': case 'pyramid': case 'twincorp': case 'needle': case 'rising': case 'stalled': case 'projects': case 'exchange': skylineForm(boxed()); break;
    case 'pizzeria': case 'deli': case 'steaks': case 'hotdog': case 'automat': case 'pancakes': case 'friedchicken': case 'soulfood': case 'smokehouse': case 'crabhouse': case 'taqueria': case 'jerk': case 'cuban': case 'rotisserie': case 'takeout': case 'noodlehouse': case 'koreanbbq': case 'phohouse': case 'kebab': case 'taverna': case 'ethiopian': case 'pierogi': case 'trucklot': case 'steakhouse': case 'brasserie': case 'finedining': case 'oyster': case 'sushi': case 'dimsum': case 'thai': case 'indian': case 'meze': case 'tapas': case 'tearoom': case 'beerhall': case 'greenhouse': case 'foodhall': case 'revolving': foodForm(boxed()); break;
    case 'redwindows': case 'madamhouse': case 'girlsclub': case 'peepshow': case 'xxxcinema': case 'adultbooks': case 'hourhotel': case 'lovehotel': case 'massage': case 'lingerie': case 'tattoo': case 'dragclub': case 'dungeon': case 'dancehall': case 'champagne': case 'lanternlane': case 'redgate': case 'vicepost': case 'streetclinic': redForm(boxed()); break;
    case 'jet': jetForm({S,R,O,group,w,d,it}); break;
    case 'runway': case 'taxi': { const x={dull:1,plain:1}, rw=it.bf==='runway', L=Math.max(w,d), T=Math.min(w,d), q=(x0,y0,a,b)=>w>=d?R(x0,y0,a,b):R(y0,x0,b,a); S(R(0,0,w,d),0,1,0,undefined,x); const m=(x0,y0,a,b)=>S(q(x0,y0,a,b),1,1,1,undefined,x);
      if(!rw){ m(0,0,L*.98,.9); break; } for(const i of [-1,1]){ m(0,i*T*.46,L*.99,.9); for(const j of [-1,1]) for(let n=0;n<4;n++) m(i*(L/2-34),j*T*(.08+n*.1),30,T*.045); m(i*(L/2-330),-T*.18,46,T*.12); m(i*(L/2-330),T*.18,46,T*.12); } const n=Math.floor((L-260)/60); for(let i=0;i<n;i++) m((i-(n-1)/2)*60,0,32,1.1); break; }
    case 'apron': { const c=F.c; S(it.p.map(q=>[(q[0]-c[0])*F.u[0]+(q[1]-c[1])*F.u[1],(q[0]-c[0])*F.v[0]+(q[1]-c[1])*F.v[1]]),0,1,0,undefined,{dull:1,plain:1}); break; }
    case 'union': unionStation({...{S,R,O,dome,art,w,d},group:b=>{ group(); mass.box=b; }}); break;
    default: S(R(0,0,w,d),0,1);
  }
  while(M_.some(m=>!m.length)) M_.splice(M_.findIndex(m=>!m.length),1);
  for(const m of M_){ let y=0,n=0; for(const q of m[0].b){ y+=q[1]; n++; } m.y=m.low?-1e9:y/n+(m.nudge||0); for(const q of m) if(!q.art&&area(q.b)<0){ q.b=[...q.b].reverse(); q.t=[...q.t].reverse(); if(Array.isArray(q.z1)) q.z1=[...q.z1].reverse(); } }
  r=M_.some(m=>m.box)?inOrder(M_,F,kit):M_.sort((a,b)=>a.y-b.y); _form.set(it,r); return r; }

/* parts that stand on plain boxes, [x0,y0,x1,y1] in the form's own metres, put in order from the back whichever way the form is turned */
function inOrder(L,F,soft){ const after=(a,b)=>{ const [p,q]=[a.box,b.box]; for(const s of soft?[0,.35]:[0]){ let w=0, l=0; for(const i of [1,0]){ const n=(i?F.v:F.u)[1], e=.01+s*Math.min(p[i+2]-p[i],q[i+2]-q[i]), k=p[i]>=q[i+2]-e?n:q[i]>=p[i+2]-e?-n:0; if(k&&!soft) return k>0; if(k>0) w=1; if(k<0) l=1; } if(w||l) return !!w&&!l; } return !!soft&&L.indexOf(a)>L.indexOf(b); }, left=[...L], out=[]; while(left.length){ const i=Math.max(0,left.findIndex(a=>!left.some(b=>b!==a&&after(a,b)))); out.push(...left.splice(i,1)); } return out; }

/* Landmarks are drawn taller than the blocks around them, the lowest ones most. */
const liftOf=h=>(h<=60?h*.55:33+(h-60)*.24)/Math.max(h,1);
const _rgb={}, rgbOf=c=>_rgb[c]||(_rgb[c]=/^#[0-9a-f]{6}$/i.test(c)?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):/^rgb\(/.test(c)?c.match(/\d+/g).map(Number):[100,95,88]);
/* o: {X, Y, s, up: 0 to 1, c, c2} */
function drawForm(g,it,o){ const F=FORMS[it.bf]||{}, s=o.s, k=liftOf(it.h||20)*(o.up??1)*s, E=PLAINLY[it.bf]?everydayLook(it):null, main=rgbOf(o.c||(E?E.wall:it.c||F.c||INK.placeRoof)), trim=rgbOf(o.c2||(E?E.trim:it.c2||F.c2||'#54504a')), sd=hashStr(it.rl&&it.rl.as||it.id||'x');
  const fill=(c,b)=>`rgb(${c.map((v,i)=>Math.round(clamp([10,12,13][i]+(v-10)*b,0,255))).join()})`;
  for(const mass of solidsOf(it)) for(const q of mass){ if(q.art){ drawArt(g,q,o,k,fill); continue; } const n=q.b.length, lit=q.m===2, col=q.m===0?main:q.m===1?trim:lit?rgbOf('#e9d9a0'):rgbOf(q.m), z=i=>Array.isArray(q.z1)?q.z1[i]:q.z1, B=q.b.map(p=>[o.X(p[0]),o.Y(p[1])-q.z0*k]), T=q.t.map((p,i)=>[o.X(p[0]),o.Y(p[1])-z(i)*k]);
    const wide=Math.max(...B.map(p=>p[0]))-Math.min(...B.map(p=>p[0])); if(wide<.35) continue; const edge=wide>9&&!lit&&!q.dull;
    const order=q.pit?[...Array(n).keys()].sort((a,b)=>q.b[a][1]-q.b[b][1]):null;
    if(!q.sheet) for(let e=0;e<n;e++){ const i=order?order[e]:e, j=(i+1)%n, P=[B[i],B[j],T[j],T[i]]; let a=0; for(let t=0,u=3;t<4;u=t++) a+=P[u][0]*P[t][1]-P[t][0]*P[u][1]; if(a<=.02) continue; // this side faces away
      const p0=q.b[i],p1=q.b[j],r0=q.t[i],r1_=q.t[j], ex=p1[0]-p0[0],ey=p1[1]-p0[1], mx=(r0[0]+r1_[0]-p0[0]-p1[0])/2,my=(r0[1]+r1_[1]-p0[1]-p1[1])/2,mz=(z(i)+z(j))/2-q.z0; let nx=ey*mz,ny=-ex*mz,nz=ex*my-ey*mx; if(nz<0){ nx=-nx; ny=-ny; nz=-nz; } if(Math.abs(nz)<1e-6){ nx=ey; ny=-ex; } const l=Math.hypot(nx,ny,nz)||1, light=clamp((nx*-.62+ny*-.2+nz*.75)/l,-1,1), b=lit||q.glow?1:.36+.5*Math.max(0,light)+.1*(light<0?light:0)+(nz/l<.2&&nx<0?.12:0);
      g.beginPath(); P.forEach((c,t)=>t?g.lineTo(c[0],c[1]):g.moveTo(c[0],c[1])); g.closePath(); if(q.sheen) g.globalAlpha=.86; if(q.glass) g.globalAlpha=q.glass; if(q.lattice){ g.fillStyle=fill(col,.9); g.globalAlpha=.75; } else g.fillStyle=fill(col,b); g.fill(); g.globalAlpha=1; if(edge&&n<10){ g.strokeStyle='rgba(8,10,11,.55)'; g.lineWidth=.7; g.stroke(); }
      if(q.ribs&&s>.5){ const [m,c,lw]=q.ribs, e=Math.hypot(ex,ey); if(e>=Math.max(...q.b.map((p,t)=>dist(p,q.b[(t+1)%n])))-.1){ g.strokeStyle=c; g.lineWidth=Math.max(.5,lw*s); g.beginPath(); for(let t=0;t<=m;t++){ const f=t/m; g.moveTo(lerp(B[i][0],B[j][0],f),lerp(B[i][1],B[j][1],f)); g.lineTo(lerp(T[i][0],T[j][0],f),lerp(T[i][1],T[j][1],f)); } g.stroke(); } }
      const up=nz/l<.12&&!q.pit&&!lit&&!q.dull&&!q.lattice, wl=Math.hypot(B[j][0]-B[i][0],B[j][1]-B[i][1]), wh=mz*k;
      if(up&&q.face===2&&wl>5) stationClock(g,B[i],B[j],T[i],T[j],Math.min(wh*.46,wl*.46),o.lines); else if(up&&q.face&&wl>5){ const x=(B[i][0]+B[j][0]+T[i][0]+T[j][0])/4,y=(B[i][1]+B[j][1]+T[i][1]+T[j][1])/4,r=Math.min(wh,wl)*.4,c=(B[j][0]-B[i][0])/wl; g.save(); g.transform(c,(B[j][1]-B[i][1])/wl,0,1,x,y); g.beginPath(); g.arc(0,0,r,0,7); g.fillStyle='#e9d9a0'; g.fill(); g.strokeStyle='#15181a'; g.lineWidth=Math.max(.6,r*.14); g.beginPath(); g.moveTo(0,-r*.7); g.lineTo(0,0); g.lineTo(r*.5,r*.2); g.stroke(); g.restore(); }
      else if(up&&!it.dk&&n<10&&q.m!==1&&!q.plain&&wl>12&&wh>6&&mz>6){ const cols=clamp(Math.floor(wl/clamp(3.4*s,4,12)),1,22), rows=clamp(Math.floor(mz/4),1,Math.max(1,Math.floor(wh/3.6))), vx=(B[j][0]-B[i][0])/cols, vy=(B[j][1]-B[i][1])/cols, tx=(T[i][0]-B[i][0])/rows, ty=(T[i][1]-B[i][1])/rows; g.beginPath(); for(let a=0;a<rows;a++) for(let c=0;c<cols;c++) if(hash2(c+i*31,a+Math.round(q.z0),sd)<.26){ const u=c+.28,v=a+.25,x=B[i][0]+vx*u+tx*v,y=B[i][1]+vy*u+ty*v; g.moveTo(x,y); g.lineTo(x+vx*.44,y+vy*.44); g.lineTo(x+vx*.44+tx*.5,y+vy*.44+ty*.5); g.lineTo(x+tx*.5,y+ty*.5); g.closePath(); } g.fillStyle=INK.lit; g.globalAlpha=.8; g.fill(); g.globalAlpha=1; } }
    if(!q.open&&Math.abs(area(q.t))>.6){ g.beginPath(); T.forEach((c,t)=>t?g.lineTo(c[0],c[1]):g.moveTo(c[0],c[1])); g.closePath(); g.fillStyle=q.pit?q.pit:q.lamp?'#e9d9a0':fill(col,lit?1:.95); g.fill(); if(edge&&!q.pit){ g.strokeStyle=n<10?'rgba(8,10,11,.6)':'rgba(8,10,11,.35)'; g.lineWidth=.8; g.stroke(); } if(q.pit&&wide>40){ const f=to_(T,.72); g.beginPath(); f.forEach((c,t)=>t?g.lineTo(c[0],c[1]):g.moveTo(c[0],c[1])); g.closePath(); g.strokeStyle='rgba(230,226,214,.5)'; g.lineWidth=1; g.stroke(); } }
    if(q.deck) drawDeck(g,it,q.deck,o,q.z1*k);
  } }
/* sheet: only its upper side is drawn. For art, line: a stroke that wide in metres; open: leave its ends apart; band: which share of the line colors it takes, [from, to] */
function drawArt(g,q,o,k,fill){ if(q.ny<.03) return; if(q.many){ drawMany(g,q,o,k); return; } const s=o.s, P=q.art.map(([p,z])=>[o.X(p[0]),o.Y(p[1])-z*k]); if(q.line&&s*q.line<.18) return; let c=q.c; if(q.nth!==undefined){ const L=o.lines||[]; if(q.nth>=L.length) return; c=L[q.nth]; }
  g.beginPath(); P.forEach((c,i)=>i?g.lineTo(c[0],c[1]):g.moveTo(c[0],c[1])); if(!q.open) g.closePath(); g.save(); g.globalAlpha=q.a??1; if(q.line){ g.strokeStyle=c; g.lineCap='butt'; g.lineWidth=Math.max(.5,q.line*s); g.stroke(); } else { g.fillStyle=c; g.fill(); } g.restore(); }
/* many: pictures that share a look, drawn as one. min: the scale below which they are left out */
function drawMany(g,q,o,k){ const s=o.s; if(s<(q.min||0)||q.line&&s*q.line<.18) return; g.beginPath(); for(const P of q.many){ for(let i=0;i<P.length;i++){ const [p,z]=P[i], x=o.X(p[0]), y=o.Y(p[1])-z*k; if(i) g.lineTo(x,y); else g.moveTo(x,y); } if(!q.open) g.closePath(); } if(q.line){ g.strokeStyle=q.c; g.lineCap='butt'; g.lineWidth=Math.max(.5,q.line*s); g.stroke(); } else { g.fillStyle=q.c; g.fill(); } }
/* a great clock whose rim is shared out among the lines that meet below it */
function stationClock(g,a,b,c,d,r,lines){ const x=(a[0]+b[0]+c[0]+d[0])/4, y=(a[1]+b[1]+c[1]+d[1])/4, l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, L=lines&&lines.length?lines:['#c2a35a'], ring=(r,c,w,from=0,to=7)=>{ g.beginPath(); g.arc(0,0,r,from,to); g.strokeStyle=c; g.lineWidth=w; g.stroke(); };
  g.save(); g.transform((b[0]-a[0])/l,(b[1]-a[1])/l,0,1,x,y); const G=g.createRadialGradient(0,0,r*.5,0,0,r*1.7); G.addColorStop(0,'rgba(240,215,140,.42)'); G.addColorStop(1,'rgba(240,215,140,0)'); g.fillStyle=G; g.beginPath(); g.arc(0,0,r*1.7,0,7); g.fill();
  g.beginPath(); g.arc(0,0,r,0,7); g.fillStyle='#14181a'; g.fill(); g.lineCap='butt'; L.forEach((c,i)=>ring(r*.87,c,r*.2,-Math.PI/2+i*2*Math.PI/L.length+(L.length>1?.05:0),-Math.PI/2+(i+1)*2*Math.PI/L.length-(L.length>1?.05:0)));
  g.beginPath(); g.arc(0,0,r*.72,0,7); g.fillStyle='#f0e2b4'; g.fill(); g.strokeStyle='#2a2620'; g.beginPath(); for(let i=0;i<12;i++){ const t=i*Math.PI/6, e=i%3?.6:.5; g.moveTo(Math.cos(t)*r*e,Math.sin(t)*r*e); g.lineTo(Math.cos(t)*r*.68,Math.sin(t)*r*.68); } g.lineWidth=Math.max(.4,r*.05); if(r>5) g.stroke();
  g.beginPath(); g.moveTo(-r*.08,r*.12); g.lineTo(r*.34,-r*.5); g.lineWidth=Math.max(.7,r*.075); g.moveTo(r*.1,r*.05); g.lineTo(-r*.36,-r*.2); g.lineCap='round'; g.stroke(); g.beginPath(); g.arc(0,0,r*.08,0,7); g.fillStyle='#2a2620'; g.fill(); g.restore(); }

/* A great junction: a glass shed over the tracks, crossed by a second one, with the clock tower where they meet
   and a forecourt before it. Laid out on 108 by 188 metres, and stretched to fit. Lines run in at the front and out at the back. */
function unionStation(T){ const {w,d}=T, a=w/108, b=d/188, FC=14, stone='#a3977a', pave='#4a4a43', dark='#0b0f10', glow='#e3bf73', iron='#1c2426', brass='#b99a4a', bars='rgba(20,28,30,.8)';
  const Q=(x,y,p,q)=>T.R(x*a,(y+FC)*b,p*a,q*b), O=(x,y,r,n=8)=>T.O(x*a,(y+FC)*b,r*a,r*b,n), S=T.S, both=[-1,1], group=(x0,y0,x1,y1)=>T.group([x0*a,(y0+FC)*b,x1*a,(y1+FC)*b]), trim=(p,z0,z1)=>S(p,z0,z1,stone,undefined,{dull:1});
  /* a picture on a wall: x along it as seen from outside, at metres from the middle of the building */
  const art=(side,at,P,look)=>T.art(side,side===0?(at-FC)*b:side===2?(at+FC)*b:at*a,P.map(([x,z])=>[side===0||side===2?x*a:(x+(side===1?FC:-FC))*b,z]),look), block=(x,y,p,q,z0,z1)=>{ S(Q(x,y,p,q),z0,z1); trim(Q(x,y,p+1.6,q+1.6),z1,z1+.013); };
  /* a barrel vault, in strips, along the tracks or across them */
  const vault=(x,y,wide,long,z0,z1,m,look,across)=>{ const n=7, f=i=>Math.max(.4,Math.cos(i*Math.PI/2/n)*wide), h=i=>z0+(z1-z0)*Math.sin(i*Math.PI/2/n), q=k=>across?Q(x,y,long,k):Q(x,y,k,long); for(let i=0;i<n;i++) S(q(f(i)),h(i),h(i+1),m,q(f(i+1)),{plain:1,open:i<n-1,...look}); };
  const arc=(r,z0,z1,n=16,x=0)=>Array.from({length:n+1},(_,i)=>{ const t=i*Math.PI/n; return [x+Math.cos(t)*r,z0+(z1-z0)*Math.sin(t)]; }), door=(x,r,z)=>[[x-r,0],[x+r,0],...arc(r,z*.7,z,8,x)];
  /* the fan of lit glass that closes a vault */
  const fan=(side,at,r,z0,z1)=>{ art(side,at,arc(r,z0,z1),{c:glow}); art(side,at,arc(r*.34,z0,lerp(z0,z1,.34)),{c:'#f0dca0'}); for(const f of [.34,.68]) art(side,at,arc(r*f,z0,lerp(z0,z1,f)),{c:iron,line:.55,open:1}); for(let i=1;i<10;i++){ const t=i*Math.PI/10, p=f=>[Math.cos(t)*r*f,lerp(z0,z1,f*Math.sin(t))]; art(side,at,[p(.34),p(1)],{c:iron,line:.45,open:1}); } art(side,at,arc(r,z0,z1),{c:brass,line:1.1}); };
  const ways=(side,at)=>{ for(const x of [-15,0,15]){ art(side,at,door(x,6.4,.12),{c:brass}); art(side,at+.1,door(x,5.5,.111),{c:dark}); } };
  for(const e of both){
    // the glass shed over the platforms
    group(-27,e>0?19:-78,27,e>0?80:-19); vault(0,e*49,54,60,.125,.33,'#7f9a9c',{glass:.58,ribs:[12,bars,.5]}); S(Q(0,e*49,3.4,60),.326,.342,1); if(e>0){ fan(2,79.2,25,.13,.325); art(2,79.2,[[-27,0],[27,0],[27,.13],[-27,.13]],{c:stone}); ways(2,79.3); }
    for(const i of both){ // offices either side of it, and a domed pavilion at each corner
      group(i>0?27:-54,e>0?19:-54,i>0?54:-27,e>0?54:-19); block(i*40.5,e*36.5,26,35,0,.125); S(Q(i*40.5,e*36.5,19,29),.138,.165); S(Q(i*40.5,e*36.5,20,30),.165,.171,1); S(Q(i*40.5,e*36.5,7,23),.171,.193,'#d8b56c',Q(i*40.5,e*36.5,.4,19),{ribs:[6,bars,.4]});
      group(i>0?27:-54,e>0?54:-80,i>0?54:-27,e>0?80:-54); block(i*41.5,e*67,24,25,0,.165); block(i*41.5,e*67,18,18,.178,.21); T.dome(i*41.5*a,(e*67+FC)*b,17*a,.223,.3,1,17*b); S(O(i*41.5,e*67,3),.297,.325,2); S(O(i*41.5,e*67,3.4),.325,.355,1,O(i*41.5,e*67,.3)); } }
  // the hall that crosses it, with a great window at either side
  group(-57,-19,57,19); S(Q(0,0,110,38),0,.15); trim(Q(0,0,111,39),.15,.16); vault(0,0,37,110,.16,.35,1,{ribs:[16,'rgba(12,18,18,.55)',.5]},1); for(const side of [1,3]){ fan(side,55.2,15.5,.165,.33); for(const x of [-10.5,0,10.5]) art(side,55.2,door(x,3.6,.125),{c:glow}); }
  for(const e of both) for(let i=0;i<4;i++) art(0,19.2,door(e*(23.5+i*8.6),2.7,.115),{c:i%3===1?'#8a7444':glow});
  // the clock tower, standing on the crossing. A ribbon of light for each line climbs it to the clock
  S(Q(0,0,40,40),.27,.37); trim(Q(0,0,42,42),.37,.38); for(const i of both) for(const j of [1,-1]) S(Q(i*17,j*17,5,5),.38,.43,stone,Q(i*17,j*17,.4,.4)); S(Q(0,0,33,33),.38,.41); S(Q(0,0,28,28),.41,.6,0,undefined,{plain:1});
  for(const side of [0,1,2,3]) for(let i=0;i<8;i++){ const x=(i-3.5)*2.9; art(side,14.1,[[x-.8,.41],[x+.8,.41],[x+.8,.6],[x-.8,.6]],{nth:i}); }
  for(const i of both) for(const j of [1,-1]) S(Q(i*13.4,j*13.4,3.4,3.4),.41,.6,stone,undefined,{plain:1}); trim(Q(0,0,34,34),.6,.612); S(Q(0,0,32,32),.612,.86,0,undefined,{face:2}); trim(Q(0,0,35,35),.86,.875); for(const i of both) for(const j of [1,-1]) S(Q(i*15,j*15,3.6,3.6),.875,.94,1,Q(i*15,j*15,.3,.3));
  S(Q(0,0,24,24),.875,.93,2,undefined,{plain:1}); for(const side of [0,1,2,3]) for(let i=0;i<6;i++){ const x=(i-2.5)*4.4; art(side,12.1,[[x-1,.875],[x+1,.875],[x+1,.93],[x-1,.93]],{c:'#5e5440'}); } trim(Q(0,0,26,26),.93,.942); S(Q(0,0,24,24),.942,1.05,1,Q(0,0,6,6)); S(Q(0,0,5,5),1.05,1.09,2); S(Q(0,0,6,6),1.09,1.22,1,Q(0,0,.3,.3));
  // the front: a stone arch, the fan window, and a way in for each pair of tracks
  group(-35,-86,35,-80); vault(0,-81,60,5,.125,.35,stone); S(Q(0,-81,60,5),0,.125,stone,undefined,{plain:1,open:1}); fan(0,83.6,24.5,.135,.32); ways(0,83.7);
  for(const e of both){ S(Q(e*31,-81,8,8),0,.27,stone,undefined,{plain:1}); trim(Q(e*31,-81,9.2,9.2),.27,.283); S(O(e*31,-81,5,10),.283,.32,2); S(O(e*31,-81,5.8,10),.32,.355,1,O(e*31,-81,.4,10)); }
  // the forecourt, left open where the tracks cross it
  for(const e of both){ group(e>0?24:-54,-108,e>0?54:-24,-86); S(Q(e*39,-97,30,22),0,.002,pave,undefined,{dull:1,plain:1}); S(Q(e*39,-97,26,18),.002,.003,'#575549',undefined,{dull:1,plain:1}); S(O(e*39,-97,11,14),.003,.012,stone,undefined,{dull:1}); S(O(e*39,-97,9,14),.012,.013,'#2f5560',undefined,{dull:1}); S(O(e*39,-97,2.4),.013,.05,stone,O(e*39,-97,1.2)); S(O(e*39,-97,2),.05,.062,2);
    for(const x of [27.5,50.5]) for(const y of [-90,-104]){ S(O(e*x,y,.5,6),.003,.045,iron,undefined,{dull:1}); S(O(e*x,y,1.6,6),.045,.056,2); } }
}
const to_=(p,k)=>{ const c=p.reduce((a,q)=>[a[0]+q[0]/p.length,a[1]+q[1]/p.length],[0,0]); return p.map(q=>[c[0]+(q[0]-c[0])*k,c[1]+(q[1]-c[1])*k]); };
/* a small picture of a shape, for the picker */
function formPicture(key,cv,w,h,more){ const F=FORMS[key], [a,b,t]=F.size, it={id:'pic',bf:key,p:boxAt([0,0],a,b,Math.PI-.42),h:t,...more}; const g=cv.getContext('2d'), r=cv.width/w; g.setTransform(r,0,0,r,0,0); g.clearRect(0,0,w,h); standPicture(g,it,w,h); }
/* one shaped building, as big as fits */
function standPicture(g,it,w,h){ let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; const k=liftOf(it.h||20)*1.5; for(const m of solidsOf(it)) for(const q of m) if(!q.art) for(const [P,z] of [[q.b,()=>q.z0],[q.t,i=>Array.isArray(q.z1)?q.z1[i]:q.z1]]) P.forEach((p,i)=>{ const y=p[1]-z(i)*k; x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,y);y1=Math.max(y1,y); });
  const s=Math.min((w-8)/(x1-x0),(h-8)/(y1-y0)); drawForm(g,it,{s,up:1.5,X:x=>(x-(x0+x1)/2)*s+w/2,Y:y=>(y-(y0+y1)/2)*s+h/2}); }

/* ---- police ----
   The headquarters: a stepped stone fortress with a searchlight on its roof. The station houses keep green lamps by the
   door and patrol cars in the yard: one of brick with a corner tower, one long and low from after the war. Left dark, the cars are gone. */
function policeForm({S,R,O,group,hip,w,d,H,art,it}){ const x={dull:1,plain:1}, p1={plain:1}, both=[-1,1], dead=!!it.dk, lit=dead?'#17181a':2, gold=dead?'#1b1e1f':'#d9c07a';
  const car=(X,Y,turn)=>{ if(dead) return; const Q=(u,v,a,b)=>turn?R(X+v,Y+u,b,a):R(X+u,Y+v,a,b); group(); S(Q(0,0,4.8,2),0,1/H,'#15191b',undefined,x); S(Q(-.1,0,2.4,1.8),1/H,1.6/H,'#d8d4c6',undefined,x); S(Q(-.1,-.5,.7,.7),1.6/H,1.9/H,'#d9402f',undefined,x); S(Q(-.1,.5,.7,.7),1.6/H,1.9/H,'#3f7fe0',undefined,x); };
  const mast=(X,Y,z0,z1,a=1.6)=>{ S(R(X,Y,a,a),z0,z1,'#8f9490',R(X,Y,.4,.4),{lattice:1}); S(O(X,Y,1.2,undefined,6),z1,z1+.02,dead?'#4a3a36':'#ff5a45',undefined,x); };
  const lamps=(X,Y,z)=>{ for(const i of both){ S(R(X+i*2.2,Y,.35,.35),0,z,'#2b3230',undefined,x); S(O(X+i*2.2,Y,1.3,undefined,8),z,z+.09,dead?'#2f3b36':'#58c98a',undefined,x); } };
  switch(it.bf){
    case 'policehq': { const strips=(a,b,z0,z1,n,c)=>{ for(const [side,at,L] of [[0,b/2,a],[1,a/2,b],[2,b/2,a],[3,a/2,b]]) for(let i=0;i<n;i++){ const u=(i-(n-1)/2)*L/(n+.6); art(side,at,[[u-L*.035,z0],[u+L*.035,z0],[u+L*.035,z1],[u-L*.035,z1]],{c}); } };
      S(R(0,0,w,d),0,.26,0,R(0,0,w*.97,d*.97),p1); strips(w*.985,d*.985,.06,.2,7,gold); S(R(0,0,w*.985,d*.985),.26,.28,1,undefined,x);
      for(const i of both) for(const j of both) S(R(i*w*.41,j*d*.41,w*.15,d*.15),.28,.4,0,R(i*w*.41,j*d*.41,w*.12,d*.12),p1);
      S(R(0,0,w*.7,d*.72),.28,.56,0,undefined,p1); strips(w*.7,d*.72,.31,.52,6,'#23282a'); S(R(0,0,w*.71,d*.73),.56,.575,1,undefined,x);
      S(R(0,0,w*.48,d*.52),.575,.86,0,undefined,p1); strips(w*.48,d*.52,.6,.83,4,gold); for(const i of both) for(const j of both) S(R(i*w*.22,j*d*.24,w*.07,d*.07),.575,.9,0,undefined,p1);
      S(R(0,0,w*.4,d*.44),.86,.93,1,undefined,p1); S(R(0,0,w*.33,d*.36),.93,.95,0,undefined,x); S(O(0,0,5.4),.95,.965,'#2b3032',undefined,x); S(O(0,0,3.8),.965,1,'#3c4447',undefined,x); if(!dead){ S(O(0,0,3.6),1,1.005,'#fff1c4',undefined,x);
      S(O(0,0,3.4),1.005,1.75,2,O(w*.1,-d*.1,17),{dull:1,plain:1,open:1,glass:.13}); S(O(0,0,2),1.005,1.75,2,O(w*.1,-d*.1,8),{dull:1,plain:1,open:1,glass:.12}); } break; }
    case 'precinct': { const bx=w*.1; S(R(bx,-d*.16,w*.8,d*.64),0,.05,'#8b8370',undefined,x); S(R(bx,-d*.16,w*.78,d*.62),.05,.52,0); S(R(bx,-d*.16,w*.81,d*.65),.52,.55,'#8b8370',undefined,x); hip(bx,-d*.16,w*.8,d*.64,.55,.74,1,.55); for(const i of both) S(R(bx+i*w*.2,-d*.02,1.4,1.4),.55,.84,0,undefined,x);
      group(); S(R(bx+w*.2,d*.32,w*.4,d*.34),0,.26,0,undefined,p1); S(R(bx+w*.2,d*.32,w*.4,d*.34),.26,.28,'#8b8370',undefined,x); for(const i of [-1,0,1]) art(2,d*.49,[[-(bx+w*.2+i*w*.12)-1.7,0],[-(bx+w*.2+i*w*.12)+1.7,0],[-(bx+w*.2+i*w*.12)+1.7,.17],[-(bx+w*.2+i*w*.12)-1.7,.17]],{c:'#2c4a60'});
      group(); const X=-w*.36,Y=-d*.32,r=w*.24; S(O(X,Y,r,undefined,8),0,.8,0,undefined,p1); S(O(X,Y,r*1.1,undefined,8),.8,.83,'#8b8370',undefined,x); S(O(X,Y,r*.96,undefined,8),.83,.93,lit,undefined,x); S(O(X,Y,r*1.16,undefined,8),.93,1.3,1,O(X,Y,.3,undefined,8),p1); S(R(X,Y,.3,.3),1.3,1.5,'#b9b4a4',undefined,x);
      group(); lamps(0,-d*.5-.6,.22); group(); lamps(-w*.36,d*.0+2,.22); car(-w*.3,d*.2,1); car(-w*.18,d*.2,1); car(-w*.42,d*.2,1); break; }
    case 'precinct2': { S(R(0,-d*.2,w,d*.52),0,.62,0,undefined,p1); for(const [z,c] of [[.12,'#26343c'],[.36,gold]]) S(R(0,-d*.2,w*1.004,d*.53),z,z+.12,c,undefined,x); S(R(0,-d*.2,w*1.02,d*.545),.54,.66,1,undefined,x); S(R(0,-d*.2,w*.96,d*.48),.66,.662,'#4a4c49',undefined,x); S(R(w*.3,-d*.2,w*.2,d*.26),.662,.86,0,undefined,p1); mast(w*.3,-d*.2,.86,2.1,1.8); S(O(w*.1,-d*.2,3,undefined,10),.72,.8,'#b9b4a4',O(w*.1,-d*.24,4,undefined,10),x);
      group(); S(R(0,d*.28,w,d*.42),0,.02,'#24282a',undefined,x); S(R(w*.36,d*.28,w*.28,d*.42),.02,.3,0,undefined,p1); S(R(w*.36,d*.28,w*.29,d*.43),.3,.33,1,undefined,x); for(let i=0;i<4;i++) car(-w*.42+i*w*.15,d*.3,1); group(); lamps(-w*.44,d*.5+.4,.26); break; }
  } }

/* ---- stadiums ----
   A bowl around a field: a lower ring of seats, a lit band of boxes, and an upper deck that hangs over it. For football the
   rim sweeps up along the sidelines and dips behind the end zones, with a spiral ramp at each corner; the other, for track
   and soccer, is an even oval. Laid out along the longer side, in metres of a stadium of the usual size. */
function bowlForm({S,R,group,mass,F,w,d,H,it}){ const foot=it.bf==='football', dead=!!it.dk, x={dull:1,plain:1}, both=[-1,1], long=w>=d, X=(long?w:d)/250, Y=(long?d:w)/206, P=(u,v)=>long?[u*X,v*Y]:[v*Y,u*X], poly=(l,z0,z1,m,o=x)=>S(l.map(q=>P(...q)),z0,z1,m,undefined,o), box=(u,v,a,b)=>[[u-a/2,v-b/2],[u+a/2,v-b/2],[u+a/2,v+b/2],[u-a/2,v+b/2]];
  const N=48, ring=(k,t)=>{ const e=foot?lerp(4.2,2.7,k):lerp(2.6,2.2,k), a=lerp(foot?68:78,foot?121:123,k), b=lerp(foot?38:47,foot?99:101,k), c=Math.cos(t), n=Math.sin(t), f=q=>Math.sign(q)*Math.abs(q)**(2/e); return [a*f(c),b*f(n)]; }, at=i=>i/N*2*Math.PI;
  const rim=t=>foot?.42+.56*Math.abs(Math.sin(t))**1.5:.86, sheet={...x,sheet:1}, hue=rgbOf(it.c2||FORMS[it.bf].c2), tint=k=>'#'+hue.map(v=>Math.round(clamp(v*k,0,255)).toString(16).padStart(2,'0')).join(''), seat=dead?['#3c3a35','#383631']:null, white=dead?'#77756a':'#cfcab8', turf=dead?['#39402f','#343b2b']:['#3f6a47','#45724d'], lit=dead?'#1b1e1f':'#e9d9a0', ink=dead?'#4f3a36':1;
  // the field
  mass().low=1; poly(Array.from({length:N},(_,i)=>ring(.03,at(i))),0,.004,foot?(dead?'#2f3529':'#355a3d'):(dead?'#4a3a33':'#7a4b3b'));
  if(foot){ const y=9.144, V=24.4; for(let i=0;i<12;i++){ const u=(i-5.5)*y, end=i===0||i===11; poly(box(u,0,y,V*2),.004,.006,end?ink:turf[i&1]); } for(let i=0;i<=10;i++) poly(box((i-5)*y,0,i===5?.9:.5,V*2),.006,.008,white); for(const v of both){ poly(box(0,v*V,110,.8),.006,.008,white); poly(box(v*54.9,0,.8,V*2+.8),.006,.008,white); for(let i=0;i<20;i++) poly(box((i-9.5)*4.572,v*3,.4,1.4),.006,.008,white); } poly(Array.from({length:18},(_,i)=>[Math.cos(i*Math.PI/9)*6.4,Math.sin(i*Math.PI/9)*6.4]),.008,.01,ink);
    for(const i of both){ poly(box(i*58,0,.7,.7),0,.07,'#d9b54a'); poly(box(i*58,0,.5,5.6),.07,.085,'#d9b54a'); for(const v of both) poly(box(i*58,v*2.8,.45,.45),.085,.25,'#d9b54a'); } }
  else { const oval=(a,b,z,m)=>poly(Array.from({length:36},(_,i)=>{ const t=i*Math.PI/18, f=q=>Math.sign(q)*Math.abs(q)**.8; return [a*f(Math.cos(t)),b*f(Math.sin(t))]; }),z,z+.002,m); for(const [i,m] of [[0,'#b9a088'],[1,dead?'#4a3a33':'#7a4b3b'],[4,'#b9a088'],[5,dead?'#4a3a33':'#7a4b3b'],[8,white],[9,turf[0]]]) oval(74-i*1.5,43-i*1.5,.004+i*.001,m);
    for(let i=0;i<8;i++) if(i&1) poly(box((i-3.5)*12,0,12,52),.014,.016,turf[1]); for(const v of both){ poly(box(0,v*26,97,.6),.016,.018,white); poly(box(v*48,0,.6,52),.016,.018,white); poly(box(v*41,0,.6,26),.016,.018,white); for(const e of both) poly(box(v*44.5,e*13,7,.6),.016,.018,white); } poly(box(0,0,.6,52),.016,.018,white); }
  // the stands, a slice at a time from the far side to the near
  const away=t=>{ const n=P(Math.cos(t),Math.sin(t)); return F.u[1]*n[0]+F.v[1]*n[1]<0; };
  for(let i=0;i<N;i++){ const a=at(i), b=at(i+1), m=(a+b)/2, za=rim(a), zb=rim(b), q=(k0,k1)=>[ring(k0,a),ring(k0,b),ring(k1,b),ring(k1,a)], far=away(m), aisle=i%2;
    const bank=(k0,k1,z0,za_,zb_,n,base)=>{ for(let r=0;r<n;r++){ const f=r/n, g=(r+1)/n; poly(q(lerp(k0,k1,f),lerp(k0,k1,g)),base,[lerp(z0,za_,f),lerp(z0,zb_,f),lerp(z0,zb_,g),lerp(z0,za_,g)],seat?seat[r&1]:tint((base>.1?1.12:.92)*(r&1?.88:1)*(1+(far?.1:-.08))),sheet); } if(aisle){ const e=a+(b-a)*.12; poly([ring(k0,a),ring(k0,e),ring(k1,e),ring(k1,a)],base,[z0,z0,lerp(za_,zb_,.12),za_],dead?'#4a4842':'#a39c88',sheet); } };
    const shell=()=>{ group(); mass().nudge=-1000; const O=[ring(.88,a),ring(.88,b),ring(.879,b),ring(.879,a)], T=[ring(1,a),ring(1,b),ring(.999,b),ring(.999,a)]; S(O.map(c=>P(...c)),0,[za,zb,zb,za],0,T.map(c=>P(...c)),{plain:1,dull:1}); for(const z of [.2,.34]) if(z<Math.min(za,zb)-.12) poly([ring(.89+z*.1,a),ring(.89+z*.1,b),ring(.889+z*.1,b),ring(.889+z*.1,a)],z,z+.035,dead?'#1b1e1f':i%4===1?'#c9b67c':'#2a2e2f'); };
    shell(); group(); poly(q(.03,.04),.004,.045,white); bank(.04,.42,.045,.2,.2,3,.004); poly(q(.42,.45),.2,.31,i%4===0||dead?'#23282a':lit); poly(q(.39,.42),.31,.35,white); bank(.41,.95,.35,za,zb,4,.33); poly(q(.945,1.005),Math.min(za,zb),[za+.02,zb+.02,zb+.02,za+.02],white,sheet);
    if(!foot&&Math.abs(Math.sin(m))>.55){ group(); mass().nudge=far?500:1500; poly(q(.6,1.01),1.02,[1.05,1.05,1.08,1.08],1); poly(q(.6,.615),1.05,1.055,white); } }
  // lights along the sidelines; ramps at the corners and a scoreboard behind each end zone
  if(foot){ for(const v of both) for(const u of [-54,-18,18,54]){ group(); mass().nudge=away(Math.atan2(v,u/99))?500:2500; poly(box(u,v*95,1.4,1.4),.8,1.02,'#5b6060'); poly(box(u,v*95,15,1.8),1.02,1.1,lit); poly(box(u,v*95.4,15.6,1.2),1.1,1.115,'#5b6060'); }
    for(const u of both){ group(); mass().nudge=away(u>0?0:Math.PI)?600:2400; poly(box(u*112,0,3,50),.4,.62,'#3a4042'); poly(box(u*112,0,4,54),.62,.92,'#1b2022'); poly(box(u*109.6,0,.9,48),.655,.885,dead?'#23282a':'#b9d0cf'); poly(box(u*109,-9,.5,22),.69,.85,dead?'#23282a':1); for(const v of both){ group(); mass().nudge=away(Math.atan2(v*82,u*101))?-1500:2000; const c=[u*101,v*82], disc=(r,z0,z1,m)=>poly(Array.from({length:16},(_,i)=>[c[0]+Math.cos(i*Math.PI/8)*r,c[1]+Math.sin(i*Math.PI/8)*r]),z0,z1,m,{plain:1,dull:1}); for(let i=0;i<5;i++){ disc(12.4,i*.13,i*.13+.075,'#262b2c'); disc(13.4,i*.13+.075,i*.13+.13,0); } disc(9.6,.65,.652,'#4a4d49'); disc(3.4,.652,.74,0); } } }
  else for(const u of both) for(const v of both){ group(); mass().nudge=away(Math.atan2(v*84,u*100))?-1500:2000; poly(box(u*100,v*84,1.8,1.8),0,1.35,'#6d6f6b'); poly(box(u*100,v*84,9,2.4),1.35,1.52,lit); } }

/* ---- the jail: four long cell blocks around a watch room, inside a wall ---- */
function jailForm({S,R,O,group,gable,mass,w,d,H,art,it}){ const x={dull:1,plain:1}, p1={plain:1}, both=[-1,1], dead=!!it.dk, lit=dead?'#17181a':2, t=2.2, stone='#7a7566', z=.3;
  S(R(0,0,w,d),0,.01,'#2f302d',undefined,x); mass().low=1; for(const i of both) for(const j of both) S(R(i*w*.29,j*d*.29,w*.24,d*.22),.01,.012,dead?'#30352b':'#3b3c37',undefined,x); 
  for(const i of both) for(const j of both){ const X=i*w*.29,Y=j*d*.29; S(R(X,Y,w*.15,.35),.012,.014,'#77756a',undefined,x); S(R(X,Y,.35,d*.16),.012,.014,'#77756a',undefined,x); }
  const wall=(X,Y,a,b)=>{ group(); S(R(X,Y,a,b),0,z,stone,undefined,x); S(R(X,Y,a+.5,b+.5),z,z+.025,'#8f8a78',undefined,x); };
  wall(0,d/2-t/2,w-6,t); for(const i of both){ wall(i*(w/2-t/2),0,t,d-6); wall(i*(w*.29),-d/2+t/2,w*.42-3,t); }
  // the gatehouse, facing the street
  group(); S(R(0,-d*.45,w*.17,d*.11),0,.5,0,undefined,p1); S(R(0,-d*.45,w*.18,d*.12),.5,.55,stone,undefined,x); S(R(0,-d*.45,w*.15,d*.08),.55,.552,'#3a3d3c',undefined,x); art(0,d*.505,[[-2.6,0],[2.6,0],[2.6,.28],[-2.6,.28]],{c:'#1b2022'}); for(const i of both) art(0,d*.505,[[i*4.4-.6,.3],[i*4.4+.6,.3],[i*4.4+.6,.42],[i*4.4-.6,.42]],{c:dead?'#17181a':'#e9d9a0'});
  // cell blocks: rows of slit windows under a long lantern
  const arm=(X,Y,a,b)=>{ group(); const along=a>b, L=along?a:b, W=along?b:a, zz=.74; S(R(X,Y,a,b),0,zz,0,undefined,p1); S(R(X,Y,a+.8,b+.8),zz,zz+.025,stone,undefined,x); gable(X,Y,a+.4,b+.4,zz+.025,zz+.2,1,along?'x':'y'); S(R(X,Y,along?a*.8:1.7,along?1.7:b*.8),zz+.12,zz+.25,dead?'#23282a':'#8fa3a5',undefined,x);
    const n=Math.max(3,Math.round(L/3.2)); for(const s of along?[0,2]:[1,3]) for(let r=0;r<3;r++) for(let i=0;i<n;i++){ const c=(i-(n-1)/2)*L/(n+.4), u=s===0?X+c:s===2?-(X+c):s===1?Y+c:-(Y+c), D=s===0?W/2-Y:s===2?W/2+Y:s===1?W/2+X:W/2-X, q=.12+r*.21; art(s,D,[[u-.42,q],[u+.42,q],[u+.42,q+.13],[u-.42,q+.13]],{c:!dead&&hash2(i+s*30,r,hashStr(it.id||'x')%997)<.3?'#d9c07a':'#15191b'}); } };
  const a=w*.33, b=d*.27, th=Math.min(w,d)*.2; arm(0,-d*.235,th,b); arm(-w*.265,0,a,th); arm(w*.265,0,a,th); arm(0,d*.27,th,d*.34);
  group(); const r=Math.min(w,d)*.36; S(O(0,0,r,undefined,8),0,.92,0,undefined,p1); S(O(0,0,r*1.06,undefined,8),.92,.96,stone,undefined,x); S(O(0,0,r*1.02,undefined,8),.96,1.2,1,O(0,0,r*.42,undefined,8),p1); S(O(0,0,r*.4,undefined,8),1.2,1.36,lit,undefined,x); S(O(0,0,r*.5,undefined,8),1.36,1.55,1,O(0,0,.4,undefined,8),x);
  for(const i of both) for(const j of both){ group(); const X=i*(w/2-1.8),Y=j*(d/2-1.8); S(O(X,Y,4.6,undefined,8),0,.52,stone,O(X,Y,4,undefined,8),x); S(O(X,Y,5.4,undefined,8),.52,.56,'#8f8a78',undefined,x); S(O(X,Y,4.2,undefined,8),.56,.68,lit,undefined,x); S(O(X,Y,6,undefined,8),.68,.84,1,O(X,Y,.4,undefined,8),x); } }

/* ---- the courthouse: up the steps, between the columns, under Justice and her scales ---- */
function courtForm({S,R,O,group,gable,dome,columns,w,d,H,art,it}){ const x={dull:1,plain:1}, p1={plain:1}, both=[-1,1], dead=!!it.dk, gold=dead?'#7a704f':'#c9a54a', pale='#b5ac92', win=dead?'#17181a':'#e0c987', b0=.1, top=.6, D=d*.62, Y0=d*.06, port=w*.44;
  S(R(0,Y0,w,D*1.1),0,b0,pale,undefined,p1); S(R(0,Y0,w*.94,D),b0,top,0,undefined,p1); S(R(0,Y0,w*.97,D*1.05),top,top+.05,pale,undefined,x); S(R(0,Y0,w*.9,D*.92),top+.05,top+.13,0,undefined,p1); S(R(0,Y0,w*.88,D*.88),top+.13,top+.132,'#55594f',undefined,x);
  for(const [s,L,E] of [[0,w*.94,D/2-Y0],[2,w*.94,D/2+Y0],[1,D,w*.47],[3,D,w*.47]]){ const n=Math.max(4,Math.round(L/5.2)); for(let i=0;i<n;i++){ const c=(i-(n-1)/2)*L/(n+.2)+(s===1?Y0:s===3?-Y0:0); if((s===0||s===2)&&Math.abs(c)<port*.5) continue; art(s,E,[[c-1.1,b0+.07],[c+1.1,b0+.07],[c+1.1,top-.1],[c-1.1,top-.1]],{c:hash2(i+s*20,3,hashStr(it.id||'x')%997)<.45?win:'#22282a'}); for(const e of both) art(s,E,[[c+e*2.3-.35,b0],[c+e*2.3+.35,b0],[c+e*2.3+.35,top],[c+e*2.3-.35,top]],{c:'#c2b99e'}); } }
  // the four low roofs behind the parapet, and the drum
  for(const i of both) gable(i*w*.3,Y0,w*.24,D*.74,top+.132,top+.26,1,'x'); const k=Math.min(w*.32,D*.78); S(O(0,Y0,k,undefined,20),top+.1,.92,0,undefined,p1); for(let i=0;i<14;i++){ const a=(i+.5)*Math.PI/7; S(O(Math.cos(a)*k*.52,Y0+Math.sin(a)*k*.52,1.3,undefined,6),top+.14,.91,pale,undefined,x); } S(O(0,Y0,k*1.12,undefined,20),.92,.96,pale,undefined,x); dome(0,Y0,k,.96,1.12); 
  // Justice, a sword in one hand and her scales in the other
  S(O(0,Y0,4.2,undefined,8),1.1,1.18,pale,undefined,x); S(O(0,Y0,2.8,undefined,8),1.18,1.42,gold,O(0,Y0,1.5,undefined,8),x); S(R(0,Y0,8.4,.9),1.37,1.4,gold,undefined,x); S(O(0,Y0,1.5,undefined,8),1.42,1.49,gold,undefined,x); S(R(4,Y0,.45,.45),1.37,1.66,'#d8d4c4',undefined,x); for(const e of both) S(O(-4+e*1.5,Y0,1.9,undefined,8),1.26,1.28,gold,undefined,x); S(R(-4,Y0,3.6,.4),1.37,1.39,gold,undefined,x); for(const e of both) S(R(-4+e*1.5,Y0,.2,.2),1.28,1.37,gold,undefined,x);
  // steps and a colonnade in front, a plainer one behind
  for(const [e,n,far] of [[-1,8,d*.5],[1,6,d*.44]]){ group(); const y1=Y0+e*D*.5, yy=e<0?-d*.36:d*.42, steps=e<0?6:3, dd=e<0?-d*.5:d*.5; for(let i=0;i<steps;i++){ const f=i/steps, ye=lerp(dd,yy,f); S(R(0,(ye+y1)/2,port*(1.24-f*.12),Math.abs(ye-y1)),b0*f,b0*(i+1)/steps,i&1?'#a69d85':pale,undefined,x); } columns(yy+(e<0?1.6:-1.6),port*.98,n,b0,top-.03); S(R(0,(yy+y1)/2,port*1.04,Math.abs(yy-y1)+1),top-.03,top+.05,pale,undefined,x); gable(0,(yy+y1)/2,port*1.06,Math.abs(yy-y1)+1.6,top+.05,top+.24,0); if(e<0) for(const i of both){ S(R(i*port*.68,-d*.43,3.4,d*.13),0,b0*1.15,pale,undefined,x); S(O(i*port*.68,-d*.475,2,undefined,8),b0*1.15,b0*2,'#5f7f73',undefined,x); } } }
