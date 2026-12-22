# Launch checklist

Steps to put the site live on Vercel, in order. Do them once. After that, every push to `main` deploys by itself.

## 1. Accounts you need

| Service | What it's for | Plan |
|---|---|---|
| Vercel | Hosting | **Pro.** Hobby is for non-commercial sites only, and it runs scheduled jobs at most once a day. |
| MongoDB Atlas | Database | A free M0 cluster is enough to start. |
| Cloudinary | Product photos | Free |
| Google account | The record sheet and its Apps Script | Free |
| Resend | Email alerts and order confirmations | Free tier |
| A domain registrar | The site's address, e.g. a `.com.np` domain | — |

Create the accounts on the client's email where possible, so the business owns them.

## 2. Database (MongoDB Atlas)

The live site gets its **own database and its own database user**. Developers keep using `pitl` (shared, with demo data and test orders); the live site uses `pitl_live`. That way test orders never use up real order and invoice numbers, test data never mixes with real orders, and the password in the developers' `.env` files can't reach real orders.

| | Development | Live site |
|---|---|---|
| Database | `pitl` | `pitl_live` |
| Database user | the developers' user | a separate user, e.g. `pitl-live` |
| Used by | `apps/web/.env` on each developer's computer | Vercel's environment variables only |
| Data | demo catalogue, test orders | real categories and products only |

1. The cluster is in **Mumbai (AWS ap-south-1)**, the closest region to Nepal; the site runs there too (`bom1` in `apps/web/vercel.json`). Use the same cluster for both databases.
2. Database Access > Add New Database User:
   - Name: `pitl-live`, with a long generated password.
   - Built-in role: none. Specific privileges: **readWrite** on database **`pitl_live`** only.
   - Don't give it access to `pitl`.
   - Check the developers' user too: it should have readWrite on `pitl` only, not "Read and write to any database" or Atlas admin, so it can't reach `pitl_live`.
3. Network Access: Vercel has no fixed IP addresses, so allow `0.0.0.0/0`. The long passwords are what protect the databases.
4. Connect > Drivers: copy the connection string, put in the `pitl-live` user and its password, and put `pitl_live` before the `?`. This is the live `MONGODB_URI`. It goes into Vercel; apart from step 5 below, briefly on your own computer, it never goes into a `.env` file or a chat.
5. Load the categories and create the owner account on `pitl_live` from your own computer:
   1. Temporarily set `MONGODB_URI` in `apps/web/.env` to the live string.
   2. Run `npm run db:seed -w @pitl/web -- --categories-only`. Leaving out `--categories-only` would add the demo products.
   3. Run `npm run admin:create -w @pitl/web`.
   4. Put your development string back straight away, so local testing never writes to the live database.

   Add the real products in the admin, or with bulk import. Every order, quote and enquiry uses up a number, so the only test orders on the live site are the ones in section 6, cleared afterwards.
6. If the developers' password has been shared widely, change it in Database Access after launch. It only affects the development database.

## 3. Other services

- **Cloudinary:** Settings > API Keys gives `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.
- **Google Sheet:** create the record spreadsheet, open Extensions > Apps Script and paste in `apps/web/apps-script/Code.gs`. Set its `SECRET` to a new random value (the command under Secrets below) and save. Then Deploy > New deployment > Web app, with Execute as **Me** and Who has access **Anyone**, and authorise it. The `/exec` URL is `GOOGLE_SCRIPT_URL` and the secret is `GOOGLE_SCRIPT_SECRET`. After changing the script later, use Manage deployments > Edit > New version so the URL stays the same.
- **Resend:** add the domain and copy the DNS records it shows to the registrar. Wait until Resend says **Verified**.
  - `EMAIL_FROM` must use that domain, e.g. `Pawan Trade <orders@your-domain>`.
  - Create an API key with sending access only. This is `RESEND_API_KEY`.
- **Secrets:** generate `CRON_SECRET` and `OUTBOX_SECRET` separately with:

  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  ```

  Never reuse one for the other.

## 4. Vercel project

