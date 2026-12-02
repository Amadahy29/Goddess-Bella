# Goddess Bella — website

## Upload to GitHub (step by step)
1. Create a free account at github.com and sign in.
2. Click **+ → New repository**. Name it `goddess-bella` (or any name). Choose **Public** (free GitHub Pages needs Public). Click **Create repository**.
3. On the new repo page click **uploading an existing file**.
4. Unzip `bella-site.zip` on your computer, open the folder, select EVERYTHING inside (index.html, style.css, app.js, members.html, admin.html, content.json, users.json, images/, tools/, media/, .gitignore) and drag it into the browser. Do NOT upload the `private/` folder.
5. Click **Commit changes**.
6. Go to **Settings → Pages**. Under "Build and deployment" choose **Deploy from a branch**, branch **main**, folder **/ (root)**, click **Save**.
7. Wait 1–2 minutes. Your site is at `https://YOUR-USERNAME.github.io/goddess-bella/`.

## Adding new pics / videos
1. In GitHub open the repo, go to `media/` → **Add file → Upload files**. Put blurred teasers in `media/thumbs/`. Commit.
2. Open the site's `admin.html`, log in as admin, fill the form, click **Generate entry**, copy the result.
3. In GitHub open `content.json` → pencil icon → paste the entry inside the `[ ]` list (comma between entries) → **Commit changes**. Live in ~1 minute.

## Logins
- `private/logins.csv` holds the 2 admin + 50 fan passwords. Keep it private; share each fan only their own line.
- To reset everyone: run `python3 tools/make_users.py`, then re-upload `users.json`.

## IMPORTANT security notes
- GitHub Pages is static. The login is a **gate, not real security**: anyone who is technical can read `content.json` and any file in a Public repo.
- Never upload paid or explicit full-length content to the repo. Host paid media on a paywalled platform (Clips4Sale, iWantClips, OnlyFans, etc.) and put only teasers and the buy/“Open” links here.
- GitHub's terms restrict sexually explicit content in repos. Keep the site to non-explicit teasers.
- For real per-fan logins and protected files, use a backend such as Supabase or Cloudflare Access.
