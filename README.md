# Fish Finger

Hyper-casual reflex + haptic (ASMR) game for Android. Hold your finger on the water: fish come and nibble, gold piles up and the multiplier climbs (x1 → x2 → x5 → x10). Big shadows pass in the deep – a ray, a dolphin, or the shark. When the shark attacks, lift your finger within ~1 second (Close Call bonus in the last 0.25 s).

- Engine: single-file HTML5 Canvas game (`src/js/*.js` + `src/template.html` → `python tools/build.py`) inside an Android WebView.
- State machine: `Idle`, `Feeding`, `ShadowPassing`, `SharkAttack`, `Bitten`, `RoundWon` (`src/js/60_game.js`).
- `FeedbackManager` (visual + procedural audio + haptic patterns): `src/js/45_fx.js`.
- `AdManager` (JS, mock in the browser) `src/js/50_ads.js`; native AdMob in `app/src/main/java/.../AdManager.java`. No interstitials during the first 3 rounds.
- Levels: Shop Tank, Coral Reef (jellyfish), Night Ocean (only the fingertip is lit), Neon Aquarium (fake shadows + electric eel).
- Languages: TR, EN, ES, DE, FR, PT, RU, IT – defaults to the phone language.

```
src/
  template.html        UI screens and styles
  js/00_core.js        canvas, helpers, save data
  js/05_i18n.js        translations
  js/10_audio.js       procedural Web Audio sounds
  js/20_levels.js      level config, fish species, cosmetics
  js/30_scene.js       top-down water scene, caustics, decor
  js/40_creatures.js   fish, shadows, shark, jellyfish, eel
  js/45_fx.js          effects, haptics, FeedbackManager
  js/50_ads.js         AdManager (JS side)
  js/60_game.js        state machine, input, render loop
  js/70_ui.js          menus, shop, HUD, boot
tools/build.py         bundles everything into dist/index.html and the app assets
```

Build: `python tools/build.py`, then `gradlew bundleRelease` (JAVA_HOME = Android Studio jbr).

Privacy policy: https://erhancppur-oss.github.io/FishFinger/privacy.html
