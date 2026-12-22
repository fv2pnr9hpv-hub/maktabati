# Maktabati (مكتبتي)

**English** | [العربية](./README.ar.md)

A personal Arabic book library: track the books you own, keep a wishlist, see reading statistics, and add books by photographing their covers or uploading pictures.

Built with Next.js, Neon Postgres, Better Auth for sign-in, and Vercel AI Gateway for reading book covers.

## Screenshots

| Sign in | Create account |
| --- | --- |
| <img src="./login.png" alt="Maktabati sign-in screen" width="280"> | <img src="./signup.png" alt="Maktabati create-account screen" width="280"> |

## Setup (one time only)

### 1. Upload the code to GitHub
1. On github.com, create a new empty repository (for example `maktabati`).
2. On the empty repository page, click the **uploading an existing file** link.
3. Open the unzipped `maktabati` folder, select everything inside it (Ctrl+A on Windows, Cmd+A on Mac), and drag it all into the upload box.
4. Wait until the file list stops growing, then click **Commit changes**.
5. Check that the repository's main page shows `app`, `components`, `lib`, `public`, `package.json`, and `setup.sql`.

### 2. Import the repository into Vercel
1. Go to vercel.com and sign up with **Continue with GitHub**.
2. Click **Add New → Project**, find the repository, and click **Import**.
3. Leave the settings as they are and click **Deploy**. The first deployment may fail, or the app may not work yet, because there is no database. This is expected.

### 3. Add the database
1. In the Vercel project, open the **Storage** tab, click **Create Database**, choose **Neon**, accept the free plan, and click **Connect**.
2. This adds `DATABASE_URL` to the project automatically.

### 4. Create the tables (run `setup.sql`)
`setup.sql` creates the tables the app needs in your empty database. Run it once, after Neon is connected.

1. **Copy the file:** in your GitHub repository, click `setup.sql`, then click the **Copy raw file** button (two overlapping squares) at the top right of the file.
2. **Open Neon:** in the Vercel project, open the **Storage** tab, click your Neon database, then click **Open in Neon**.
3. **Run it:** in the Neon menu on the left, click **SQL Editor**. Delete any example text, paste the copied contents, and click **Run**. A success message appears at the bottom.
4. **Check it worked:** click **Tables** in the left menu. You should see 7 tables: `user`, `session`, `account`, `verification`, `books`, `user_settings`, and `reading_goals`.

- Running it twice is safe: every statement uses `IF NOT EXISTS`, so a second run changes and deletes nothing.
- If sign-up shows an error later, the script probably ran in a different database. Check that the database selected at the top of the SQL Editor is the one connected to your Vercel project, then run it again there.

### 5. Add the sign-in secret
1. Open **Settings → Environment Variables** and add:
   - Name: `BETTER_AUTH_SECRET`
   - Value: a random string of at least 32 characters (you can generate one at generate-secret.vercel.app/32)
2. Enable **Production** and **Preview**, then click **Save**.

### 6. Redeploy
1. Open **Deployments**, click **⋯** next to the latest deployment, and choose **Redeploy**.
2. When it finishes, click **Visit**. Your app is now live at your own `.vercel.app` address.

## Good to know
- Every change pushed to the GitHub repository redeploys the app automatically.
- Cover reading uses Vercel AI Gateway and needs no API key on Vercel. If cover reading fails, open **AI Gateway** in the Vercel dashboard once to activate the free credit.
- Your app, accounts, and books are completely separate from any other copy.

## Environment variables
| Name | Where it comes from |
| --- | --- |
| `DATABASE_URL` | Added automatically when Neon is connected |
| `BETTER_AUTH_SECRET` | You add it yourself (step 5) |
