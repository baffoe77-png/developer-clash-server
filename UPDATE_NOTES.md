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

## Dec 20 — Loyalty, the Twin Blade Doctor, CHAPTERS, the live pursuit and Christmas
- **Choose your loyalty.** The first time a player keeps Doku's promise (uses him within 15 rounds), Doku asks: HELP DOKU (+5% to every fighter, base game only — no Chapters, no live pursuit) or BETRAY DOKU (+10%, unlocks CHAPTERS, the betrayal and the live pursuit). Both explain what happens, ask "are you sure?", are saved per profile and can only be claimed once. Helping Doku stops the corruption for good.
- **Betrayal stage 2** starts right away: Doku, exhausted and furious — "Seriously, I said use me!" — then the stage-2 fight, plague masks and interruptions.
- **The Twin Blade Doctor** (Doku's mysterious twin, original design: wide hat, cracked porcelain half-mask, crimson coat, a crescent blade and a serrated blade) leans on the edge of the screen with animated dots and question marks. Click him — or he acts by himself after a few seconds — and he sends you to the third stage: Samuel's return, the battle with Doku, his escape and forming a team.
- **CHAPTERS mode.** A big glowing CHAPTERS orb above every other mode in the hub (also in MORE). Shows locked, available, upcoming (each with its own live DAYS/HOURS/MIN/SEC countdown from fixed times) and completed chapters, with replay. Saved per profile, separate from Adventure, only for betrayers.
- **The live pursuit (prologue)**, synced to Chapter 1: Samuel leads the team through forests, canyons, tundra and jungle; they search for food, rest, and grow angrier and more determined as time passes (dialogue, faces, stronger monsters). Story moments happen at fixed times and play the next time you open the screen if you missed them: Samuel's blue awakening and the Brothers of Oblivion (Dec 21, 6 PM EST), Doku's clones and the time machine (Dec 21, 10 PM and Dec 22, 7 AM), the third clone, the fight and Samuel's injured arm (Dec 22, 1 PM) — then he walks behind his team while his clones heal the arm.
- **Final five hours: the ocean** (Dec 22, 8 PM → Dec 23, 1 AM EST) in real 3D water — moonlight, waves, splashes, dolphins leaping; swimmers swim, the others ride dolphins; the island and its cave grow on the horizon. At zero the team reaches the island.
- **Chapter 1 · The Pursuit of Doku** (Wed Dec 23, 1:00 AM EST): playable — explore the beach for clues, cross the jungle (jumps, masked creatures), light a torch, explore the dark cave (torch light, echoes, drips, whispers), wake three glyph stones, battle the real Doku. He escapes again; an emotional ending sets up Chapter 2.
- **Chapter 2 · A Sad Day** (Wed Dec 23, 8:20 AM EST): playable training as Samuel with Dr. Abbott — flight, high-speed canyon flight, strength, code control, aerial combat against drones and a final sparring battle. Unlocks Sky Compiler and Flight Strike for Samuel in single-player battles.
- **Christmas:** decorated trees, swinging elves, falling ornaments, snow, light strings, presents and candy canes on the main screen (kept to the edges, never blocking buttons); festive lights around the hub orbs and a wreath and star for the Chapters orb.
- Closing the pursuit stops all its drawing; the journey keeps going by the clock.

## Dec 20 (afternoon) — Main menu entry fix + animated What's New showcase
- One Player, Two Player, Class Mode, MORE and the pursuit chip stay hidden (and can't be clicked) until the player reaches the main game. Then they all appear together with the golden flash. The tutorial doesn't have to be finished.
- The old text "What's New" slides are replaced by an animated trailer made with the real game: a 3D CHAPTERS orb, a 3D moonlit sea shot and the team running for THE PURSUIT OF DOKU, Samuel's rain-to-sunrise flight for A SAD DAY, the TWIN BLADE DOCTOR looking up with his blades, and the CHRISTMAS UPDATE. Letterbox, camera moves, whip-pan cuts, glowing titles and sound on every cut.
- The mystery ad gets interrupted: an abnormally long black arm reaches in and its long, sharp, jagged claw scratches out everything — the title, the picture, the text, even the screen's dots and buttons — until the whole screen is black. It snaps its fingers, a bucket of white chalk powder appears, it dips its claw in, and slowly draws its own smiling face in chalk, stroke by stroke, with chalk dust falling and scratching sounds. The smile widens, the hand slowly withdraws, the face stares at you… a pause… then the screen tears and the trailer carries on. Whispers and a low drone, no story spoilers.
- It plays at the end of the intro and as the What's New for returning players (skippable after 3 watches, "Skip forever" after that). Players who had turned off the old slides see the new trailer once.
- Fix: two old crashes (switching fast between bosses, and between Adventure save slots).

## Claude Update (Dec 20 evening) — Profiles in MORE, DC Bot and the DC Bot advert
- **No more profile screen at startup.** The game opens straight into the player's last profile (or Player 1). Every save and developer permission is kept. A password-protected profile only opens on a device that already unlocked it; otherwise Player 1 opens with a short note and the protected save stays untouched.
- **MORE → 👤 PROFILES** shows the active profile and lets players create a profile (password optional, "copy my progress" box), switch (password asked for protected profiles), rename, set or change a password, start a temporary guest (nothing kept), find online profiles, and delete a profile (with confirmation, and its password if it has one). Each profile keeps its own data.
- New server endpoints (server.js): `/api/profile/rename`, `/api/profile/password` (needs the old password; signs out other sessions), `/api/profile/delete` (needs the profile's password; rate-limited). A developer key never opens or reads another person's profile.
- **DC BOT — AI Character Creator** (the roster's 🤖 DC BOT card, and a button inside "Create your own fighter"). Type a description; DC Bot reads the name, looks (body, face, hair, eyes, mouth, outfit, colours), weapons and accessories, element/powers, number of moves (3–8), flying, transformation, ultimate and personality, shows its progress and builds a real fighter with the full body drawing. Preview each move, "Watch all moves", test fight, and change it by typing ("rename him Volt and give him a green cape and an ice beam"). It runs entirely inside the game — no paid AI or key.
- Fair by design: same health/attack budget as every custom fighter; more moves means each is a bit weaker; flying costs a little health; "unbeatable/overpowered" requests are balanced with a note.
- **One DC Bot character per profile** ("0/1 Characters"), saved in the profile so refreshing can't add a second; making a different one warns and asks before replacing. Hand-made custom fighters stay unlimited.
- DC Bot fighters can join the pursuit team (own movement, trail and voice lines in the live pursuit, Chapter 1 and the hunt).
- **DC Bot advert** in the What's New trailer: blinking cursor, the prompt typed letter by letter with key sounds, Generate; glowing code, particles and a turning 3D wire figure; the body, costume, face and powers build up; all 8 moves shown in combat; flight through clouds with an aerial fight and a superhero landing; end titles "DC BOT / YOU IMAGINE IT. WE BUILD IT. / Your character. Your powers. Your fighting style. / One DC Bot character per profile." It never uses the player's slot.
- Fix: an old bug in the Doku hunt that sometimes crashed the first hunt battle (it could pick no opponent).

## Claude Update — What's New pacing & monster upgrade (Dec 20 night)
Only the What's New showcase changed; every other cinematic, intro, animation and game speed is untouched.
- **Pacing:** every shot is longer (about 2¼ minutes in all instead of about 1¼), so there is time to read each title and watch each demo. The chapter cards now finish crossing the screen, each shot fades out only after its animation is done, and the flash at each cut is softer. The DC Bot ad types at a natural speed, gives each of the 8 moves a full second and holds its end titles longer.
- **Music in sync:** the showcase has its own music, one track per shot, played on the showcase's own clock so beats and chord changes line up with the pictures and cuts (a mysterious music box in the monster ad that slows, drops in pitch and dies as the arm arrives, then silence; a beat that drops out just before the DC Bot hero lands). The normal game music fades out while the showcase plays and fades back in afterwards.
- **Monster interruption, rebuilt:** the long black arm creeps in slowly and scratches out everything row by row; a suspenseful pause in the dark (the hand hangs trembling, two heartbeat thuds); the snap; a bucket of white chalk-like ink appears; the claw dips in (ripples, splashes) and comes out dripping. It draws its smiling face stroke by stroke — left eye, right eye, smile, teeth — returning to the bucket twice for more ink. Ink runs down from every line in liquid drips with beads that let go, drops fall from the claw and splat, smudges sit under the strokes, chalk dust falls, and the scratching never stops while it draws. The finished face stares out for several seconds while it keeps dripping, then the screen tears and the showcase continues.

## Claude Update — "Samuel vs Doku: The Creator" in the What's New showcase (Dec 22)
- Samuel's new animated short (2 min 44 s, with its own sound) replaces the earlier 36-second one. It now plays right BEFORE "THE PURSUIT OF DOKU": CHAPTERS -> the video, full-screen -> THE PURSUIT OF DOKU -> A SAD DAY.
- The game's normal intro is unchanged (no video there).
- The showcase clock follows the video, so everything after it stays in step. The showcase music is silent during the video and comes back after.
- Usual showcase rules: Skip unlocks after 3 watches and stops the video too. Players who already watched the showcase see it once more.
- Slow connections see "Loading the fight..."; if nothing arrives for 12 seconds, or the video freezes for 15, the showcase moves on. Phones that block sound show a "Tap for sound" button.
- New file: `public/assets/video/samuel_vs_doku_the_creator.mp4` (23 MB at 720p; the original was 86 MB). The old `samuel_vs_doku.mp4` is no longer used and can be deleted.
- server.js streams `.mp4` files in pieces (needed by iPhones).
- Fix: Class Mode's server had switched itself off since the Dec 20 updates (class.js could no longer find the end of the fighter list in the game file). It loads all 25 fighters again.

## Dec 22 — Adventure Mode overhaul
- **People and creatures.** The photo-style people are gone (Rocketbox files are no longer used or shipped). Heroes, townsfolk, bosses, wolves, yetis, golems, scorpions, shades, slimes, stalkers and the giant living armour are all new fantasy models. New armour: engraved plate, chain, leather, capes with moving cloth.
- **The land.** Rolling ground, rivers, waterfalls, mountains, paths and new forests on Earth. Far places load as you walk toward them.
- **The Royal Castle.** Gate, courtyard, great hall, towers, stairs, wall walks, dungeon and hidden rooms, all walkable.
- **Buildings.** Homes, inn, smith, shops, academy, abbey, fortress, watchtower, temple, tomb, arena, harbour and city wall have real doors, floors, stairs, furniture and people inside.
- **Five caves**, each with its own look, people, secrets and enemies: Crystal, Frost, Shadow, Ember and the Waterfall Grotto. Bosses: Crystal Guardian, Frost King, Whisper Queen and Lord Cinder.
- **Flying** has weight and speed: banking, dives, boosts, landing, wind and light trails. Cave roofs stop you.
- **Adventure film.** Plays once for each save, can be skipped, and can be replayed from the Adventure book. Everything in it is a real place in the game.
- **Fight effects.** Real rocks, glowing magic orbs, crystal spikes, and danger circles that follow the ground. The fight camera finds open space inside caves.
- **Speed.** Three detail levels for trees and props, far places load late, lighter props on phones, and the server now compresses files (gzip) and lets browsers reuse them.
- Kept: every quest, spell, ability, boss, mode and save.
- New assets are free to use: Quaternius characters and Poly Haven props (both CC0). See public/assets/CREDITS.txt.
- **The other seven planets** are rebuilt the same way: about 38 new places (an ice palace and frozen temple on Cryon, a lava temple and forge on Infernia, a data tower, factory and core on Cyberion, ruins, altar and huts on Umbra, a sanctum, library and throne on Celestia, a citadel and factory on Titan Prime, and the strange halls of the Unknown), with doors, floors, stairs, furniture, people, books and loot; mountains around every world, matching trees, and a new Glacier Cave on Cryon.
- Known limit: speed was only measured on a computer without a graphics card. It has not been measured on real phones.

## Dec 22 (night) — Boss, Doku and cinematic fixes
- **Camera.** The picture can no longer slide into a corner or stay there. Every fight and cinematic now follows one rule: the picture always fills the stage, and it always comes back to the normal view on your turn. Big bosses are framed by their real height, so their faces are in the shot.
- **Cinematics on every screen.** Boss intros, the Brothers merging, power evolutions, the Doku fights, the Blade Doctor escape, hunts and Christmas boss intros now play centered and as large as the screen allows, on phones (upright and sideways), tablets and computers, even if the phone is turned during the scene. The dialogue sits with the picture, and the game underneath can't be tapped.
- **Brothers of Oblivion.** Leaving a boss fight now really ends it: its turns, timers, sounds, transformations, damage rules and effects stop, and nothing carries over into the next match. A boss that isn't on the stage can't act.
- **One cleanup everywhere.** It runs whenever you move between matches, bosses, cinematics, Adventure Mode, Class Mode, the tutorial, What's New and the menus. Anything that was still waiting from the old match can never wake up in the new one.
- **What's New: "SAMUEL, WANT TO FINISH THE FIGHT?"** (the opening of Part Two). Right after the DC Bot advert the show is interrupted: Samuel strikes in on the left, Doku forms out of smoke on the right, and his staff builds itself in his hand. The screen darkens, the names and the question appear, and the show waits for the player to press FINISH THE FIGHT. Then the words grow with every line while the crowd chants louder and louder, until it cuts to silence and the Part Two video begins. It works with touch, mouse and keyboard, and goes on by itself after 45 seconds.
- **Part Two is in.** Samuel's film (4 min 1 s, with its own sound) plays full-screen straight after the silence, at its own speed, then the show ends as before. If it can't be loaded, the show simply moves on. Players who already watched the showcase see it once more.
- New file: `public/assets/video/part_two_samuel.mp4` (720p; the original was 132 MB at 1080p).
- **Fast forward.** Every player can speed up the whole show with one button: normal, 2×, 4×, and back to normal. It covers the scenes and both films, and voices keep their real pitch. The show is about 9 minutes long at normal speed.
- **Skip Part Two.** From the FINISH THE FIGHT question to the end of the second film, every player has a button that skips just that part. The first film has no skip button of its own. Skipping the whole show still unlocks after 3 watches.
- Small fixes: the corrupted Doku's red eyes are on his face again; the crescent moon effect no longer cuts a black hole in the picture; the bosses' health tags sit inside the picture instead of over the buttons.
- Kept: every character, ability, transformation, story and save. No cinematic was sped up or cut.

## Claude Update — W A S D everywhere, and the F&B part of the intro (Dec 23)
- **W A S D works in Adventure Mode again.** After the Adventure intro film the game kept listening to an old set of keys, so the keyboard did nothing. Fixed.
- **Simple W A S D buttons on phones** in Adventure Mode and in both Chapters. Slide a finger between the keys; W with A or D goes diagonally. In Adventure Mode a small button switches between W A S D and the joystick, and the game remembers the choice.
- **You can walk while people talk** in the Chapters. E, Enter or a tap goes to the next line. S ducks and drops off ledges in Chapter 1; A and D now move you in Chapter 2.
- **Chapter 1 can be finished by everyone.** Two jungle logs were too tall to jump from the ground, so Samuel jumps higher now. A creature hit from far away could drift off forever and the fight never ended; creatures you outrun or knock far away now give up.
- **Message boxes no longer trap you.** In Adventure Mode a movement key closes a message with one button.
- **Walking speed is the same on slow and fast devices.** A key held while the window loses focus no longer sticks, and the game says so when it needs a click before it can hear the keyboard.
- **F&B in the opening intro is now a film of the real game** (54 seconds, public/assets/video/fb_intro.mp4). It used to run two 3D stadiums on top of the whole Adventure world and could come out white. If the film can't load, the live 3D scene plays and is watched; a white or lost picture is replaced by a title card.
- **Open-world boss fights:** when a wall comes between the camera and the hero, the camera steps to the side or up instead of losing him.
- Two chapter notices no longer open on top of each other, and they stay out of intros and films.
- Upright phones: the RUN, DASH, JUMP and TALK buttons no longer cover the movement controls.


## Dec 23 evening — F&B, Adventure Mode and Performance Overhaul
**F&B (basketball + football)**
- Rebuilt basketball: bigger hoop, a net that moves, and a ball that really hits the rim, the glass, arms and the floor. Ten dunk styles and six layups, picked by how you come in. New dribbles, crossovers, jump shots, chest / bounce / lob passes, alley-oops, blocks and steals.
- Rebuilt football: a real egg-shaped spinning ball, wind-up throws (hold for a bullet), diving and jumping catches, tipped balls, tackles with falls, side-steps, spins, hurdles and stiff arms, blocking, kicks that can hit the posts, touchdown celebrations. The deep defender now keeps receivers in front of him.
- Six power moves instead of character names: Lightning Dash, Gravity Jump, Precision Shot, Wind Boost, Power Throw, Shadow Step. Each has its own icon, animation, effect and cooldown. They help, but don't win the play for you (Shadow Step fools only the two closest defenders).
- New cameras, arenas, shirt numbers, crowd that jumps, touch buttons that change with the play. All lessons and drills were redone for the new moves.
- The F&B part of the intro was filmed again with the new game.

**Adventure Mode**
- New opening: heroes flying, close-ups of their faces, no loading glitches or pop-in, flight to Cryon and Infernia.
- Cryon and Infernia got their own ground, plants, buildings and foundations. No merged buildings, nothing floating or stuck in the ground.
- Take-off in four stages (wind, energy, absorbed glow, launch) instead of the circle. Three landings: slow, normal and hard.
- Travel between planets loads the next planet on the way, lands in the right place and gives the controls straight back. The old planet is removed from memory.
- The round watchtowers can now be climbed: the stairs were turned the wrong way before.

**Speed**
- One graphics setting with five choices: AUTO (adapts by itself), LOW, MEDIUM, HIGH, ULTRA — in Accessibility, the Adventure Book and the F&B pause menu.
- Found and fixed the real causes of lag: glass on weapons made the whole world draw twice; the sky reflection was rebuilt every 20 seconds without freeing the old one; old planets left pictures in memory; menus kept drawing behind the 3D games.
- Far plants, rocks and people use lighter versions, things behind buildings are not drawn, the crowd jumps on the graphics chip, and the sharpness adapts when a device gets slow.
- If a file fails to load because of a bad connection, the game tries again instead of showing simple figures.

## Dec 24 — Messenger, Horses, Doku quest and new Adventure look (master script "Interplanetary Messenger, Horses, Doku Quest and Interface Overhaul")
- Interface (m167): Adventure conversations, choices, shops, quests, notices and buttons in a dark fantasy style. No emojis in Adventure. Text fades in word by word, the camera looks at the person who speaks, number keys / W S / mouse / touch pick an answer. Three styles: dark fantasy (villages and quests), arcane (magic and planets), quiet film style (Doku).
- Horses (m168, m169): eight breeds and sixteen coats, three levels of detail, walk / trot / gallop / jump, getting on and off, head and tail life, hooves on uneven ground, hoof sounds per ground. Stable near the village (first horse is free), one or two wild horses on every world that must be calmed slowly. H key or Horse button: call, ride, get off. Q / Dash: gallop burst. Stable book: name, eleven saddles, cloth / trim / leather / metal colours, up to three trophies on the saddle. Friends online see the horse (advworld.js: fields hv, hk, cr).
- Bald eagles circle the mountains on Earth, Cryon, Titan Prime and Celestia, land on peaks, waddle about and leave when someone comes too close.
- Letters (m170): a real sheet of paper: break the seal, unfold, drag, zoom, accept / decline / decide later / throw away / burn. Saved letters are in the Adventure book, tab Letters.
- Messenger (m171): comes through a door between the worlds, his clothes and saddle change for each of the eight worlds, he rides to the player, gets off, hands the letter over, leaves again. If the player rides, he hands it over from the saddle. 39 letters: challenges (four duellists), requests (four), thanks, royal news, funny letters, unsigned letters, gifts, rewards, story. First visit after about two minutes, then every 4 to 7 minutes, later every 12 to 20. Important letters that were burned, thrown away or refused come back at most twice, with other words.
- Doku, "A Matter of Trust" (m172, m173): needs level 4 and the lit tree. New random place in every save (old tree / great rocks / broken walls). Herbs and water, medicine on the ground, two grey hunters, two of four strange favours, rest between the visits, then BETRAY or TRUST. Betray: his mask becomes a saddle trophy and he remembers. Trust: the player is weaker for ten minutes and gets the black crow, which sits on the shoulder or the horse, flies along to every world and gives power for the next battle. Both: Doku escapes through the forest into a tree, which becomes the Mask Tree for good.
- Mask Tree: five kinds of masks (attack, healing, speed, defence, dark energy), five minutes each, twelve minutes to grow back with visible stages.
- Battle screen in Adventure: same dark style, readable name plates, calm reward card. Phones: the map makes room for the battle buttons, and the battle buttons no longer stay on the screen after a fight (old bug).
- Hero creator: the "Chapters are out" notice no longer covers it; the first conversation waits until the loading picture is gone.
- Damaged or older saves (no horse / letters / Doku data) are put right once when they are opened.
- Horses and the Messenger have soft ground shadows on every graphics level. Letters always show their real handwriting, even on a slow connection. A horse that stands in the way no longer hides the prompt for a letter, a person or a thing.
- Fix: short black flash when the resolution changed (already online since Dec 23 night).
- Tests: dkquest.py plays the whole quest by its buttons (both endings), planets.py checks Messenger and horses on all worlds, adv_online_test 15/15.

## Dec 24 (2) — Magic Orb, skill points and guidance for new players (request: SKILL_POINTS_REQUEST.txt)
- Magic Orb button works again. It sat in a layer that lets every tap through (#advhud, pointer-events none). The Friends button under it had the same fault.
- One kind of point. Skill points and magic points are the same now, no point was lost. Sources: level up, magic level up, quests, bosses, letters, training.
- New window (m174): tabs Strength, Abilities, Flight. Every upgrade says in plain words what it does and shows the value now and next. Orb, P key, Esc / P closes.
- The number of unspent points stands beside the orb. New points show as "+1 point" for a moment.
- Guide for the first point: the orb glows and pulses, a message points to it, the buttons glow, two good first choices are marked. Ends with the first spent point. Starts after the magic training. Heroes that have already spent points do not see it.
- Every upgrade counts in the 3D battles (before, only attack and health did): energy, transformation, all passive skills, Overdrive, Cataclysm, Awakening, and the five learned moves with their own buttons (keys 1 to 5): orb, beam, rain, barrage, Secret Art.
- Small fixes: damage numbers no longer flash in the corner; Esc no longer leaves the window open while the hero walks.

## Dec 24 — Coins, teachers, thieves, helpers and the ground effects
- **Coins you can touch.** Money hangs on your belt in real pouches (up to three). Each has limited room, fills up, swings, jingles and gets heavier. Full pouches cannot take more: the rest falls to the ground as a pile and waits for you. Bigger pouches, a thief-proof iron purse, large and locked saddlebags at Tamsin the Saddler beside the stable. A strongbox in the village. Move coins between all of them in the money window (tap the pouch, or press I). Heavy loads slow you down a little.
- **The first coin** has its own film, once per save: you hold it, look at both sides, turn it, toss it, catch it and drop it into your pouch. Skip works. The camera comes back exactly where it was.
- **Paying by hand.** The hero reaches into the pouch, lays the coins into an open hand, and the other person takes them. Quick when you buy several things. People who pay you do the same.
- **Ways to earn:** notice board (deliveries, carrying sacks, splitting firewood, pumpkins, gathering, driving off creatures), Bram the Trader (wood, herbs, iron ore, hides, crystals, prices change daily), drawn treasure maps, lost coins in the grass, and a tournament with three fights.
- **Thieves:** pickpockets in the village, bandits on lonely roads, hands in your saddlebags when the horse is far away. At most 15% (never more than 150), at least 14 minutes of play apart, never when you carry almost nothing. Run after them, or find the thief at his fire and get everything back. Iron purses, locked saddlebags, a guard and the watchtower protect you.
- **Teachers:** flight, aerial combat, magic, combat and riding, three lessons each. You pay once and have to pass the lesson (rings, lanterns, gates, timing, runes, practice fights). New: Air Burst, Storm Takeoff, Skyfall, Falling Stars, Eagle's Strike, Ward, Echo, Riposte, Finishing Blow, Second Wind, War Horse and more.
- **People for hire:** guard, mercenary, collector, assistant, blacksmith, horse caretaker and builder (market stall, watchtower), each with a price and a time. They keep working while you are away.
- **Takeoff effects for every ground:** stone, red rock, sand, magma with hot air, snow, ice, water with a tall splash and rings, grass that bends, forest leaves, metal, mist and void. Stronger magic and faster takeoffs make them bigger. Hard landings use them too. Low graphics uses fewer parts.
- Old saves keep every coin: what does not fit into the first pouch lies in the strongbox.

## Dec 24 (4) — Animals, toys, families, the Mother of Eight and the Cave of the Twins (requests: CREATURES_REQUEST.txt, FAMILY_TOYS_REQUEST.txt, first part of LIVING_UNIVERSE_REQUEST.txt)
- **Reputation:** every kingdom and planet has its own opinion of you (Heroic, Respected, Mysterious, Dishonorable, Wanted). It changes prices, greetings, locked places and guards, and you can always repair it.
- **Magical animals:** Pegasus, griffin, wolf, panther, stag, phoenix, dragons and sea dragons. Find and tame them, feed, brush and play, give commands, ride and fly them, fight at their side. Five stages from egg to grown, and they grow through what you do together. Dragon mothers, a sleeping dragon on its gold, Hob the Butcher, Sela of the Scales and Mother Ilse.
- **Toy shops on all eight planets:** 54 different toys, big and small, plus eight rare ones. Take a toy from the shelf, look at it from all sides, try it, put it back, or carry it to the counter and pay. Every shelf changes a little every day. A carousel, a daily present, a snowman that you can build. Your toys are in the toy box, and you can play with them anywhere.
- **Families with children** on every planet, with their own day: breakfast, housework, playing, shopping, a walk, dinner, bed. Become friends slowly: talk, help in the house, play tag, bring the toy they wish for. Later: letters by horseback messenger, dinner invitations and a secret.
- **The Mother of Eight:** a big house behind the trees with a living room, kitchen, dining room, three bedrooms, a playroom and a garden. Help for an hour, come to dinner, say good night eight times.
- **The pendant of the twin elements** hums when you come closer to something. What it finds has lava on one side and water on the other, four stones that can be turned, and an egg that nobody had to choose.
- **The Sea-Fire Dragon** hatches from that egg.

## Dec 25 — Dragons, disasters, magic weapons and the Wandering Merchant
- **Thirteen dragons in four ranks.** Common (Ember, Frost, Dune, Moss Drake), Rare (Fire, Ice, Shadow, Storm, Wire), Legendary (Sea-Fire, Aurum the golden one, Morvath the Crater King) and one Mythical dragon. Each has its own element, strengths and weaknesses, character, care needs and special attack. The Dragon Book (animals page) fills up as you find them.
- **Wild drakes** live in nests on Earth, Infernia, Cryon and Titan Prime. They sleep at night, circle, hunt, swim and guard their young. The young one learns to trust you if you are slow and bring the right food. On most days one more nest is hidden somewhere on Earth, sometimes with a lone fire dragon.
- **The Crater King:** a volcano on Infernia with a lava moat and one bridge. The hunters' tower on Earth holds the clues.
- **The golden sleeper** and **the oldest dragon** are secret quests. Nothing on the map points at them until you find the first clue.
- **In a fight** a grown dragon that trusts you has a special attack: the Horse button or H, and on phones a new Dragon button.
- **Planetary disasters:** volcano, meteor shower, blizzard, storm, sandstorm, earthquake, tidal surge, flood and the rift. Villagers run and shelter; you can help.
- **Magic weapons** (Cinder Edge and others) and the **Wandering Merchant**, who comes and goes and sells rare things for coins.
- Fix: a grown Sea-Fire Dragon now keeps its own colours when you ride it.
- Safety net: a creature that loses its position can no longer turn the picture black.

## Dec 25 — Your own kingdom
- **The King's Gate** stands at the end of the south road on Earth. Its keeper, Aldous Wain, sells the deed to a whole empty valley behind it for 400 coins. Nobody has lived there for two hundred years.
- **Build a town:** cottages, five kinds of shops, a forge, an inn, a town hall, a library, farms, a windmill, a lumber camp, a quarry, a fishing pier, barracks, a watchtower, a chapel, a garden, a town wall and a castle in three steps. Every building goes up in front of you, with scaffolding and workers. Bigger ones need more coins, wood, stone, workers and time, and the work goes on while you are away.
- **People move in** when there are beds and bread. They walk to work, sit in the square in the evening and go home at night. Shops earn, people pay taxes, and you decide how much. Maud Ashby keeps the books and sometimes somebody wants a decision from you.
- **More land:** four more parts of the valley can be bought.
- **Guards and raids:** recruit guards. Raiders come down the south road with a battering ram, a catapult or a siege tower. Burn the machines, fight at the gate, and meet their captain: fight, pay, or talk. Raids only happen while you are there. Nobody is killed.
- **Make it yours:** choose two colours and a sign for every flag, banner and guard. Buy statues, furniture, lamps and weapon racks and put them wherever you like, inside and outside.
- **The throne:** when the castle stands and twelve people live in your valley, you can be crowned.
- **Visitors:** open your gate and give a friend the six-letter word. They walk through your town, meet you there and write in the guest book. They can look, but they cannot change or take anything. (Online version only.)
- **Faster:** ferns and flowers a few steps away are drawn with far fewer triangles. In the meadows the graphics chip has about 40 percent less to draw.
- Server: `advworld.js` knows the valley (own kingdoms, gate words, guest books, everything checked field by field). Test: `node tests/kingdom_visit_test.mjs` (22 checks).

## Dec 25 — Companion Orbs and the testing world
- **Companion Orbs:** every animal that trusts you has a glass orb of its own. Three can be with you at the same time (Doku's crow and the one you ride count too), the others rest inside. Call them out, send them back, change places. Level, health, hunger, experience and bond stay exactly as they were. A second and a third animal help in a fight, but more gently than the first.
- **A testing mode for invited testers.** It is hidden, it begins with a piece of paper, and only profiles that the developer has let in can find it. The testing world is a save of its own: nothing that happens there reaches the real adventure, Class Mode or a match.
- The last part of its puzzle does not wait: ten seconds without a letter, and the paper crumbles to dust. Every right letter gives ten new seconds.
- In there an orb knows every new feature: what it is, how it works, a trail of light that leads to it, and shortcuts for testing. A teacher who lives above the clouds offers seven short flights and six lessons in magic.
- Server: `GET/POST /api/profile/tester`. Only the permanent developer session can let a profile in or take it out again; the browser is only told yes or no. Checks in `tests/profile_test.py` (39 with the developer key).

## Claude Update — The training repair (Dec 25 night)
- The quest box showed only the first three lines and hid the rest under "More". From step 4 on, the current step was hidden on a computer. The training now has its own box: finished steps have a check, the current step says what to do, how far you are, and lights up the button you need, later steps are numbered. It moves on by itself. "More" says "Show 2 more quests" now.
- The C key (charge) also opened the Animals window, so step 2 could not be done with the keyboard. During the training C only charges.
- The fourth golden ring hung inside the giant tree. Rings and crystals look for free places now.
- Flight energy ran out before the eight seconds were over. It stays full during the flight steps, and a short landing only stops the clock.
- After the real training the EXE Map never came to a tester (it waited for a value that is never cleared). It comes now, with a line in the quest box and an arrow.
- Half finished steps are saved too (crystals, rings, blocked shots).
- Whoever is stuck: Elder Nicolo repeats the hint after 24 seconds, and after 45 seconds the box shows "Help me with this step", where he explains it and can do it together with you.
- The start button of the hero screen stays in view. Letters, thieves and hunters wait until the training is over.
- Modules: m235.js; small changes in m74, m171, m182, m188, m218.

## Claude Update — The Living Universe, second half (Dec 26)
- **Magic Fusion:** in the forest stands a ring of eight stones. Ines Varo looks after it. Every stone has a trial of its own (catch the wind, carry a flame, stay in the water, find calm ground, freeze when the frost looks, stand in the lightning, turn mirrors, come from behind). Whoever has two elements that like each other brings them together on the round stone and gives the result a name. Five techniques exist: Ocean Tempest, Inferno Cyclone, Frozen Thunder, Thunderquake, Eclipse Burst. Practice makes them stronger in five steps. Two can be taken into a battle; each costs 70 energy and needs a pause of 26 seconds.
- **Bounty hunters:** five of them follow you from world to world when you are wanted, disliked, or too helpful. First you only see somebody far away. You can fight, talk, pay, run or win them as a friend; each of them listens to another kind of argument. One ally walks with you and helps in battles.
- **Contracts:** the Messenger brings eight of them. Three tracks, a conversation, and then you decide what happens. The last one has no name on it.
- **The Open Sky:** a field with red flags and an airship. Ring race, an obstacle course with moving gates, duels and team fights in the air, a night with three duels in a row, and a championship on three worlds. With fees, prizes, a table and titles. The flying teacher’s lessons are needed first.
- New faces: the pirate captain, the ranger and the warrior are bounty hunters. The old wizard leads the fourth school. The ogre has two parts to play.
- **Four magic schools:** Highmoor (Earth, fire and storm), Stillwater (Cryon, water and ice), Dawnreach (Celestia, light) and The Ninth Hour, which is on no map. A gate stands on each of the planets. Seven kinds of lessons (drawing a sign, the beat, the shield, lifting, brewing, aiming, questions), homework, pupils who are your rivals, an examination with a certificate, and a master's test. Every school teaches one spell for battles: Skybrand, Mirror Lake, First Light and The Quiet Second. The Magic Orb has a page "Schools".
- **Four talking weapons:** Verrin, Hush, Grumm's hammer and the Twins. Each one lies somewhere else and has its own quest and its own opinion about you, about Doku and about Samuel. They grow fond of you or not. One who does not agree with what you do can refuse a battle. When the trust is great enough they awaken.
- **Three underground cities:** Ember-Tholn under Infernia, Vell-Aruun under the lake of Cryon, and a third one that is only called 0.3. Riddles with words, light, water and time, traps that can be read, an old king and a very heavy guardian. Nobody can fly or ride down there.
- **Somebody is missing:** the beginning of the story of the Forgotten Developer. Signs, records, logs, camps and letters on seven planets, a sentence that loses a word. The book has a page "Traces". Samuel cannot explain it. Doku recognises something and does not want to say it. Who it is stays open. Doku's story, his crow and Samuel's story are unchanged.
- **The quest box speaks about the place you are in:** in a city or a school it shows the next step there, and in a school the arrow leads to the teacher.
- In battles the horse steps back. On an upright phone people speak above the fight.
- Modules m221 to m236. New models: see assets/CREDITS.txt. Old saves keep everything.

## Claude Update — Evander knows everything (Dec 26)
Only for testers who have found the old map, solved it, and met Evander Quill in the testing world. Normal players never see any of this. Ilse of the Lantern Tower only teaches her three lessons, as before.
- **Ask him anything.** A window with a text box. He answers from the game's own lists: about 900 people, places, animals, dragons, enemies, weapons, toys, kinds of magic, fighters, schools, cities and shops. Who, where, how, how much, how to beat it, which is the strongest, who is stronger. One wrong letter does not matter, and "where is it?" means the last thing you asked about.
- He also knows what you have done so far, what is near you, and what comes next: the next disaster, the next letter, night and day, where the merchant stands tomorrow.
- Two things he does not tell: who the Forgotten Developer is, and passwords.
- **He shows the way, in two forms.** "Come with me": he appears beside you, walks ahead, waits, flies with you, warns you about enemies, and steps aside when you are there. "Only show me the way": a small picture with an arrow. Both say left, right, straight on, how many steps, and what to do at the place. If it is on another world, he brings you there.
- The legendary dragons are a longer way, and he knows the order: first the crown, then the king; first the bones, then the three stones (he tells you the notes), then the island.
- **He lends you strength for four minutes:** quick feet, strong wings, heavy hand, stone skin, calm hand (animals and dragons are not afraid), nobody looks at you, open eyes (animals, nests, enemies and things to gather glow through hills). And a full bag of food.
- One touch: his small round picture stands under the green orb. In a city or a school the quest box has "Ask Evander for help" when a step takes long. In every entry of the EXE Orb there is "Let Evander guide me".
- He practises the seven kinds of school lessons with you.
- Small repair: the note about a new page in the dragon book began with a loose dot.
- Modules: m237.js (topics, practice, help in cities), m238.js (questions and answers), m239.js (guide and gifts).
