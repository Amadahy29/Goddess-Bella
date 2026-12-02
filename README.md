# Goddess Bella — Secure site with per-video purchases (Supabase + GitHub Pages)

Members log in, tap **Buy** on a video, pay on Revolut with a reference code, and Bella/admin taps **Mark paid**. Only then does that ONE video unlock for that member. About 20 minutes to set up.

## Part 1 — Backend (Supabase, free plan is enough)
1. supabase.com -> sign up -> **New project** (name, strong DB password, nearby region). Wait ~2 min.
2. **SQL Editor -> New query**, paste all of `supabase/setup.sql`, **Run**. Should say "Success".
3. **Authentication -> Providers -> Email**: turn OFF "Allow new users to sign up" and OFF "Confirm email".
4. **Project Settings -> API**: copy the Project URL, the anon public key, and (secret) the service_role key.

## Part 2 — Connect
5. Edit `config.js`: paste URL + anon key. Check `REVOLUT_USER` (revolut.me/**bellaa**), `THRONE_URL`, currency.
6. Create the 52 logins on your own computer (Python 3):
   ```
   export SUPABASE_URL="https://YOUR-PROJECT-ID.supabase.co"
   export SUPABASE_SERVICE_KEY="paste-service-role-key"
   python3 tools/create_users.py
   ```
   Passwords land in `private/logins.csv`. Never upload that file or the service key.

## Part 3 — GitHub Pages
7. New **Public** repo -> upload everything here EXCEPT `private/` -> Commit.
8. **Settings -> Pages** -> Deploy from branch `main` / root. Live in ~2 minutes.

## How a sale works
1. Member logs in at `members.html`, taps **Buy · €15** on a video.
2. A box shows the price, a 6-character **reference code**, and a **Pay with Revolut** button (amount + code pre-filled when Revolut supports it; if not, the member types them in).
3. In `admin.html` -> **Payments to confirm**, Bella/you see: member name, video, price, reference. When the Revolut payment with that reference note arrives, tap **Mark paid**.
4. The member refreshes: the video shows **▶ Play**. Access is enforced by the database, not just hidden buttons.
- **Reject/Revoke** removes a purchase (wrong or refunded payment).
- Tips via Throne are offered as an alternative; the member messages the bot with username + reference, and you mark it paid by hand.

## Adding videos
`admin.html` -> Add new item -> title, price (euros, numbers only), blurred teaser image, full file -> **Upload & publish**. Teasers are public; full files are private and only open for members who paid.

## Notes and limits
- Free Supabase: 1 GB storage, 50 MB per upload. For bigger videos use the "external link" field (a hosted link the buyer gets after paying).
- Payment confirmation is manual. It is automatic only with a payment processor that supports webhooks AND accepts this kind of content (Stripe/PayPal usually don't). Ask me if she gets one and I'll wire it in.
- Revolut can restrict accounts used for adult income. Check their current terms and keep records.
- Upgrading from the earlier setup.sql: run the new file in a fresh Supabase project (easiest). Re-run `create_users.py` there.
- GitHub's rules limit explicit content in repositories; media stays in Supabase, but keep the pages themselves non-explicit.
- Safety: service_role key never in an uploaded file; `private/` never uploaded.
