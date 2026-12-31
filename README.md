# Cribbage

Two-player cribbage, first to 121, for when nobody packed the cards. Built with Next.js, hosted on Vercel.

- **Two phones:** one person starts a game and sends the link or five-letter code. Each phone only ever receives its own player's cards.
- **One phone:** pass it back and forth. Cards stay covered until you tap. Works with no signal after the site has been opened once online.
- **Against the computer:** also works with no signal. It only looks at cards a player in its seat could see.

The app deals, pegs, calls go, and counts hands and the crib. Low cut deals first, the loser of each game deals the next, and games won are kept.

**Settings**, at the bottom of any game, has two rules that apply to both players:

- **Count our own:** count hands and the crib yourselves. You peg what you count: missed points are lost, and extra ones don't count. Points during play are still pegged for you.
- **Muggins:** after each count, the other player can claim any points that were missed. The computer sometimes slips when this is on.

**Peg colors** are also shared by both players. The rest of Settings applies to one phone only: the board finish (maple, walnut, whitewash or slate), the track (winding or racetrack), and the card back: a color, the house dog, or your own picture. Your picture never leaves the phone.

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the rules. Local two-phone games are held in memory, so no setup is needed.

## Deploy

Import the repo in Vercel. One-phone games work immediately. For two-phone games, open the project's **Storage** tab, create a Redis database (a free plan is plenty), connect it to the project with the prefix `CRIBBAGE_STORAGE`, and redeploy. The app reads `CRIBBAGE_STORAGE_REDIS_URL`, or plain `REDIS_URL`. Games are kept for 90 days after the last move.

Vercel publishes the live site from the `main` branch. Pushes to any other branch get a preview.

## Layout

- `lib/engine.ts`: all rules and scoring, shared by server and browser
- `lib/cpu.ts`: the computer player
- `lib/rooms.ts`, `lib/store.ts`: two-phone games and storage
- `components/`: board, cards, table
- `public/sw.js`: offline support
