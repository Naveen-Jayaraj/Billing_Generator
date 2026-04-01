# Upload This Project to GitHub

Use these commands in the project root (`Automated_Billing`).

## 1) Initialize Git (first time only)
```bash
git init
git add .
git commit -m "Initial commit"
```

## 2) Create a GitHub repo
Create an empty repository on GitHub (no README, no .gitignore).

## 3) Add the remote and push
```bash
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 4) Update later
```bash
git add .
git commit -m "Update"
git push
```

## Notes
- `assets/firebase-config.js` contains your Firebase config. This is okay to commit, but your Firestore rules must protect your data.
- If you prefer to keep it private, you can avoid committing it and copy it after cloning.
