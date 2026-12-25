/* What each kind of almanac entry asks for. Every field is optional, and empty ones never show.
   A field is [key, label, kind, hint]: line (one line), long (Markdown), date (a birth or death, see born.js), or pick with its choices.
   Keys starting with @ are kept on the map itself, so there is one copy. Players read those once the person or faction isn't hidden. */
export const STATUS = [['', 'Alive and around'], ['missing', 'Missing'], ['jail', 'In custody'], ['away', 'Out of town'], ['dead', 'Dead']];
export const TYPES = [['crime', 'Crime'], ['family', 'Family or Dynasty'], ['gov', 'Government'], ['law', 'Police and Courts'], ['biz', 'Business'], ['press', 'Press'], ['union', 'Union'], ['people', 'Community'], ['hero', 'Heroes'], ['villain', 'Villains'], ['other', 'Other']];

export const CATS = {
  person: { one: 'Person', many: 'People', tabs: [
    ['profile', 'Profile', [
      ['@r', 'Role', 'line', 'Who they are in a few words'], ['@stt', 'Status', 'pick', STATUS], ['alias', 'Also Known As', 'line'], ['work', 'Vocation', 'line', 'What they do for a living'], ['base', 'Works At', 'line', 'Type [[ to link a place'], ['home', 'Lives At', 'line'], ['haunt', 'Often Found At', 'line']]],
    ['body', 'Physical', [
      ['born', 'Date of Birth', 'date'], ['died', 'Date of Death', 'date'], ['sex', 'Gender', 'line'], ['roots', 'Ethnicity or Origin', 'line'], ['size', 'Height and Build', 'line'], ['hair', 'Hair', 'line'], ['eyes', 'Eyes', 'line'], ['marks', 'Distinguishing Marks', 'line', 'Scars, tattoos, a limp'], ['dress', 'Clothing and Style', 'line'], ['looks', 'First Impression', 'long', 'What people notice when they walk in']]],
    ['play', 'At the Table', [
      ['voice', 'Voice and Manner', 'long', 'How to play them: a phrase, a habit, a tone'], ['wants', 'Wants', 'long'], ['fears', 'Fears', 'long'], ['offers', 'What They Can Offer', 'long', 'Information, favors, money, muscle'], ['skills', 'Skills and Powers', 'long']]],
    ['story', 'Story', [['past', 'Backstory', 'long'], ['now', 'What They’re Up To', 'long'], ['secret', 'Secrets', 'long']]],
    ['stats', 'Statblock']] },
  place: { one: 'Place', many: 'Places', tabs: [
    ['profile', 'Profile', [['line', 'In a Few Words', 'line'], ['type', 'Kind of Place', 'line'], ['owner', 'Owned or Run By', 'line', 'Type [[ to link a person or faction'], ['hours', 'When It’s Open', 'line'], ['looks', 'First Impression', 'long', 'What you see, hear and smell on the way in']]],
    ['play', 'At the Table', [['who', 'Who’s Here', 'long'], ['find', 'What Can Be Found', 'long'], ['guard', 'Security and Dangers', 'long'], ['ways', 'Ways In and Out', 'long']]],
    ['story', 'Story', [['past', 'History', 'long'], ['now', 'What’s Happening Here', 'long'], ['secret', 'Secrets', 'long']]]] },
  thing: { one: 'Thing', many: 'Things', tabs: [
    ['profile', 'Profile', [['line', 'In a Few Words', 'line'], ['type', 'Kind of Thing', 'line', 'Weapon, vehicle, document, evidence'], ['holder', 'Who Has It', 'line'], ['where', 'Where It Is', 'line'], ['looks', 'Appearance', 'long']]],
    ['play', 'At the Table', [['does', 'What It Does', 'long'], ['cost', 'Limits and Risks', 'long'], ['after', 'Who Wants It', 'long']]],
    ['story', 'Story', [['past', 'History', 'long'], ['secret', 'Secrets', 'long']]]] },
  faction: { one: 'Faction', many: 'Factions', tabs: [
    ['profile', 'Profile', [['line', 'In a Few Words', 'line'], ['@ft', 'Type', 'pick', TYPES], ['base', 'Headquarters', 'line', 'Type [[ to link a place'], ['face', 'Public Face', 'long', 'What everyone thinks they are']]],
    ['play', 'At the Table', [['wants', 'Goals', 'long'], ['ways', 'Methods', 'long'], ['means', 'Resources', 'long'], ['weak', 'Weak Points', 'long']]],
    ['ranks', 'Ranks'], ['kin', 'Family'],
    ['story', 'Story', [['past', 'History', 'long'], ['now', 'What They’re Up To', 'long'], ['secret', 'Secrets', 'long']]]] },
  lore: { one: 'Lore', many: 'Lore', tabs: [
    ['profile', 'Profile', [['line', 'In a Few Words', 'line'], ['type', 'Kind of Lore', 'line', 'Event, legend, law, custom'], ['when', 'When', 'line'], ['known', 'Who Knows', 'line'], ['tale', 'What People Believe', 'long'], ['secret', 'The Truth', 'long']]]] },
};
/* A player's character. The player fills this in as well as the GM, so nothing here is private from them. The stat block's place is
   taken by the character sheet, which uses the same layout (see stats.js) until there is an edition to build it for. */
const from = (tab, ...keys) => CATS.person.tabs.find(t => t[0] === tab)[2].filter(f => !keys.length || keys.includes(f[0]));
export const HERO = [
  ['profile', 'Profile', [...from('profile'), ['@pn', 'What Everyone Knows', 'long', 'What the rest of the party, or anyone in the city, might know']]],
  ['body', 'Physical', from('body')],
  ['sheet', 'Character Sheet'],
  ['story', 'Story', [['past', 'Backstory', 'long'], ['wants', 'Goals', 'long'], ['fears', 'Fears and Complications', 'long'], ['folk', 'People Who Matter', 'long'], ['now', 'What They’re Up To', 'long']]],
  ['mine', 'Player Notes', [['mine', 'Player Notes', 'long', 'Session notes, plans, things to remember']]],
];
export const COMMON = [['ties', 'Ties'], ['notes', 'Notes'], ['players', 'Players See']];
export const tabsOf = e => e.hero ? HERO : CATS[e.cat].tabs;
export const fieldsOf = e => tabsOf(e).flatMap(t => t[2] || []);
/* What the GM wrote about somebody before they became a player's character, and didn't hand over. Only the GM sees it. */
export const leftOver = e => e.hero ? CATS.person.tabs.flatMap(t => t[2] || []).filter(f => f[0][0] !== '@' && e.page?.f?.[f[0]]).map(f => [f, e.page.f[f[0]]]) : [];
/* Where an imported note goes, judged by the folder it was in. */
export const catFrom = folder => { const t = folder.toLowerCase(); return /\b(people|persons?|npcs?|characters?|cast|villains?|heroes)\b/.test(t) ? 'person' : /\b(places?|locations?|districts?|neighbou?rhoods?|buildings?)\b/.test(t) ? 'place' : /\b(factions?|organi[sz]ations?|groups?|gangs?|families|companies)\b/.test(t) ? 'faction' : /\b(things?|items?|objects?|artifacts?|gear|equipment|vehicles?)\b/.test(t) ? 'thing' : 'lore'; };
