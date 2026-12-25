# Setting up accounts for two people

This turns Opus from one-phone-only into a shared kitchen: each person signs in on their own phone with the same link. The fridge, grocery list and cookbook are shared. Meals, weight, steps and goals are per person, and each of you can see the other's. Claude runs through your own server, so neither phone holds the API key.

Everything below is clicking in websites. It takes about 20 minutes, once. Supabase's free plan is plenty for two people.

## 1. Create the Supabase project
1. Go to https://supabase.com, sign up (GitHub sign-in is easiest), and click **New project**.
2. Name it `mise`, pick a region near you (West US for Phoenix), and set a database password. Save it in your password manager. Opus doesn't need it, but Supabase will ask for it if you ever manage the database directly.
3. Wait about a minute for it to finish setting up.

## 2. Create the tables
1. In the left menu, open **SQL Editor**, then **New query**.
2. Open `supabase/migrations/20261215000000_mise.sql` from this project, copy all of it, paste it in, and click **Run**. You should see "Success. No rows returned".

This creates the household, member and item tables and the rules that keep each person's tracking theirs. It's safe to run again.

## 3. Sign-in settings
In **Authentication**:
- **URL Configuration:** set **Site URL** to `https://rvasisht7.github.io/mise-cookbook/` and add the same address under **Redirect URLs**. Password-reset emails link back there.
- **Sign In / Providers → Email:** leave Email on. *Confirm email* is your choice:
  - **On** (safer): after creating an account you tap a link in your email, then sign in.
  - **Off** (simpler): you can sign in right away. This is fine because you'll turn off new sign-ups in step 8.

## 4. Give the server your Claude key
**Edge Functions → Secrets**, then add:

| Name | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | your key from console.anthropic.com (set a monthly spending limit there) |
| `ALLOWED_EMAILS` | both of your emails, comma separated, for example `ritvik@…,cosette@…`. Only these accounts can use Claude. |

## 5. Collect four values
- **Project URL** and **Publishable key** (it may be called *anon public key*): Project Settings → API Keys (or the Connect button at the top). Both are safe to be public; the database rules protect the data.
- **Project ID** (Reference ID): Project Settings → General. It's also the part before `.supabase.co` in the URL.
- **Access token:** click your avatar → Account → **Access Tokens** → *Generate new token*. Treat this one like a password.

## 6. Put them in GitHub
In the `mise-cookbook` repo: **Settings → Secrets and variables → Actions**.

**Variables** tab → *New repository variable*, three times:

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_KEY` | the Publishable / anon key |
| `SUPABASE_PROJECT_ID` | the Project ID |

**Secrets** tab → *New repository secret*:

| Name | Value |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | the access token |

## 7. Push the new version
From Terminal, in the project folder:

```bash
cd ~/Desktop/mise
git add -A
git commit -m "Two-person accounts, link import, cuisine filter, ratings"
git push
```

The **Actions** tab runs three jobs: build (with the tests), deploy the site, and deploy the server functions. When all three are green, the app at your link has sign-in.

## 8. Both of you sign in, then lock the door
1. **You:** open the app → *Create account* → *Start a new one*. Everything already on your phone moves into the new kitchen.
2. Go to **Settings** (gear icon on Discover) → **Share invite**.
3. **The other person:** opens the same link → *Create account* → *Join with a code* → types the code.
4. Back in Supabase: **Authentication → Sign In / Providers → turn off "Allow new users to sign up"**. Now nobody else can make an account on your server, even though the link is public.
5. Each of you: Safari → Share → **Add to Home Screen**.

## Day to day
- Changes show up on the other phone within a second or two. If a phone was asleep, it catches up when you open the app.
- Offline? Keep using it. A small "Offline" note appears and everything syncs when you're back.
- In **Track**, tap the other person's name at the top to see their day (view only).
- Ratings are per person. **Cookbook → Top rated** sorts by your average and shows both.
- "Cooking for" switches are per person: turning a guest on only changes your Discover.

## Import from Instagram with fewer taps (optional)
iPhone can't share straight into a home-screen web app, but a Shortcut can:
1. Open the Shortcuts app and create a new shortcut.
2. Add **Receive URLs from Share Sheet**.
3. Add **Open URLs**, set to `https://rvasisht7.github.io/mise-cookbook/#/import?url=` followed by the *Shortcut Input* variable.
4. Name it "Add to Opus".

In Instagram: Share → **Add to Opus**, and the import starts on its own. (It opens in Safari, so sign in there once.)

If a reel won't import from its link (private posts, or the caption has no recipe), use **Screenshots** or **Screen recording** on the Add recipe screen instead.

## If something goes wrong
- **"Couldn’t reach your kitchen" on open:** check that `SUPABASE_URL` and `SUPABASE_KEY` are set as **Variables** (not Secrets), then re-run the workflow (Actions → latest run → Re-run all jobs).
- **Claude features say the server has no key:** add `ANTHROPIC_API_KEY` in Edge Functions → Secrets. No redeploy needed.
- **"This account isn’t allowed to use the server":** the email isn't in `ALLOWED_EMAILS`.
- **The functions job fails:** check that `SUPABASE_ACCESS_TOKEN` is a **Secret** and `SUPABASE_PROJECT_ID` a **Variable**, and that the token hasn't expired.
- **Want to test without Supabase?** `npm run mock-server` in one Terminal tab, then `VITE_MOCK_SERVER=http://localhost:8787 npm run dev` in another. Open it in two different browsers to act as two people.

## Apple Health (steps and Apple Watch calories)

1. Supabase → SQL Editor → New query → paste all of `supabase/migrations/20261224000000_health.sql` → Run. (One time. Safe to re-run.)
2. Push to GitHub. The workflow deploys the new `health` function.
3. On each phone: Opus → Settings → Apple Health → Connect Apple Health, then follow the Shortcut steps shown there. Each person makes their own Shortcut with their own key.
