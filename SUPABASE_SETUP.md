# Toastmasters: Remote Grammarian Setup

This patch was built specifically from **toastmasters-christmas-updated.zip**, the latest uploaded `christmas-tree` source snapshot. It keeps the updated Christmas tree scene, sound effects, music, quality settings, and 100-point scoring system intact. Reindeer animation is **not** part of this patch.

## 1. Verify the exact project before changing files

- Be on the `christmas-tree` branch and run `git status`; save/commit any in-progress edits.
- Copy `toastmasters-christmas-updated-admin.patch` into the **root** of the React project.
- Run `git apply --check .\toastmasters-christmas-updated-admin.patch` in PowerShell.
- Only if the command finishes **with no errors**, run `git apply .\toastmasters-christmas-updated-admin.patch`.
- After applying the patch, run `npm install @supabase/supabase-js` then `npm run dev`.

If you see `patch does not apply`, **do not** force it; the files have changed again. Upload a new ZIP instead. A `.patch` file in the root will show as untracked; don't commit it accidentally.

## 2. Create Supabase and seed the PostgreSQL database

1. Create a free project at https://supabase.com/dashboard.
2. In the dashboard choose **SQL Editor**. Paste and run `supabase/schema.sql`. This creates `meeting_state`, `meeting_admins`, an atomic `adjust_word_count()` function, RLS policies, and a Realtime publication entry.
3. In **Authentication → Users**, create your intended admin account with an email and password. Copy its **User ID (UUID)**. Never send your password here.
4. In SQL Editor, run this command, replacing only the UUID:

   ```sql
   insert into public.meeting_admins (user_id)
   values ('REPLACE-WITH-REAL-USER-UUID')
   on conflict do nothing;
   ```

Only the users whitelisted in `meeting_admins` can edit the meeting row. The public presentation may **read**, but cannot **write**.

## 3. Configure the frontend

In PowerShell (at the project root):

```powershell
Copy-Item .env.example .env.local
notepad .env.local
npm install @supabase/supabase-js
npm run dev
```

Fill in `.env.local` with the **Project URL** and **publishable key** from Supabase → Project Settings → API Keys:

```ini
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
```

**Never** put a secret/service-role key in the client or Git. Keep `.env.local` untracked. The included `.gitignore` excludes `.env` and `.env.*` except `.env.example`.

## 4. Check on two browser windows

- `http://localhost:5173/` — Christmas scene (live, read-only counter).
- `http://localhost:5173/admin` — lightweight login + Grammarian controls. Sign in using your admin user.
- Click +1. Watch the counter and tree light percentage change in the presentation window without a reload.
- Try Undo, edit the Word of the Day, refresh the presenter window, and verify it loads the saved value.
- Try opening `/admin` signed out: no write controls should be accessible.
- At 20/20, increment stops; the reindeer animation comes later.
- **Important:** The **Restart** button on the 3D presentation resets topic/timer state only. To reset the shared Word of the Day counter, use **Reset count** on `/admin`.

## 5. Deployment and free-tier caveats

On Vercel set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables and deploy again. `vercel.json` rewrites `/admin` to the SPA index. Both windows need access to the same Supabase project over the internet to sync from separate computers.

Supabase free projects can be paused after inactivity. Before a live meeting, test your database, authentication, both screens, and the real-time updates. If Supabase isn't **configured**, the original local word buttons and keyboard W shortcut still work; if it's configured but **offline**, the presenter shows a connection issue instead of silently allowing unsynchronized edits.

## 6. Scope of this patch

- **Included**: `/admin`, Supabase Auth, database SQL and RLS, live Word of the Day counter/meaning and +1/-1 controls, local-mode fallback, Vercel SPA route.
- **Preserved**: 3D tree, music, render quality, audio, ornament choices, timer, star finale, 100-point lighting logic.
- **Not included**: reindeer model, cookies/table, sign, weight milestones, finale catastrophe. Those should be built after live sync works.
