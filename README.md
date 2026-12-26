# Portfolio

Shailesh Jaiswal's portfolio: a macOS-style desktop with every video laid out on a timeline you can scrub.
Live at https://shaileshcrafts.github.io/portfolio/

It is a static site. There is no build step: change a file, push to `main`, and GitHub Pages updates in a minute or so.

## Add or change a video

Open `data.js`. Copy a line in `videos`, paste the YouTube id, and set the title and length in seconds:

```js
{ id: 'f6yCZayRz48', title: 'Kaido AI', group: 'saas', seconds: 33 },
```

Add `vertical: true` for Shorts. The order in the file is the order inside each group on the timeline, and the first video plays first.
Contact details, resources, tools and folder names are in the same file.

## Preview on your computer

YouTube refuses to play inside a page opened straight from disk, so run a small server in this folder:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it does |
|---|---|
| `data.js` | Videos, links, contact details |
| `index.html` | Page structure |
| `styles.css`, `about.css` | Desktop and windows; the About page |
| `script.js` | Timeline, windows, search |
| `assets/og.jpg` | Picture shown when the link is shared |

The font is [Inter](https://rsms.me/inter/) (SIL Open Font License, `assets/fonts/INTER-LICENSE.txt`). Apple's SF Pro is used instead on devices that have it.
The previous version of the site is on the `old-version` branch.
