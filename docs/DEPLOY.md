# Launch checklist

Steps to put the site live on Vercel, in order. Do them once. After that, every push to `main` deploys by itself.

## 1. Accounts you need

| Service | What it's for | Plan |
|---|---|---|
| Vercel | Hosting | **Pro.** Hobby is for non-commercial sites only, and it runs scheduled jobs at most once a day. |
| MongoDB Atlas | Database | A free M0 cluster is enough to start. |
| Cloudinary | Product photos | Free |
| Google account | The record sheet and its Apps Script | Free |
| A domain registrar | The site's address, e.g. a `.com.np` domain | — |

Create the accounts on the client's email where possible, so the business owns them.

## 2. Database (MongoDB Atlas)

The developers and the live site use **one database, `pitl`**, on the same cluster and with the same connection string. Anything a developer changes in the admin or the database shows on the live site straight away.

1. The cluster is in **Mumbai (AWS ap-south-1)**, the closest region to Nepal; the site runs there too (`bom1` in `apps/web/vercel.json`).
2. Network Access: Vercel has no fixed IP addresses, so allow `0.0.0.0/0`. The long database password is what protects the data.
3. `MONGODB_URI` goes into Vercel (from `apps/web/.env.vercel`) and into each developer's `apps/web/.env`. It never goes into a chat or a commit.
4. The categories were loaded with `npm run db:seed -w @pitl/web -- --categories-only`, and the owner account with `npm run admin:create -w @pitl/web`. Running `db:seed` without `--categories-only` adds demo products.
5. Every order and enquiry uses up a number, so test records are deleted after each test, and once more before launch (section 6).
6. If the database password has been shared widely, change it in Database Access after launch, then update Vercel and every `.env`.

## 3. Other services

- **Cloudinary:** Settings > API Keys gives `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`.
- **Google Sheet:** create the record spreadsheet, open Extensions > Apps Script and paste in `apps/web/apps-script/Code.gs`. Set its `SECRET` to a new random value (the command under Secrets below) and save. Then Deploy > New deployment > Web app, with Execute as **Me** and Who has access **Anyone**, and authorise it. The `/exec` URL is `GOOGLE_SCRIPT_URL` and the secret is `GOOGLE_SCRIPT_SECRET`. After changing the script later, use Manage deployments > Edit > New version so the URL stays the same.
- **Order alerts (web push):** a key pair lets the site send a notification to the owner's phone for each new order, with the admin closed. Make a pair for the live site, separate from the one on your computer, so local tests never alert the owner's phone:

  ```bash
  cd apps/web
  npm run push:keys -- --file .env.vercel
  ```

  It adds `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` to that file without printing the private key. Copy both into Vercel (step 4). A new pair later means every device has to switch alerts off and on again.
- **Email:** not used. The owner sees new orders in the admin and talks to buyers on WhatsApp (decided in `docs/tasks/SUSHANT.md`). To turn it on later, verify the domain in Resend and set `RESEND_API_KEY`, `EMAIL_FROM` (on that domain) and `OWNER_EMAIL`; no code change is needed.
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
   | `CRON_SECRET`, `OUTBOX_SECRET` | from step 3 |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | from step 3 (order alerts) |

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

6. **Analytics:** Vercel > Analytics > pick the project > **Enable** (Web Analytics, included on Hobby: 50,000 page views a month, one month of history). It starts counting after the next deployment. The site loads it on the **Production** deployment only, so previews and local runs aren't counted. Page addresses are cleaned before they are sent (`src/lib/analytics.ts`): order links lose their number and key.
7. Deploy.

The schedule in `vercel.json` calls `/api/cron/outbox` once a day (03:00 UTC; the Hobby plan allows no more often), which retries sheet rows that failed. To retry sooner, press **Try again** on the admin dashboard. New ones don't wait for it; each request sends its own straight away. Vercel signs the call with `CRON_SECRET` by itself.

> To try a deployment on Hobby first, change the schedule to `"0 3 * * *"` (once a day). Hobby rejects anything more often. Set it back before launch.

## 5. Domain

1. Vercel > Settings > Domains: add `your-domain` and `www.your-domain`, and redirect one to the other.
2. At the registrar, add the DNS records Vercel shows. HTTPS is set up by itself.
3. If `NEXT_PUBLIC_SITE_URL` changed, redeploy.
4. If the home page wording changed since the share images were made, rebuild them with `npm run og:cards -w @pitl/web`, then commit and deploy.

## 6. Test on the live site

- [ ] `/en` and `/ne` load. `/robots.txt` and `/sitemap.xml` use the real domain.
- [ ] Admin login works. Upload a product photo; in Settings, add the phone and WhatsApp numbers (mark the main one) and upload the payment QR (saving it asks for the admin password).
- [ ] The floating WhatsApp button opens a chat with the main number; the contact page lists every number.
- [ ] Place a Nepal order: it shows in the admin (on the Orders badge, and as an Order alert if switched on), and a row appears in this month's sheet tab.
- [ ] Place an international order, and check that the delivery total is marked "to be confirmed".
- [ ] Send a payment ID from the order page. It shows as waiting in the admin.
- [ ] On the owner's phone, sign in to the admin, open Settings > Order alerts and switch alerts on (on an iPhone, first Share > Add to Home Screen and open the admin from that icon). **Send a test alert** shows on the phone. Then close the admin there, place an order from another device: the phone shows "New order …" within a minute, and tapping it opens the order.
- [ ] Send a contact message with each topic: each shows in Admin > Enquiries and adds a row to this month's **Contact** tab.
- [ ] Mark the payment as verified in the admin and open the invoice.
- [ ] The admin dashboard shows no warning about the sheet.
- [ ] Share a product link on WhatsApp: the preview shows the title and photo.
- [ ] Open a few pages, then Vercel > Analytics shows the visits (allow a minute). In the browser's Network tab, the `view` request after opening an order link shows `/order/[orderNo]`, without `?t=`.
- [ ] Vercel > Cron Jobs shows `/api/cron/outbox` running once a day (the Hobby plan's limit; every 15 minutes needs Pro).
- [ ] Clear the test records before the site is announced, so real numbering starts at 00001:
  1. `npm run launch:reset -w @pitl/web` lists the orders, invoices, enquiries, queued sheet jobs and number counters it would delete, and changes nothing. Check that no real order is on the list.
  2. Run it again with `-- --apply --confirm pitl` (the database name it showed) to delete them.
  3. Delete the test rows from the Google Sheet by hand.

  It keeps `categories`, `products`, `settings`, `adminusers`, `pushdevices` (the phones that get order alerts) and `auditlogs`. Remove the demo products separately, once the real ones are in: Admin > Products > Import / export.

## If something goes wrong

- **A deployment breaks the site:** Vercel > Deployments > the last good one > **Instant Rollback**.
- **Sheet rows stop:** the admin dashboard shows why. Fix the key, and the waiting ones go out on the next run.
- **Rotating a secret:** change it in Vercel and redeploy.
