# eScript Studio

A Rise-style e-learning authoring tool that runs entirely in your browser. You don't need a server, a database or an install.

- **Build courses** with a course outline and lessons. You edit text right on the page, the way learners will see it.
- **19 blocks** in 5 groups:
  - Text: text, statement, quote, list, button
  - Images and media: image, gallery, video
  - Interactive: tabs, accordion, process, timeline, flashcards, labeled graphic
  - Knowledge check: multiple choice, sorting activity, branching scenario
  - Structure: divider, plus a Continue divider that holds back the content below it
- **Hover toolbar on every block:** change the style, open settings (background, spacing), move it, duplicate it or delete it. Use the **+** between blocks to open the block library.
- **Theme:** an accent colour and one of four fonts.
- **Preview** shows the course as a learner sees it.
- **Export → Web (.zip):** unzip the file and open `index.html`, or upload the folder to any web host or LMS that accepts web content.
- **Backup / import:** an `.escript` file holds a course and all its media. Use it to move courses between browsers or computers.

Courses are saved in your browser (IndexedDB). Clearing site data deletes them, so download a backup of anything important.

## Run it

Open `index.html` through any static web server, for example:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000.

### GitHub Pages

1. In the repo, go to **Settings → Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Pick **main** and **/ (root)**, then save.

The app goes live at `https://<user>.github.io/escript-studio/`.

## Files

| File | What it does |
| --- | --- |
| `js/player.js`, `css/player.css` | The learner player. Copied as-is into every export. |
| `js/blocks.js` | The block catalog: defaults, styles and the in-place editors. |
| `js/store.js` | IndexedDB storage, media, backup and restore. |
| `js/app.js`, `css/app.css` | The editor: dashboard, outline, lesson editor, preview and export. |
| `js/sample.js` | A sample course that uses every block. |

No build step. Everything is plain JavaScript, so exported courses also open straight from a folder (`file://`).

## Roadmap

- SCORM 1.2 / 2004 export (completion and quiz score)
- Undo / redo
- Course templates and duplicating blocks across lessons
