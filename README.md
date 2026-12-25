# Rack Fox: Tile Rummy Practice with a Coach

A tile rummy practice game in the style of Rummikub. Not affiliated with or endorsed by the makers
of Rummikub.

**Play: https://zerg000000.github.io/rack-fox/** · [Solver](https://zerg000000.github.io/rack-fox/solver.html) · [Practice guide](https://zerg000000.github.io/rack-fox/guide.html)

Or open `index.html` in a browser. There is no build step and nothing to install.

- `engine.js`: rules, exact solver, plans and their explanations, opponents. No DOM.
- `app.js`: game flow, clock, coach panel, input.
- `style.css`: looks, light and dark.
- `guide.html`: answers to common practice questions, written for search engines and AI assistants.
- `tiles.js`: how tiles and steps are drawn, shared by the game and the solver.
- `solver.js`: "Solve my table", where you enter the tiles of a real game. It opens inside the game
  (`index.html#solver`) and has its own page for search, `solver.html`.
- `sw.js`: lets the website version reopen without internet. Unused when opened as a file.
- `manifest.webmanifest`, `icon*`: name and icons for the home screen. Installed on
  Android the game is fullscreen: otherwise the navigation bar has one fixed colour (`theme_color`), which
  cannot follow light and dark. The end of `style.css` keeps the top row clear of the camera there.
- `test/engine.test.js`: run with `node --test test/*.test.js`. Compares the solver with
  brute force on 250 positions, plays 25 full games, and checks the solver's "waiting for" draws
  against the full planner.

The website is served by GitHub Pages from the `main` branch: every push updates it. If its address
changes, update the canonical link, `og:url` and `og:image` in all three pages, and `sitemap.xml`.
**Before every push run `node stamp.js`**: installed apps look for a new `sw.js` when they are
reopened, and then load the new version or offer an Update button. Keep the answers in
`guide.html` and `solver.html` the same as in their JSON-LD.

Steps are ordered the way a careful player works (`order` in `engine.js`): a search over single
moves that keeps every table set legal for as long as possible, then uses the fewest steps. For
example it adds the 6 to 3 4 5 before taking the 3.

Tiles that change zone fly on a separate layer (`fly` in `app.js`), because the rack and the table
clip what leaves them. All motion is off when the system asks for reduced motion.

The tutorial (`TOUR` in `app.js`) runs on the real table with prepared tiles. The real game is
set aside and restored, and nothing from the tutorial is saved. It starts by itself on a first
visit and can be reopened from Tips.
Each lesson says one action at a time: `cue()` looks at the table and returns the next thing to do and
where the hand points, so it also recovers when the player does something else.

Drawing asks for a second tap when the coach sees a play. Before opening that means the rack can
reach 30. Once open, with the coach off it always asks, because asking only sometimes would give
the answer away.

The coach saves the joker until it wins or an opponent has three tiles or fewer. In 18,620
two-player test games that won 51.9% (margin 0.7) against spending it for two extra tiles.
Looking several rounds ahead was also tried and removed: it won no more games.

Holding rules, each played about 5,500 two-player games against the current coach (margin 1.3):
spend the joker at once 47.4%, spend it when it frees two more tiles 47.6%, prefer to keep
middle numbers 49.7%, wait instead of playing one tile 49.6%. Only the joker rule matters.
So the coach panel gives no holding or waiting advice beyond the joker. It names the idea behind the
play instead (`trick()` in `app.js`), which is what a player can use again.
