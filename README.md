# Fair Slots

A simple provably fair slot machine: 5 reels, 3 rows, 10 paylines. Frontend is React + Vite, backend is Node + Express, both in TypeScript. It uses play money only.

I built it to learn how slot machines work under the hood: how reel strips and a paytable decide the RTP, how to calculate that RTP exactly instead of guessing, and how a player can check that a spin wasn't rigged.

![Fair Slots demo: three spins, the reels stop one after another, and the last spin wins on three paylines that light up across the reels](docs/demo.gif)

## How it works

### The game

Each reel is a fixed strip of 32 symbols that wraps around. A spin picks one stop position per reel, and the reel shows the symbol at that stop plus the next two. Every stop is equally likely.

| Symbol | 3 | 4 | 5 |
| --- | --: | --: | --: |
| WILD | 100 | 400 | 1000 |
| 7 | 50 | 200 | 750 |
| 💎 | 30 | 100 | 400 |
| 🔔 | 20 | 75 | 250 |
| 🍇 | 10 | 40 | 150 |
| 🍊 | 10 | 30 | 100 |
| 🍋 🍒 | 5 | 20 | 60 |
| ⭐ scatter | 2 | 10 | 50 |

- Line pays are × the **line bet** (total bet ÷ 10). Scatter pays are × the **total bet**.
- Lines pay left to right, starting on reel 1, for 3 or more in a row. Only the highest win on each line is paid.
- WILD stands in for every symbol except ⭐. On `WILD WILD WILD 🍒 🍒` the line pays 3 wilds (100) rather than 5 cherries (60).
- ⭐ pays anywhere on the screen. It doesn't count on lines.

### RTP, calculated exactly

There are 32⁵ ≈ 33.5 million possible spins. Rather than simulating, the RTP is calculated exactly in two parts:

```
Lines:    on any payline, the symbol on each reel is just a random position on that reel's strip,
          and the reels are independent. So every line has the same expected pay, which only needs
          the 9⁵ symbol combinations weighted by how often each symbol is on each strip.
          10 lines × expected pay × line bet = expected pay × total bet

Scatters: for each reel, count the stops that show 0 or 1 scatters in the window,
          then combine the reels to get P(3, 4 or 5 scatters)

RTP = line RTP + scatter RTP = 89.38% + 6.81% = 96.19%
```

Bets come in fixed sizes (0.10 to 100.00) that are all multiples of 10 cents, so the line bet is always whole cents and payouts never need rounding. The RTP is exactly what the formula says.

### Provably fair spins

Each reel's stop is generated like this:

```
hmac  = HMAC_SHA256(serverSeed, clientSeed + "-" + nonce + "-" + reel)     reel = 0..4
float = first 13 hex chars of hmac / 2^52      (a number between 0 and 1)
stop  = floor(float × 32)
```

- Before you spin, the server shows you `SHA-256(serverSeed)`, so it can't change the seed later.
- You can set your own client seed, so the server can't pick a seed that's bad for you.
- The nonce goes up by 1 with every spin, so each spin is different.
- When you rotate seeds, the old server seed is revealed. You can then re-check every spin in the browser: click **Verify** on a spin, or use the Fairness tab. The browser recomputes the stops *and* the win from the published reel strips and paytable.

### Other details

- Money is stored as integer cents, so there are no floating-point errors.
- Every spin has a `requestId`. If the same request is sent twice, the second one returns the first result instead of charging again.
- Bets that could win more than the max profit are rejected instead of capped, so the RTP stays the same for big wins.
- The reels scroll through the real reel strip when they spin, so what you see matches the actual strips.
- Players and spins are kept in memory, so they reset when the server restarts.

## Running it

You need Node.js 20.19 or newer.

```bash
git clone https://github.com/Adarsh7868/slot-game.git
cd slot-game
npm install
npm run dev
```

Then open http://localhost:5174. The API runs on port 4001.

There's also a sister project: [Fair Dice](https://github.com/Adarsh7868/Casino_Games/tree/main/dice-game), a provably fair dice game built the same way.

Other commands:

```bash
npm test            # server tests
npm run simulate    # exact RTP breakdown + a 1M-spin simulation
npm run build       # build both apps
npm start           # run the built app (server serves the frontend on port 4001)
```

Example output of `npm run simulate`:

```
Reel lengths 32, 32, 32, 32, 32 → 33,554,432 possible spins

Lines 89.384% + scatters 6.811% = 96.195%
Scatter odds: 3+ = 1 in 40, 5 = 1 in 17,261

exact RTP             96.195%
simulated             96.153%
std error             0.234%
hit rate              43.04%
std dev (× bet)       2.34
```

## API

| Method | Route                | Description                                        |
| ------ | -------------------- | -------------------------------------------------- |
| GET    | `/api/config`        | Reel strips, paylines, paytable, bet sizes and RTP |
| POST   | `/api/session`       | Create or resume a guest player                    |
| POST   | `/api/spins`         | Spin                                               |
| GET    | `/api/spins`         | Spin history                                       |
| POST   | `/api/seeds/rotate`  | Reveal the server seed and start a new one         |
| POST   | `/api/wallet/refill` | Reset the demo balance                             |

All routes except `/config` and `/session` need the `x-player-id` header.

## Project structure

```
server/src
  game/        reel strips, paylines, paytable, RNG, exact RTP (no I/O)
  spins.ts     placing a spin
  wallet.ts    debit / credit
  seeds.ts     seed creation and rotation
  routes.ts    Express routes
  store.ts     in-memory data
server/test    Vitest tests
client/src
  components/  UI (Reel.tsx does the spin animation)
  useSlotGame.ts
  fairness.ts  verifying spins in the browser
  utils.ts     the same slot math as the server, for verifying wins
```
