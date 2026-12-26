/* The players' map. Anyone can open it, so it asks the database only for the
   public copy and never signs in. */
import { published } from '../../js/published.js?v=20261226185726';

const say = t => { document.getElementById('opening').textContent = t; };
try {
  const map = await published();
  if (!map) say('There is no map here yet.');
  else {
    window.PLAYERMAP = map;
    document.title = map.meta.name;
    document.body.classList.add('viewer');
    await window.startApp();
    document.getElementById('opening').remove();
  }
} catch (e) {
  console.error(e);
  say(e.status === 429 ? 'Too many visitors today. Try again tomorrow.' : "Couldn't open the map. Reload the page to try again.");
}
