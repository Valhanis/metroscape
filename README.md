# Metroscape

A hand-built city mapper and campaign hub. A personal hobby project.

This repository holds only the app's code. No campaign material belongs here.

- `app/`: the map itself. `edit.html` is for the GMs and `player.html` is the public one.
- `js/` and `css/`: the site around it. It's plain JavaScript with no build step.
- `js/sound.js`: the interface sounds, all made by code, with the mute button and volume.
- `js/search.js`: Search Everything, opened with `\` or Ctrl+K. It only looks through what the person signed in can already open.
- `js/campaign/`: the campaign manager. Set `campaign` to `false` in `js/config.js` to turn it off.
- `js/campaign/oracle.js`: Oracle, the GM's assistant, in a panel beside the campaign. She chats, reads and suggests changes to the Almanac, and drafts session plans, which are saved only when the GM accepts them (`edits.js`, `plans.js`). `voice.js` is what she's told about herself, `lookups.js` is what she can look up, and `connect.js` and `services.js` set up the language models she runs on. Their keys stay in the browser they were typed into.
- `js/campaign/history.js`: Undo for changes to the Almanac, whoever made them. It lasts until the page is reloaded.
- `app/js/atlas.js`: answers her questions about where things are on the map. It only reads.
- `js/alias.js`: alter egos. Players get that name, and an id that leads nowhere else, in place of the real ones.
- `js/favorites.js`: the shapes, people, places and stat blocks the GM has starred. Players never see them.
- `js/characters.js`: the characters players share with the GM. It goes with the same switch.
- `firestore.rules`: who can read and change what. Paste it into the Firebase console after changing it.
- `tests/rules.test.mjs`: tries every role against the rules in the Firebase emulator.
- `stamp.sh`: run it before each update so browsers fetch the new files.
