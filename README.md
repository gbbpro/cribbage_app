# Cribbage

Two-player cribbage, first to 121, for when nobody packed the cards. Built with Next.js, hosted on Vercel.

- **Two phones:** one person starts a game and sends the link or five-letter code. Each phone only ever receives its own player's cards.
- **One phone:** pass it back and forth. Cards stay covered until you tap. Works with no signal after the site has been opened once online.
- **Against the computer:** also works with no signal. It only looks at cards a player in its seat could see.

The app deals, pegs, calls go, and counts hands and the crib. Low cut deals first, the loser of each game deals the next, and games won are kept.

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the rules. Local two-phone games are held in memory, so no setup is needed.

## Deploy

Import the repo in Vercel. One-phone games work immediately. For two-phone games, open the project's **Storage** tab, create an **Upstash for Redis** database (the free plan is plenty), connect it to the project, and redeploy. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you. Games are kept for 90 days after the last move.

## Layout

- `lib/engine.ts`: all rules and scoring, shared by server and browser
- `lib/cpu.ts`: the computer player
- `lib/rooms.ts`, `lib/store.ts`: two-phone games and storage
- `components/`: board, cards, table
- `public/sw.js`: offline support
