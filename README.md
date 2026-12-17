# Developer Clash — server (developer access + Class Mode multiplayer)

Zero-dependency Node 18+ server that replaces the old client-side key check.
It serves the game itself (same origin, so session cookies are `HttpOnly; SameSite=Strict`) plus the API and an admin panel.

## Set up
1. `node server.js init` — prints a new random **permanent developer key** once, plus its scrypt hash. Store the key in a password manager.
   The old keys (`SAMUEL-DEV`, `LIMITED-15`) were visible in the old page and must be treated as compromised.
2. Set environment variables on your host (never commit them):
   - `DC_PERM_HASH` — the hash printed by `init` (required)
   - `DC_OWN15_HASH` — optional extra key that gives all developer powers and owner privileges for 15 minutes. Create it with `node server.js hash "your key text"`.
   - `DC_REVOKE_HASH` — optional end-access key (`node server.js hash "your key text"`). It never grants powers; it lets the owner end one player's or everyone's developer access. Their original keys keep working.
   - `DC_SECURE=1` — mark cookies `Secure` (required when served over HTTPS)
   - `DC_TRUST_PROXY=1` — only if behind a reverse proxy that sets `X-Forwarded-For`
   - `DC_DATA_DIR` — where `db.json` and `audit.log` live (use a persistent disk)
   - `DC_ALLOWED_ORIGIN` — only if the game is hosted on a different origin (not recommended)
   - `PORT`
3. `node build-client.js` — writes `public/index.html` in server mode and removes the old key hashes from the page.
4. `node server.js`, behind HTTPS (Render, Railway, Fly.io, a VPS with Caddy/nginx, etc.).
5. Open `/` to play and `/admin.html` for the administration panel (permanent key only).

## What the server enforces
- Permanent key: checked with scrypt + timing-safe compare. Never sent to or stored in the browser.
- Limited access: single-use keys created in the admin panel; the 15-minute clock starts at redemption and is stored as a server timestamp. Re-entering or refreshing cannot reset it. Local clock changes cannot extend it (the page counts from the server's time).
- Free reward: one per device cookie, only after the server has counted three completed matches, 60 seconds.
- Admin API (`/api/admin/*`): every call re-checks for a permanent session server-side. Limited and free sessions get 403.
- Wrong keys: 5 failures per IP per 15 minutes, then a 15-minute lockout.
- Audit log: grants, redemptions, extensions, revocations, ended sessions and denied admin calls in `audit.log`.
- Credentials: only hashes on the server; limited keys are stored as SHA-256 hashes; nothing secret in the page or browser storage.

## Honest limitation
Combat is calculated in the browser. The server is authoritative for who is *entitled* to developer access and for the admin tools, but a determined player can still edit their own copy of the page's JavaScript to unlock moves locally. Making that impossible would need combat to run on the server. The server stops sharing keys, resetting timers and using admin functions; it does not make client-side game logic tamper-proof.

## Tests
`python3 tests/server_tests.py` (needs `pip install requests`) starts a throwaway server and runs the security checks.


## Class Mode (online multiplayer)
`class.js` adds real-time multiplayer on the same server (WebSockets at `/class`, no extra packages).
- Open the game from the server's address, choose **CLASS MODE → HOST AN ONLINE CLASS**, and share the 6-letter room code. Players choose **JOIN**, type the code, a display name and their fighter.
- Modes: 1v1 Duels (several at once), 2v2 Team Battles (several at once), Turn-Based Class Battle, Battle Royale.
- The server is authoritative: it holds every player's health, energy, charge, cooldowns, turn order and victories, and ignores any damage or health a client sends.
- Developer abilities are allowed only for players whose browser is signed in with a valid developer key session on this same server.
- Capacity: 40 players per room (raised to 40 per room; tested with 30 connections; 15 full browser clients played duels, 2v2, turn-based and Battle Royale together).
- Reconnect: a player who drops can rejoin as the same player for 2 minutes. If the host drops, the room pauses; after 60 seconds the host role passes to another connected player.
- Hosting: the host must support WebSockets (Render, Railway and Fly.io web services do). No extra settings are needed.
- Optional: `DC_HOST_GRACE_MS` (host hand-over delay) and `DC_DROP_MS` (how long a dropped player keeps their place).
- Test: start the server, then `node tests/class_capacity_test.mjs` (set `CLASS_WS` if it is not on port 8080).

Honest limits: the server calculates each ability's main effect (damage, shields, healing, traps, the 50% max-charge blast, Hakuto's 45% WHOOP, Vix's 35%, Detention's 10% cost). Some cinematic side-effects that exist in one-player matches are simplified online. Players' saved progress stays on their own device, and online results never change it.


## Keys are case-insensitive
Capitals, spaces and dashes are ignored for every key. `node server.js hash "some key"` prints the hash for any key text.

## Ending developer access
- Admin panel (`/admin.html`): sign in with the permanent key, the 15-minute key or the end-access key. **End access** next to any session, or **END EVERYONE'S DEVELOPER ACCESS**.
- In an online class, the owner (signed in with one of those keys) can enter the end-access key in the game's DEV KEY box to end one player's access or everyone's.
- Ended limited keys become usable again, so players can re-enter their original key for a fresh timer.

## Offline mode (install as an app)
- `node build-client.js` also writes `public/sw.js` and `public/manifest.webmanifest`. Icons live in `public/icons/`.
- Open the Render site once with internet. The game saves a copy on the device, and you'll see "Ready to play offline!".
- The **📲 INSTALL APP** button appears on the menu. On iPhone/iPad, use Share → Add to Home Screen.
- Offline, One Player plays fully. Class Mode, logins, developer keys and suggestion voting need the server, so they are unavailable until you reconnect. Developer permissions are never cached.
- New uploads reach players the next time they open the game online.

## Quick Match (online matchmaking)
- **⚡ QUICK MATCH** sits next to One Player / Two Player / Class Mode, for everyone on phones and computers.
- **Co-op Boss Rush:** two players team up against a server-controlled boss. Each wave brings a stronger boss with more health, harder hits and tougher armour.
- **Versus:** 1-on-1 against another player, with rematch voting.
- Fights run on the server with the same rules as Class Mode, so developer checks and the Samuel lock are enforced. Samuel needs developer access.
- There's no typed chat, only six preset reactions. Needs internet (Wi-Fi or mobile data), so it isn't available offline.


## Adventure Mode — Explore Together (online)
`advworld.js` adds a second WebSocket endpoint at `/adv` (no extra packages). Players who press **👥 → GO ONLINE** in Adventure Mode see each other's heroes on the same planet, walking and flying in real time.
- Public worlds per planet (auto-split at 40 players), or private worlds with a 6-letter party code.
- Positions and preset emotes only: no typed chat, no combat between players. Names are cleaned (length, symbols, bad words), positions are clamped, and each connection is rate-limited.
- Test: start the server, then `ADV_WS=ws://localhost:PORT/adv node tests/adv_online_test.mjs` (13 checks).
- The artifact copy (no server) shows "needs the game server" in the panel.

## F&B Sports (3D)
Runs fully in the browser (no server needed). three.js is loaded from `/vendor/three.module.min.js` when served by this server.
