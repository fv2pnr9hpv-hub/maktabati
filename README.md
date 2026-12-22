# Maktabati (مكتبتي)

**English** | [العربية](./README.ar.md)

A personal Arabic book library: track the books you own, keep a wishlist, see reading statistics, and add books by photographing their covers or uploading pictures.

Built with Next.js, Neon Postgres, Better Auth for sign-in, and Vercel AI Gateway for reading book covers.

## Screenshots

| Sign in | Create account |
| --- | --- |
| <img src="./docs/screenshots/login.png" alt="Maktabati sign-in screen" width="280"> | <img src="./docs/screenshots/signup.png" alt="Maktabati create-account screen" width="280"> |

## Setup (one time only)

### 1. Upload the code to GitHub
1. On github.com, create a new empty repository (for example `maktabati`).
2. On the empty repository page, click the **uploading an existing file** link.
3. Open the unzipped `maktabati` folder, select everything inside it (Ctrl+A on Windows, Cmd+A on Mac), and drag it all into the upload box.
4. Wait until the file list stops growing, then click **Commit changes**.
5. Check that the repository's main page shows `app`, `components`, `docs`, `lib`, `public`, and `package.json`.

### 2. Import the repository into Vercel
1. Go to vercel.com and sign up with **Continue with GitHub**.
2. Click **Add New → Project**, find the repository, and click **Import**.
3. Leave the settings as they are and click **Deploy**. The first deployment may fail, or the app may not work yet, because there is no database. This is expected.

### 3. Add the database
1. In the Vercel project, open the **Storage** tab, click **Create Database**, choose **Neon**, accept the free plan, and click **Connect**.
2. This adds `DATABASE_URL` to the project automatically.

### 4. Create the tables
1. In the Storage tab, click **Open in Neon**, then go to **SQL Editor**.
2. Paste the full contents of `setup.sql` (in this folder) and click **Run**. Do this only once.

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
