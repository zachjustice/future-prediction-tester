# Hot Hand

A prediction game that shows, with honest statistics, whether you can actually predict a random coin flip or dice roll, or just had a lucky streak. Pick **Coin** or **Dice** on the title page.

People often feel they can read "hot streaks" in random events. Hot Hand lets you test that feeling: take free flips to get a feel for the coin, call the next flip, flip, and watch your score. The score doesn't just say "9 of 15". It says whether that result is distinguishable from guessing.

## How it plays

- **Flip** with no call is a free flip: it's logged but never scored.
- The **call switch** has three positions: Heads, free flip in the middle, and Tails. Tap a side or drag the knob, then **Flip**. It springs back to the middle after every flip.
- The board shows your hit rate, a 95% range for your true skill, and a plain verdict:
  - **Better than chance**: the whole range is above 50%.
  - **Can't rule out luck**: the range includes 50%.
  - **Worse than chance**: the whole range is below 50%.
- **New game** starts fresh. Every game, flip by flip (call, result, time, whether you changed your call), is kept in **History**, with JSON export/import.
- Keyboard: `H` or `T` to call (press again to clear), arrow keys on the focused switch, `Space` to flip.

## Dice mode

- Call **Under 7** or **Over 7**, then roll two dice. The switch works the same way, with a free roll in the middle.
- A total of **7 doesn't count** either way. It's logged, not scored. Under (2 to 6) and over (8 to 12) each come up in 15 of the 36 ways two dice can land, so with 7s set aside guessing gets exactly 50% and the same statistics apply.
- "7 or more" isn't offered as a call because it wins 21 of 36 rolls (58%). Someone who always called it would look skilled.
- Keyboard: `U` or `O` to call, `Space` to roll. `#/play/dice` and `#/play/coin` open a mode directly.
- Each mode keeps its own game in progress and its own game numbers.

## The statistics

The range is a two-sided 95% **Clopper-Pearson exact binomial interval**. It's conservative by construction: a pure guesser is told "better than chance" at most 2.5% of the time, at any number of calls. The Wilson or normal-approximation intervals would be anti-conservative at small samples (Wilson would call 4 of 4 "proven"). With this method a perfect run needs 6 of 6 to clear the bar, a steady 65% hit rate needs about 50 calls, and 60% needs about 105.

The board also projects how many more calls you'd need at your current hit rate to rule out luck.

## Randomness

Each flip is the low bit of a 32-bit value from `crypto.getRandomValues`, the browser's CSPRNG. Because 2³² is even, that bit is exactly 50/50 with no modulo bias. Each die is a 32-bit value mod 6, redrawn when it falls in the top `2³² mod 6` values, so every face is exactly 1 in 6. The outcome is drawn only when you press Flip or Roll, after your call is locked in.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests (stats, RNG, game state, storage)
npm run build    # type-check + production build to dist/
```

Vite + TypeScript, no UI framework, two runtime dependencies (the Barlow and Barlow Condensed fonts). Data is stored in `localStorage` on the device; nothing is sent anywhere.

## Deploying

`.github/workflows/deploy.yml` tests, builds and publishes to GitHub Pages on every push to `main`. One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site will be at `https://zachjustice.github.io/future-prediction-tester/`.

See [DESIGN.md](DESIGN.md) for the visual direction.
