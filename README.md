# Receipt Studio (Static GitHub Pages)

A mobile-friendly, single-page web app that fills your `Bill.pdf` receipt template and downloads the completed PDF directly in the browser. No backend, no Flask, just HTML, CSS, and JavaScript.

## Folder Structure

```
.
├── index.html
├── README.md
└── assets/
    ├── app.js
    ├── styles.css
    ├── Bill.pdf
    └── opensans.ttf
```

## How It Works

- The UI lives in `index.html`.
- `assets/app.js` uses pdf-lib in the browser to:
  - Load `assets/Bill.pdf`
  - Place text at specific coordinates
  - Export a new PDF for download
- `assets/styles.css` handles the responsive design.

## Run Locally (Live Server)

You must run a local server because browsers block PDF loading on `file://`.

### Option 1: Python
```bash
python -m http.server 8000
```
Open:
```
http://localhost:8000
```

### Option 2: VS Code Live Server
1. Install the Live Server extension.
2. Right-click `index.html` -> Open with Live Server.

## Deploy on GitHub Pages

1. Push this repo to GitHub.
2. Go to Settings -> Pages.
3. Source: Deploy from a branch.
4. Branch: `main` (or `master`), folder: `/root`.
5. Save. The page will appear at the URL GitHub gives you.

## Editing the Template (Field Positions)

The draw positions are defined in `assets/app.js`:

```js
const FIELD_POSITIONS = {
  receipt_no: { x: 140.0, y: 280.7, maxWidth: 240.0, align: "left" },
  date: { x: 442.0, y: 280.7, maxWidth: 140.0, align: "left" },
  billed_to: { x: 130.0, y: 260.8, maxWidth: 400.0, align: "left" },
  address: { x: 130.0, y: 240.6, maxWidth: 400.0, align: "left" },
  purpose: { x: 130.0, y: 220.3, maxWidth: 400.0, align: "left" },
  amount: { x: 520.0, y: 190.0, maxWidth: 110.0, align: "right" },
};
```

If you change the PDF layout, adjust these values.

## Notes

- Amounts are formatted as `Rs. 00,00,000/-`.
- If `opensans.ttf` fails to load, the app falls back to Helvetica.
- Keep file names exactly the same unless you update paths in `assets/app.js`.

## Troubleshooting

**Error: Failed to generate PDF**
- Make sure you are not opening the page with `file://`.
- Ensure `assets/Bill.pdf` and `assets/opensans.ttf` exist.
- Run the site using a local server or GitHub Pages.

---

If you want a different layout, colors, or more fields, just tell me.
