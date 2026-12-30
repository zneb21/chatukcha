<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/hero.png">
    <img src="docs/media/hero.gif" width="100%" alt="A pixel-art tea shop on a sunny street corner, with orange columns and plants on the roof. A teal tuk-tuk drives past, under the title Cha Tuk Chak.">
  </picture>
</p>

<p align="center">
  <strong><a href="https://zneb21.github.io/chatukcha/">Play in your browser</a></strong>
  &nbsp; · &nbsp;
  <strong><a href="https://zneb21.github.io/chatukcha/android/">Download for Android</a></strong>
  &nbsp; · &nbsp;
  <a href="https://github.com/zneb21/chatukcha/releases/latest">Release notes</a>
</p>

**Cha Tuk Chak** is a cozy pixel-art game about running a Thai tea shop. Some customers ask for Cha Yen. Others just remember “the pink one.” Learn their usual orders, pull tea between pitchers, and invent a drink for the festival.

Play in landscape on a tablet, phone, or computer. No account or ads. Choose **Cozy** if you want customers to wait while you learn.

<p align="center">
  <a href="#your-first-drink">How to play</a> ·
  <a href="#install-and-update">Install and update</a> ·
  <a href="#keep-your-shop">Back up a shop</a> ·
  <a href="#local-development">Run locally</a> ·
  <a href="#tests-and-releases">Tests and releases</a>
</p>

## Your first drink

<img src="docs/media/pull.gif" width="100%" alt="Tea stretches between two steel pitchers as the upper pitcher rises and falls.">

A tall, steady pour gives Thai tea its froth. Follow the order slip through three stations. Use your finger or a mouse.

| Station | What to do |
| --- | --- |
| **Brew** | Scoop leaves into the filter, pour water to the line, then lift the filter when the gauge reaches the gold marks. |
| **Mix** | Tap a base or drag it to the jug for one serving. Add syrups, steer the Sweet tin and release at the requested sweetness. Pull, stir, shake, whisk or blend as the recipe calls for. |
| **Build** | Pick a cup size and add the fillings and ice. Guide the stream to the dashed marks, add toppings, then seal and serve. |

**On a crowded shelf**, hover or press to see one full name at a time. Hold a syrup bottle still to read its label, then release without adding it. Use **Toppings** and **Fillings** to switch shelves in Build.

Pin a recipe in **Recipes** to see a separate fill mark for each layer.

**Made a mistake?** Before sealing, tap **Undo** to reverse one action. Each tap takes you to the station where that action happened. **Bin** clears the current drink so you can start again.

In **Settings**, turn on **Tap to pour** to tap once to start and again to stop. **Calm effects** reduces motion and disables flashes.

<img src="docs/media/serve.gif" width="100%" alt="A customer takes a drink at the counter while other guests sit at the tables.">

There are 39 drinks to discover across a 40-day story. Check the **Scrapbook** for regulars’ favourite drinks. After the festival, keep the shop open for daily specials, weekly goals and reunions.

## Install and update

| Where you play | How to start |
| --- | --- |
| Browser | [Open the game](https://zneb21.github.io/chatukcha/) online. Wait for the offline confirmation before playing without a connection. |
| iPad or iPhone | In Safari, open the game and choose **Share** → **Add to Home Screen**. Launch it from the new icon. |
| Android browser | In Chrome, open the game and choose **Add to Home screen** → **Install**. |
| Android app | Use the [Android download page](https://zneb21.github.io/chatukcha/android/) for the latest signed APK. Open the downloaded file and follow Android’s installation prompts. |

To check your version, look at the bottom-right corner of the loading screen or main menu. When an update appears, choose **Update now** while online. On Android, open the downloaded APK to finish the update. **Keep the existing app installed** so Android can update it in place.

### Keep your shop

The browser and Android app have separate saves. Back up your shop before updating, switching devices or clearing browser data.

1. On the main menu, open **My shops and backups**.
2. Select **Back up** under your shop and keep the downloaded JSON file.
3. On the destination device, choose **Use a backup** in an empty slot and select that file. A fresh installation also offers **Use a backup** on the main menu.

<h2><img src="docs/media/sign-look.png" height="44" alt="Look around"></h2>

| | |
|---|---|
| <img src="docs/media/order.png" alt="A customer with round glasses orders at the counter. The button says Make it."> | <img src="docs/media/build.png" alt="The build station, with tubs of toppings, a finished milk tea, ice and a cup sealer."> |
| Reading an order | Building the cup |
| <img src="docs/media/designer.png" alt="A form for designing a drink, with choices for base, flavour, foam and topping."> | <img src="docs/media/ending.png" alt="A group photo of sixteen laughing customers under paper lanterns."> |
| Inventing a drink for the festival | The last night |

## Local development

Use Node.js 24 and the pnpm 10 version pinned in [package.json](package.json).

```sh
git clone https://github.com/zneb21/chatukcha.git
cd chatukcha
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Run `pnpm build` followed by `pnpm preview` to try the production build under `/chatukcha/`.

## Tests and releases

| Command | Purpose |
| --- | --- |
| `pnpm check` | Lint, TypeScript, unit tests and the production build. The tests include recipes, scoring, progress and simulated shop days. |
| `pnpm exec playwright install chromium webkit` | Installs both browser engines for the first test run. |
| `pnpm test:e2e` | Runs Chromium at two tablet sizes and one phone size. Tests cover real gestures, upgrades, save recovery and reloading. |
| `ENGINE=webkit pnpm test:e2e` | Runs the same suite in WebKit from a POSIX shell. |

In PowerShell, run the WebKit suite with the following commands.

```powershell
$env:ENGINE = 'webkit'
pnpm test:e2e
Remove-Item Env:ENGINE
```

The [GitHub Actions workflow](.github/workflows/deploy.yml) checks pushes and pull requests. Only `main` deploys to [GitHub Pages](https://zneb21.github.io/chatukcha/), after the build and both browser jobs pass. [View workflow runs](https://github.com/zneb21/chatukcha/actions/workflows/deploy.yml).

For an Android release, follow the [Android build and signing guide](docs/ANDROID.md). Keep the version in `package.json` and `public/android/version.json` in sync. Attach the signed `cha-tuk-chak.apk` to the latest GitHub release and verify the download **before** pushing the update notice to Pages. Installed apps read that notice to decide when to offer an update.

<details>
<summary><strong>Under the counter · code, art and sound</strong></summary>

Phaser 4 draws the shop. Plain TypeScript handles orders, drink quality and money, so simulated players can run the story without a browser. The renderer uses whole-number zoom on tablets to keep the pixel art crisp.

Even the loading bar is a drink. P’Nok fills the glass as the game files arrive.

<img src="docs/media/loading.gif" width="100%" alt="P’Nok pours tea into a giant glass while a ginger cat watches.">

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
| --- | --- |
| `src/core` | Brewing, scoring, upgrades, story progression and endless play |
| `src/content` | Drinks, customers, dialogue and furniture |
| `src/stations` | Brew, Mix and Build interactions |
| `src/scenes` | Screens, conversations and navigation |
| `src/render` | Palettes, moving liquids, ice and effects |
| `src/platform` | Backups, offline support and Android updates |
| `tools` | Art, sound and balance scripts |

[How the art is made](docs/ART.md) follows the journey from Blender models to shaded pixels. The [case study](docs/CASE_STUDY.md) covers design decisions and lessons from building the game.

</details>

## Credits and licence

Cha Tuk Chak is an unofficial fan project, independent of the brand. The [MIT licence](LICENSE) covers the code. The artwork, music and writing are excluded. Please see [credits](CREDITS.md) for fonts and third-party libraries.
