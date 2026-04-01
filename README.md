# Receipt Studio (Static Web + Firestore)

A mobile-friendly receipt generator that fills your `Bill.pdf` template, downloads the PDF in the browser, and saves receipt metadata to Firebase Firestore. Includes a history page with search, sort, and re-download.

## Features

- Generate a receipt PDF in the browser (no backend).
- Save receipt metadata to Firestore.
- Auto-unique receipt numbers (checks Firestore).
- History page with search, sort, expandable details, and re-download.

## Folder Structure

```
.
├── index.html
├── history.html
├── README.md
├── GIT_UPLOAD.md
└── assets/
    ├── app.js
    ├── history.js
    ├── firebase-config.js
    ├── styles.css
    ├── Bill.pdf
    └── opensans.ttf
```

## Firebase Setup (Firestore Only)

1. Create a Firebase project.
2. Enable **Cloud Firestore** (Test mode for local development).
3. Update `assets/firebase-config.js` with your project settings.
4. Firestore rules for testing (do not use in production):
   ```js
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if true;
       }
     }
   }
   ```

Notes:
- PDF files are **not** uploaded to Storage; only receipt metadata is stored.
- Firebase config keys are public by design; secure access via Firestore rules.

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

## Pages

- Generator: `index.html`
- History: `history.html`

## Upload to Git / GitHub

See `GIT_UPLOAD.md` for step-by-step commands to push this repo to GitHub.

## Deploy on GitHub Pages

1. Push this repo to GitHub.
2. Go to Settings -> Pages.
3. Source: Deploy from a branch.
4. Branch: `main` (or `master`), folder: `/root`.
5. Save. The site will appear at the URL GitHub gives you.

History page will be available at `/history.html`.

## Editing the Template (Field Positions)

The draw positions are defined in `assets/app.js` and `assets/history.js`:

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

## Troubleshooting

**PDF fails to generate**
- Make sure you are not opening the page with `file://`.
- Ensure `assets/Bill.pdf` and `assets/opensans.ttf` exist.
- Run the site using a local server or GitHub Pages.

**Firestore writes/reads fail**
- Verify `assets/firebase-config.js`.
- Check Firestore rules.
- Open DevTools console for permission errors.

---

If you want pagination, auth, or Storage uploads later, just say the word.