1. Add New > Project, then import the GitHub repo.
2. **Root Directory: `apps/web`.** Leave "Include files outside the root directory" on. The install command (`npm ci` at the repo root), the region and the schedule are already in `apps/web/vercel.json`.
3. Node.js version: 22 or newer (Settings > General).
4. Settings > Environment Variables, for **Production**:

   | Variable | Value |
   |---|---|
   | `MONGODB_URI` | from step 2 |
   | `NEXT_PUBLIC_SITE_URL` | `https://your-domain` (no trailing slash or path) |
   | `NEXT_PUBLIC_CONTACT_EMAIL` | business email, or leave out to hide it |
   | `CLOUDINARY_*` (3) | from step 3 |
   | `GOOGLE_SCRIPT_URL`, `GOOGLE_SCRIPT_SECRET` | from step 3 |
   | `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_EMAIL` | from step 3 |
   | `CRON_SECRET`, `OUTBOX_SECRET` | from step 3 |

   - Don't add `ADMIN_EMAIL`, `ADMIN_NAME` or `ADMIN_PASSWORD`. Only the admin script on your computer uses them.
   - `NEXT_PUBLIC_*` values are built into the pages, so **redeploy after changing one**.
5. Check the variables without showing them:

   ```bash
   cd apps/web
   npx vercel link        # once: pick the project
   npx vercel env pull .env.production
   npm run env:check -- --file .env.production --launch
   rm .env.production
   ```

6. Deploy.

The schedule in `vercel.json` calls `/api/cron/outbox` every 15 minutes, which retries emails and sheet rows that failed. New ones don't wait for it; each request sends its own straight away. Vercel signs the call with `CRON_SECRET` by itself.

> To try a deployment on Hobby first, change the schedule to `"0 3 * * *"` (once a day). Hobby rejects anything more often. Set it back before launch.

## 5. Domain

1. Vercel > Settings > Domains: add `your-domain` and `www.your-domain`, and redirect one to the other.
2. At the registrar, add the DNS records Vercel shows. HTTPS is set up by itself.
3. If `NEXT_PUBLIC_SITE_URL` changed, redeploy.
4. If the home page wording changed since the share images were made, rebuild them with `npm run og:cards -w @pitl/web`, then commit and deploy.

## 6. Test on the live site

- [ ] `/en` and `/ne` load. `/robots.txt` and `/sitemap.xml` use the real domain.
- [ ] Admin login works. Upload a product photo; in Settings, add the phone and WhatsApp numbers (mark the main one) and upload the payment QR.
- [ ] The floating WhatsApp button opens a chat with the main number; the contact page lists every number.
- [ ] Place a Nepal order with an email address: the owner email and buyer confirmation arrive, the order shows in the admin, and a row appears in this month's sheet tab.
- [ ] Place an international order, and check that the delivery total is marked "to be confirmed".
- [ ] Send a payment ID from the order page. It shows as waiting in the admin, and the owner gets an email.
- [ ] Send a quote request and an enquiry: each sends an email and adds a sheet row.
- [ ] Mark the payment as verified in the admin and open the invoice.
- [ ] The admin dashboard shows no warning about the sheet or email.
- [ ] Share a product link on WhatsApp: the preview shows the title and photo.
- [ ] Vercel > Cron Jobs shows `/api/cron/outbox` running every 15 minutes.
- [ ] Clear the test records before the site is announced, so real numbering starts at 00001. In Atlas > Browse Collections > `pitl_live`, delete every document in:
  - `orders`, `invoices`, `quoterequests`, `inquiries`
  - `outboxjobs`
  - `counters`: this resets the order, invoice, quote and enquiry numbers
  - and delete the test rows from the Google Sheet.

  Leave `categories`, `products`, `settings`, `adminusers` and `auditlogs` alone.

## If something goes wrong

- **A deployment breaks the site:** Vercel > Deployments > the last good one > **Instant Rollback**.
- **Emails or sheet rows stop:** the admin dashboard shows why. Fix the key, and the waiting ones go out on the next run.
- **Rotating a secret:** change it in Vercel and redeploy.
  - A new `OUTBOX_SECRET` means confirmation emails still waiting at that moment can't be sent. Their orders are fine.
