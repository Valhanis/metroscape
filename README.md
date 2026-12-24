# Metroscape

A hand-built city mapper and campaign hub. A personal hobby project.

This repository holds only the app's code. No campaign material belongs here.

- `js/` and `css/`: the site. It's plain JavaScript with no build step.
- `firestore.rules`: who can read and change what. Paste it into the Firebase console after changing it.
- `tests/rules.test.mjs`: tries every role against the rules in the Firebase emulator.
- `stamp.sh`: run it before each update so browsers fetch the new files.
