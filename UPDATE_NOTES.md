# Developer Clash — CENTER UPDATE (Dec 17)
Setup: Node 18+. `node server.js init` (prints your developer key hash), then `DC_PERM_HASH=<hash> node server.js` (PORT optional). The server serves the game at `/` with all assets in public/assets.
New in this update: realistic people (Microsoft Rocketbox, MIT — see public/assets/people/ROCKETBOX_LICENSE.md), Poly Haven textures/HDRI/plants (CC0, CREDITS.txt), realistic planets/buildings/creator/intro, sports crowds of realistic people, NEW BOSS surprise in the intro, F&B intro in real 3D (camera through the B and the F), F&B power-up orbs, basketball + football tutorials, Adventure boss creature models, breath vapour, footprints, realistic lake water with swimming/diving/splashes/waves, waterfall mist, Umbra conifers, Secret Corruption Event, Master Boss Expansion, Doku's moves online.
Tests run: server 36/36, online Adventure 13/13, Doku online 6/6 (tests/doku_online_test.mjs), desktop + phone regression of every mode and planet, all 3D boss fights, all Boss Expansion bosses, corruption encounters 1 + 3, tutorials, intros.
Corruption Event: encounters 1, 2 and 3 all re-tested and passing (the earlier encounter-2 failure was the test starting too early while other tests ran at the same time).
Known limits: no rivers in the world yet; speed only measured in a software renderer (real phones/PCs are faster).

## Dec 17 fix
- Everyone is treated as new for the intro once (progress kept), and everyone sees the NEW BOSS event once on the main menu if they have not seen it in the intro.

## Dec 17 — Hub & Doku update
- New 3D main hub after the intro: Adventure (Earth + 5 planets), F&B (sport spheres with F and B), Developer Clash (DC emblem). First-time arrow points only at Developer Clash.
- Developer Clash screen: One Player / Two Player / Class Mode at the top, MORE menu (Quick Match, Christmas, news, history, switch player). Red glowing orb (also in the Adventure menu) saves and returns to the hub.
- New app icon (metallic DC letters, blue/purple energy).
- One Player development history cinematic (first time you pick One Player; replay from MORE). Uses real request lines and real GitHub commits only.
- Doku: camera framing fixed for big transformed fighters; he corrupts the whole roster, Samuel repairs it, "You… I promise I'll come back.", Blade Doctor transformation, the title is smashed, he escapes. His slot shows "THE PLAYING IS OVER." with Rewatch and Form a Team to Pursue Doku (3 playable chapters).
- The mysterious monster returns with a new trick encounter.
- Boss Challenge: intro only auto-plays on your first 2 visits (Rewatch button); every boss has its own page and loads its own fight.
- Adventure: multiple save slots (hero, quest, level, progress, playtime), reset allowed until Quest 2 is done.
- Intros can't be skipped on your first two watches (main intro and Adventure intro).
- Phones held upright: menu screens fill the whole screen.
- Player profiles with passwords: every player has their own save; developer access stays with the profile that unlocked it (checked by the server). Passwords are hashed.
- Tests: tests/server_tests.py 36/36 · tests/profile_test.py (run with the developer key) 19/19.

## Dec 17 night — The Two Monsters Unite
- The second monster (ORREN) is guaranteed to offer its mysterious gift. Ignore it and Doku stays available; take it and Doku's slot locks with dark corruption, followed by the "SEE YOU SOON." cinematic (both monsters, shockwave, dizzy fighters).
- Cursed pointer: hovering (or tapping on phones) the ??? profile makes the creature lean out, strike the pointer with its chin and click its own profile. Esc / ✕ EXIT always works. This never counts as taking the gift.
- Battle 2: ORREN guards the creature — blocks, deflects, intercepts ultimates, absorbs damage and joins coordinated attacks. Partway through you travel inside ORREN's heart (its mother, its grief, the shell around its heart).
- Final battle: ORREN joins Doku and the creature — arrival cinematic, coordinated attacks and the TRINITY OF ROT combo.
- Everything is saved per player profile.

## Dec 18 — Profiles are optional
- The first screen has CREATE PROFILE and SKIP ▶ PLAY AS GUEST. Guests play everything right away.
- Guests can create a profile later from MORE (👤 GUEST · CREATE PROFILE); their guest progress comes with them. They can also sign in to an existing profile from there.
- A guest never sees a profile's save; password-protected profiles and separate saves still work as before.

## Dec 18 — merged: The Pursuit of Doku (made in another chat)
- The live pursuit screen (team travelling through the forest, countdown to Chapter 4 on Tuesday, Dec 22, 2026 at 5:00 PM EST) and the new running/leaping leg animation are merged into this version together with the guest/profile changes.
- Fix: the second monster's gift now only shows up after the player has met the original monster and has actually been playing for a bit — never before the first click.

## Dec 18 evening — Default profile, cursed pointer, "SEE YOU SOON" abduction
- SKIP ▶ START PLAYING now makes an automatic profile, "Player 1" (no name or password). It loads by itself every time you come back. More profiles can be added any time from MORE (👤 PLAYER 1 · ＋ ADD A PROFILE), and you can switch with 👥 SWITCH PROFILE.
- Cursed pointer: the frame of the ??? profile cracks, the creature's head breaks out toward you (shadow, lean, red glow) and bites the pointer. The pointer turns black with a red pulse. If you pull away, red strands chase it; after 5 seconds they wrap it and drag it back into the profile, and the corruption starts. ✕ EXIT / Esc always work. Works with a finger on phones too.
- New "SEE YOU SOON." cinematic when the gift is taken: both monsters speak together; a hand grabs Doku, lifts his mask, yanks his collar and smashes his face into the screen (the glass cracks); then strands wrap him and he is pulled into the creature's body. The creature leaves and the fighters are dizzy. The words stay on screen the whole time, all input (mouse, keyboard, touch, controller) is blocked so it can't be skipped, but you can still leave the game.
- Lag: the old version left heavy blur filters running after the event. They are gone, and everything the cinematic uses is cleaned up when it ends. Measured: same smooth frame time before, during and after, even after 3 events in a row.
- Fix: a random live event could pop up on top of a monster scene. It can't now.
- Fix: the final chapter could break when it picked a new element for the random hero. Fixed.
