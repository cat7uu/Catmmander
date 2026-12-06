# Catmmander

## 🎮 [▶ Play Catmmander now](https://cat7uu.github.io/Catmmander/)

**Game link:** https://cat7uu.github.io/Catmmander/

A turn-based nuclear strategy game in the browser. Command America or China, keep your country alive for 52 weeks, and listen to your cat advisor.

## Play locally

Open `index.html` in any web browser. No install or build step is needed.

## Files

- `index.html` – the screens (menu, settings, game)
- `style.css` – the look
- `game.js` – the core game: globe, turns, economy, diplomacy, reports
- `systems.js` – nations acting on their own, decisions and power paths, generals, armed forces, the newspaper and social feed
- `politics.js` – national stability (Collapsing ↔ Flourishing), domestic political events, and the civil war
- `wars.js` – invasions fought over several weeks with flag troops on the globe, peace terms, and moving borders
- `img/flags/` – country flags (from the flag-icons project, MIT license)
- `img/generals/` – portraits of historical commanders (public domain, see `img/generals/CREDITS.md`)
- `lib/` – the globe libraries (D3, TopoJSON) and the world map data, with every nation (`world50.js` is the detailed map loaded when you zoom in; `cities.js` lists major cities)
