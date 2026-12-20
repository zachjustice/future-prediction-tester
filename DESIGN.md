# Design direction: the flip-dot sign

Hot Hand looks like an electromechanical flip-dot display: the yellow-on-black signs on old buses and station boards, where each pixel is a physical disc that flips over.

The idea comes from the game itself. A flip-dot is a disc with two sides, and so is a coin. **The coin is drawn as one giant flip-dot**: Heads is the lit yellow side, Tails is the unlit black side. That mapping carries through everywhere a side appears (the call switch, flip strips, the history log), so no extra legend is needed. The call switch shows a disc only on the side that is picked, so the lit and unlit discs never read as selected and unselected.

## Rules for this project

**Color**
- `--dot-on` `#ffd20a` (signal yellow) means *lit*: Heads, a correct call, a selected call, "better than chance".
- Near-black housing (`#0b0b0a`) on a slightly lighter perforated page (`#151513`).
- Off-white `--ink` for text and for the one primary action (Flip).
- `--miss` orange-red only for a wrong call. It's always paired with a "×" or the word "Wrong", never color alone.
- No gradients for decoration. The only gradients are the subtle shading that makes the coin read as a metal disc.

**Type**
- Overpass (an open interpretation of Highway Gothic, the US road-sign face) for all text. It belongs to the signage world and is not a default model font.
- Numbers and titles that "live on the sign" are drawn in dots (a 5×7 matrix), not set in a font.
- Sentence case everywhere. No all-caps monospace eyebrow labels.

**Structure**
- Only real objects get a housing: the score sign and the intro title sign. Everything else is structured with spacing, dividers and type weight, not cards.
- No status pills or pulsing dots. State is said in words ("Can't rule out luck", "Free flip").

**Motion** (every animation reports something that happened)
- Dots flip edge-on (scaleX → 0, swap color, back) in a left-to-right wave when a value changes, like a real sign updating.
- The coin tosses (rise, tumble around its horizontal axis, small bounce) in about 0.95 s, then the result and score update.
- `prefers-reduced-motion` turns flips into instant changes and the toss into a short fade.

**Copy**
- Plain and factual. Say what happened and why it matters for the score.
- Say each thing once per screen. If a nearby label or number already says it, cut the sentence.
- Buttons are verbs, labels name the thing, hints are one short line. Fragments are fine.
- No semicolons, em dashes or heavy parentheticals in UI strings.
- No implementation details in the UI. The RNG and the statistical method live in Rules, where people go to read about them.
