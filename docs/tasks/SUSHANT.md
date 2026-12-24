# Sushant: data, integrations and launch

Your part is everything behind the screens, and getting the site live. Sujal refines the UI (see [SUJAL.md](SUJAL.md)). For who owns which files, see [../WORK_SPLIT.md](../WORK_SPLIT.md).

## Now

- [x] Commit and push the bulk product import and export work.
- [x] Merge `sushant` into `main` so Sujal starts from the current code.
- [x] Share the database: everyone, and the live site, uses `pitl`.

## Data and integrations

- [x] **MongoDB Atlas:** connect, seed, and re-test admin, checkout and order on the real cluster.
- [x] **Cloudinary:** add the account keys and test product photo upload.
- [x] **Google Sheets (test):** sheet on Sushant's Google account, Apps Script deployed, both values set locally and on Vercel; test enquiry INQ-2026-12-00001 reached the sheet.
  - [x] Delete the test enquiry INQ-2026-12-00001 and its jobs from the database.
  - [ ] Delete its row from the sheet's **2026-12 Dec** tab, and the **Connection test** tab.
- [ ] **Google Sheets (client, before launch):** a new sheet on the client's Google account, the same Apps Script with a **new** secret, deployed as a web app; put its `/exec` URL and secret in Vercel as `GOOGLE_SCRIPT_URL` and `GOOGLE_SCRIPT_SECRET`, then redeploy.
- [ ] **Client data:** enter the product list, prices and photos (through the admin or bulk import), and the logo.

## Business details (when the client sends them)

- [ ] **Contact details:** phone and WhatsApp numbers (the owner adds them in Admin > Settings), email, office hours, map location (`config/site.ts` and the dictionaries).
- [ ] **Terms:** delivery areas, charges and pickup address; sale, cancellation and refund terms.
- [ ] **PAN:** whether it may be shown on the About page and footer.
- [ ] **Payment:** QR image and bank details (uploaded in Admin > Settings). Not available yet (24 Dec); until then the order page tells buyers the QR comes on WhatsApp.
- [ ] **Tax invoice:** the format, after the accountant confirms the PAN and VAT lines. You change what the invoice holds; Sujal styles how it looks. Decided 24 Dec: no VAT or PAN line on the invoice for now.
- [ ] **Export:** EXIM code, VAT on exports, the INR rate, and which products can be exported.

## From the site review (24 Dec), for later

- [ ] **Contact page label:** the live Contact page shows "sushant" above the phone number. It is the label typed for that number in Admin > Settings > Contact numbers on the live site: change it to "Office" or leave it empty. Confirm the number is the one on the registration certificate.
- [ ] **Payment QR and VAT/PAN:** see Business details above (QR later; no VAT/PAN for now).
- [ ] **Nepali units:** products now have a "Unit (Nepali)" field (admin form, and `unit_ne` in the import file). Fill it for real products; without it the Nepali site shows the English unit. Orders and invoices keep the English name and unit, as before.
- [ ] **Own photos:** the home cover and About photos are Wikimedia demo photos; the firm's own photos will look more credible.

## Quality

- [x] **Automated tests:** unit tests (`npm test`) and browser tests of checkout, payment and invoice in English and Nepali (`npm run test:e2e`).

## Launch

- [x] **Vercel hosting:** live at https://trade-lilac-ten.vercel.app, with environment variables imported from `apps/web/.env.vercel`.
  - [x] `/api/cron/outbox` scheduled once a day (Hobby plan).
  - [ ] Optional: Vercel Pro, then set the schedule back to every 15 minutes.
- [ ] **Domain:**
  - The domain itself, with `NEXT_PUBLIC_SITE_URL` set to it.
  - Run `npm run og:cards -w @pitl/web` if the home page wording changed.
- [ ] **Resend:**
  - Verify the sending domain.
  - Set `RESEND_API_KEY`, `EMAIL_FROM` and `OWNER_EMAIL` (`OUTBOX_SECRET` is already on Vercel).
- [x] **Atlas network access** for the host.
- [x] **First owner account** on the database.
- [x] **`docs/DEPLOY.md`:** a step-by-step launch checklist, plus `vercel.json` and `npm run env:check`.
- [ ] **Final test on the live site:**
  - A Nepal order and an international order.
  - A quote and an enquiry.
  - Emails and sheet rows arriving.
- [ ] **Before the client goes live:** delete the test records and the demo products, so numbering starts at 00001 (DEPLOY.md section 6).
