# Vedansh Khadke, portfolio

A single-page site in plain HTML, CSS and JavaScript. There is no build step.

## Run it locally

JavaScript modules do not load from a double-clicked file, so use a small server:

```
python -m http.server 5173
```

Then open http://localhost:5173.

## Live site

https://vedansh-khadke.github.io/

GitHub Pages serves the `main` branch. Push to `main` and the site updates.

## Change the content

| What | Where |
| --- | --- |
| All text | `index.html` |
| Hero questions and answers | The `.ask` buttons in `index.html`, and `ANSWERS` in `js/main.js`. The block pictures are `PICTURES` in `js/blocks.js`. |
| Repository or live links | `index.html`: the `class="link"` line in each project |
| Roles and dates | `index.html`: `data-from` and `data-to` on each item in `.roles`. The tower reads them. |
| Tools in the project map | `NODES`, `EDGES` and `SAY` in `js/graph.js` |
| Which project or role used a skill | `USES` in `js/main.js` |
| Colours | The tokens at the top of `css/site.css`. Coral marks a question, aqua an answer. |

If you change the first or last month, also update `month()` and `page.months` in `js/main.js`.

## Files

- `js/main.js`: theme, hero, tickets, windows, skills and clock
- `js/blocks.js`: the 111 Three.js blocks (75 months, plus 36 for roles and milestones)
- `js/graph.js`: the project map
- `js/scenes.js`, `js/type.js`: the animated windows and typing
- `css/windows.css`: the product windows

The mentor window is recreated from the real app with sample data. The chatbot and job portal windows are illustrations with sample data.

## Licences

Bricolage Grotesque and JetBrains Mono use the SIL Open Font License. Three.js uses the MIT License. The licence files sit beside each one in `assets/`.
