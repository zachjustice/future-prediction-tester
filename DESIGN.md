# Design direction: the casino table

Hot Hand is styled as a casino table: green baize felt, a padded leather rail, cream table print and clay chips. Each visual element corresponds to a real table element.

**The coin is a casino token.** Heads is the brass side, Tails is a black chip with brass edge inserts. The same colors are used wherever a side appears (the call switch, the recent flips strip, the history log), so no legend is needed. Small side markers are mini tokens with the letter inside.

**The dice are red casino dice** with white pips. Over 7 takes the brass role (like Heads), Under 7 the black chip with a brass edge (like Tails), and a 7 is a cream outline only, because it isn't scored. Result tiles in strips and logs show the total in those colors. The bet boxes read UNDER 7 and OVER 7 in the same uppercase table print.

The base styles live in `src/styles.css`. The table theme is layered on top in `src/casino.css`, and dice mode in `src/dice.css`.

## Rules for this project

**Color** (one accent)
- `--brass` `#f0bf3f` means *lit*: Heads, a correct call, the selected bet, the 50% guessing line, "better than chance".
- Baize green (`#0e4a31`) for the page, a dark leather rail (`#24160f`) for the top bar.
- `--chalk` cream for table print, text and the one primary action (Flip).
- `--miss` orange-red only for a wrong call. It's always paired with a "×" or the word "Incorrect", never color alone.
- No decorative gradients or glows. The only gradients are the felt's lamp light and the shading that makes the token read as metal.

**Type**
- Barlow for body text, Barlow Condensed for anything "printed on the felt" (wordmark, headings, numbers, buttons).
- Numbers and titles on the score area are drawn in chalk dots (a 5×7 matrix), not set in a font.
- Sentence case everywhere. The one exception is the Heads and Tails bet boxes, which use uppercase like real table print.

**Structure**
- The score area and bet boxes are areas printed on the felt: a cream outline on slightly darker felt, no fill panels or drop shadows.
- Everything else is structured with spacing, dividers and type weight, not cards.
- No status pills or pulsing dots. State is said in words ("Can't rule out luck", "Free flip").

**Motion** (animate only to show a change in state)
- Dots flip edge-on in a left-to-right wave when a value changes.
- The token tosses (rise, tumble around its horizontal axis, small bounce) in about 0.95 s, then the result and score update.
- The dice toss the same way in about 1 s, tumbling on two axes and landing on the rolled faces, the second die a beat behind the first.
- The call chip slides between the bet boxes.
- `prefers-reduced-motion` turns flips into instant changes and the toss into a short fade.

**Copy**
- Plain and factual. Say what happened and how it affects the score.
- Say each thing once per screen. If a nearby label or number already says it, cut the sentence.
- Buttons are verbs, labels name the thing, hints are one short line. Fragments are fine.
- No semicolons, em dashes or heavy parentheticals in UI strings.
- Use standard terms: "correct" and "incorrect", "scored" and "not scored", "95% range". No wordplay, rhetorical contrasts or "doesn't just X, it Y" phrasing.
- No implementation details in the UI. The RNG and the statistical method live in Rules, where people go to read about them.
