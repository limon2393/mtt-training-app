# Accounts and admin dashboard: setup (about 15 minutes)

Until step 4 is done the app works exactly as before, without sign-in, so you can merge this code first.

## 1. Create the Supabase project (free)
1. Go to https://supabase.com, sign up, then **New project**.
2. Name: `mtt-trainer`. Region: **Southeast Asia (Singapore)** (closest to Bangladesh). Pick a database password and save it somewhere.

## 2. Create the tables
1. In the project, open **SQL Editor → New query**.
2. Open `supabase/setup.sql` from this repo and copy everything into the editor.
3. On the **last line**, replace `your-email@gmail.com` with the email you will use to sign in as admin.
4. Press **Run**. You should see "Success. No rows returned".
   (To add another admin later, run: `insert into public.admins (email) values ('their@email.com');`)

## 3. Google sign-in
1. Go to https://console.cloud.google.com → create a project (any name).
2. **APIs & Services → OAuth consent screen**: User type **External**; app name "Poker MTT Trainer"; your email as support and developer contact. Save.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID** → type **Web application**.
   - Authorized JavaScript origins: `https://mtt-training-app.vercel.app`
   - Authorized redirect URIs: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
     (copy the exact URL from Supabase → **Authentication → Sign In / Providers → Google**, where it is shown as "Callback URL")
4. Copy the **Client ID** and **Client secret**.
5. In Supabase: **Authentication → Sign In / Providers → Google** → enable, paste both, save.
6. Back in Google: **OAuth consent screen → Publish app** (so anyone can sign in, not only test users).

## 4. Connect the app
1. Supabase → **Project Settings → API** (or the **Connect** button): copy the **Project URL** and the **anon / publishable key**.
2. Put them in `js/config.js` (or send them to Claude to commit). The anon key is meant to be public; the database rules protect the data.
3. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://mtt-training-app.vercel.app`
   - Redirect URLs: add `https://mtt-training-app.vercel.app/**` and `https://mtt-training-app-*.vercel.app/**` (preview deploys)
4. Vercel → project → **Settings → Environment Variables**: add `SUPABASE_URL` and `SUPABASE_ANON_KEY` with the same two values, then redeploy. This makes the screenshot check (Gemini) work only for signed-in users, protecting your free quota.

## 5. Email + password sign-ups (later)
Sign-in is Google only for now. To add email + password later: set up a free email sender in Supabase (Authentication → Emails → SMTP Settings, e.g. Brevo), then set `emailLogin: true` in `js/config.js`. Supabase's built-in sender only delivers 2 emails per hour to your own team, so it can't serve real users.

## Using it
- App: users must sign in with Google. They stay signed in until they log out (account button, top right). Progress saves to their account and follows them to any device.
- Dashboard: `https://mtt-training-app.vercel.app/admin.html`. Sign in with your admin email. You see total users, online now (active in the last 2 minutes), active today / 7 / 30 days, new sign-ups, spots solved, 30-day charts and the user list. It refreshes every 30 seconds.

Free-plan note: Supabase pauses a free project after a week with no activity. Opening the app at least once a week keeps it awake.
