<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/hero.png">
    <img src="docs/media/hero.gif" width="100%" alt="A pixel-art tea shop on a sunny street corner, with orange columns and plants on the roof. A teal tuk-tuk drives past, under the title Cha Tuk Chak.">
  </picture>
</p>

<p align="center">
  A cozy pixel-art game about running a tiny Thai tea shop. Read the order, pull the tea, brighten someone's day.
</p>

<p align="center">
  <strong><a href="https://zneb21.github.io/chatukcha/">Play it in your browser</a></strong>
  <br>
  Made for tablets, and plays on phones and computers too. Works offline. No account, no ads.
</p>

<h2><img src="docs/media/sign-play.png" height="44" alt="How it plays"></h2>

<img src="docs/media/pull.gif" width="100%" alt="Gameplay: a steel pitcher rises and falls while milk tea stretches between it and a second pitcher.">

Thai tea is *pulled*: poured from high up, back and forth, until it froths. You do that with your finger. A smooth, tall pull makes a better drink.

Around that sits a whole shop. You brew leaves in a cloth filter, mix, shake, whisk, blend and torch, then build the cup layer by layer: pearls, ice, tea, foam. Some customers name their drink. Others just say "the pink one that is not tea", and you work it out.

<img src="docs/media/serve.gif" width="100%" alt="Gameplay: a customer takes a drink at the counter while other guests sit at the tables behind.">

Even the wait is part of the show. The loading bar is a giant glass, and P'Nok fills it with ice, tea and milk as the files arrive.

<img src="docs/media/loading.gif" width="100%" alt="The loading screen: a woman behind a tea stall pours tea from high up into a giant glass, next to a ginger cat, then waves. The sign says Tap anywhere to continue.">

There are 39 drinks, 40 days, a festival at the end, and a quiet room that slowly becomes yours. The default pace has no timers at all.

<h2><img src="docs/media/sign-look.png" height="44" alt="Look around"></h2>

| | |
|---|---|
| <img src="docs/media/order.png" alt="A customer with round glasses orders at the counter. The button says Make it."> | <img src="docs/media/build.png" alt="The build station, with tubs of toppings, a finished milk tea, ice and a cup sealer."> |
| Reading an order | Building the cup |
| <img src="docs/media/designer.png" alt="A form for designing a drink, with choices for base, flavour, foam and topping."> | <img src="docs/media/ending.png" alt="A group photo of sixteen laughing customers under paper lanterns."> |
| Inventing a drink for the festival | The last night |

<h2><img src="docs/media/sign-inside.png" height="44" alt="Under the counter"></h2>

**Every pixel stays a pixel.** Tablets have odd screen sizes, and stretching pixel art to fit them makes some pixels fatter than others. This game does the opposite. It picks a whole-number zoom for the screen, then shows a little more or less of the room. An iPad sees more ceiling, a wide Android tablet sees more wall, and a test checks that every art pixel covers a whole number of real ones on both tablets. Small screens and windows are the exception: when a whole number would leave the game tiny, it uses a finer zoom.

**The rules never touch the graphics.** Recipes, scoring, tips, patience and saves are plain TypeScript that knows nothing about Phaser. That is why a test can play the entire story in a moment, and why the numbers below are real.

**Three players balance the shop.** Before anyone plays a new version, three simulated people run the shop for 40 days with the real rules: one precise, one average, one still learning. If any of them runs out of money or waits too long for something new, the tests fail.

<img src="docs/media/balance.svg" width="100%" alt="Line chart of simulated daily earnings over 40 days. A precise player ends at 2,023 pesos a day, an average player at 1,690 and a learner at 1,282. All three own all 39 drinks by day 40.">

**The art and the band are code too.** There are no image files to edit by hand. Scripts sculpt the shop, the people and every tool as simple 3D models in Blender, all seen by one camera under one sun. Another script turns those renders into real pixels: it gives each pixel one material and one of nine shades, then draws the edges. [How the art is made](docs/ART.md) shows the steps. For the sound, a small synthesizer plays the music: plucked phin, wooden ranat, breathing khaen and brushes. When you serve several good drinks in a row, a second melody joins in.

```mermaid
flowchart LR
  tools["tools/<br>paints the art, plays the music"] --> assets["src/assets"]
  content["src/content<br>drinks, people, decor"] --> core["src/core<br>the rules"]
  core --> stations["src/stations<br>brew, mix, build"]
  assets --> stations
  stations --> scenes["src/scenes<br>every screen"]
  core --> sim["simulated players"]
  scenes --> web["website, works offline"]
  scenes --> apk["Android app"]
```

| Folder | What lives there |
|---|---|
| `src/core` | Orders, scoring, money, days, saves. No graphics allowed |
| `src/content` | The menu, the customers and their stories, upgrades, furniture |
| `src/stations` | The three workbenches and their gestures |
| `src/scenes` | Every screen, from the splash to the ending |
| `src/render` | The palette, liquids, people, weather and effects |
| `tools` | The scripts that make the art, the sound and the chart above |

Built with [Phaser 4](https://phaser.io), TypeScript, Vite and Capacitor. The longer story, including what went wrong, is in the [case study](docs/CASE_STUDY.md).

<h2><img src="docs/media/sign-tested.png" height="44" alt="Tasted and tested"></h2>

| What | How |
|---|---|
| 76 unit tests | Scoring, recipes, tips, saves, stories, and 40 simulated days |
| 8 browser tests, at 2 tablet sizes and 1 phone size | A robot welcomes itself in, opens a shop, makes drinks with real gestures, reloads and finds its save. Run in Chromium and in WebKit, the engine behind Safari |
| Damaged saves | A test breaks a save on purpose and expects the spare copy to take over |
| Speed | On a desktop processor slowed to a quarter, half of all frames are ready within 4 ms and 95 in 100 within 8 ms. Smooth play at 60 frames a second allows 16.7 ms |
| Size | About 8 MB for the whole game, offline copy included |

Every push runs all of it before the site updates.

<h2><img src="docs/media/sign-install.png" height="44" alt="Put it on a tablet"></h2>

**iPad or iPhone**
1. Open [the game](https://zneb21.github.io/chatukcha/) in Safari.
2. Tap Share, then **Add to Home Screen**. Keep **Open as Web App** on.
3. Open it from the new icon.

**Android**
1. Open [the game](https://zneb21.github.io/chatukcha/) in Chrome.
2. Open the menu, then **Add to Home screen** and **Install**.
3. Open it from the new icon.

There is also an [Android app to download](https://zneb21.github.io/chatukcha/android/). [docs/ANDROID.md](docs/ANDROID.md) tells how it is built.

<h2><img src="docs/media/sign-run.png" height="44" alt="Run it yourself"></h2>

You need Node 24 and pnpm 10.

```sh
git clone https://github.com/zneb21/chatukcha
cd chatukcha
pnpm install
pnpm dev
```

`pnpm check` runs the linter, types, unit tests and build. For the browser tests, run `pnpm exec playwright install chromium webkit` once, then `pnpm test:e2e`.

<h2><img src="docs/media/sign-thanks.png" height="44" alt="Thanks"></h2>

This is an unofficial fan project, made for fun. It is not made by, paid for by or connected to the Cha Tuk Chak brand. Go and drink their tea. It is better than pixels.

The code is under the [MIT licence](LICENSE). The artwork, music and writing are not: please do not reuse them. Fonts and libraries are listed in [CREDITS.md](CREDITS.md).
