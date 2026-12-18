# Pink Archive

A static image-archive site with an admin panel, backed by Firebase (Firestore + Auth). No build step, no dependencies. Images stay on the host you link to; nothing is uploaded.

## Repo structure

```
pink-archive/
├── public/                 # everything served to visitors
│   ├── index.html          # public site
│   ├── admin.html          # admin panel (noindex)
│   ├── monitor.html        # problem monitor (noindex)
│   ├── css/style.css
│   ├── js/
│   │   ├── firebase-config.js   # YOUR Firebase web keys (public by design)
│   │   ├── app.js               # public site logic
│   │   ├── admin.js             # admin panel logic
│   │   ├── monitor.js           # problem monitor logic
│   │   ├── reporter.js          # silent error reporter -> Firestore "problems"
│   │   └── clean.js             # safe-HTML cleaner for articles
│   └── data/data.json      # fallback data when Firestore is not configured
├── firestore.rules         # security rules (set your admin email!)
├── firestore.indexes.json
├── firebase.json           # hosting + firestore config
├── .firebaserc             # Firebase project id
└── .github/workflows/deploy.yml   # optional auto-deploy on push to main
```

## Setup (about 10 minutes, free Spark plan is enough)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
2. Project settings → Your apps → **Web (`</>`)** → register. Paste the config into `public/js/firebase-config.js`.
3. Build → **Firestore Database** → Create database (production mode).
4. Edit `firestore.rules`: replace `YOUR_ADMIN_EMAIL@gmail.com` with your admin email.
5. Build → **Authentication** → Sign-in method → enable **Email/Password**. Users tab → Add user (the same admin email + a password).
6. Authentication → Settings → **Authorized domains**: add your site domain (`<project-id>.web.app` is already included).
7. Put your project id in `.firebaserc` (and in `.github/workflows/deploy.yml` if you use it).

## Deploy

```bash
npm i -g firebase-tools
firebase login
firebase deploy            # hosting + rules
```

Or push to GitHub: the workflow deploys on every push to `main`. Create the `FIREBASE_SERVICE_ACCOUNT` secret with `firebase init hosting:github`, which sets it up for you.

Any static host also works (Netlify, GitHub Pages): publish the `public/` folder, then publish the rules with `firebase deploy --only firestore:rules`.

## Local preview

```bash
firebase emulators:start --only hosting     # or: npx serve public
```

## Using it

- **/admin.html**: sign in with the admin email.
  - *Add by link*: paste image links (one per line) and categories. Google Drive and Dropbox share links are converted.
  - *Manage images*: edit title, link, categories, license, Popular tag, description (`#` line = heading, blank line = new section).
  - *People pages*: each category is a person: article editor plus Instagram, YouTube, X, Facebook, TikTok, website links (https).
  - *Site text*: site name, footer, default license.
- **/monitor.html** (admin only): visitors' browsers silently report broken images and script/database errors to Firestore `problems`. Filter, re-check, copy, mark fixed, or **Scan all images now**.

## Security notes

- Only the admin email can write content or read/delete problem reports; visitors can only add small, validated reports.
- Firebase web keys in `firebase-config.js` are not secrets; the rules are what protect your data.
- Article HTML and links are sanitised (`clean.js`); only `https://` links are allowed.
