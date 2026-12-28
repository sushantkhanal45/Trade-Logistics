# Sushant: data, integrations and launch

Your part is everything behind the screens, and getting the site live. Sujal refines the UI (see [SUJAL.md](SUJAL.md)). For who owns which files, see [../WORK_SPLIT.md](../WORK_SPLIT.md).

## Data and integrations

- [x] **MongoDB Atlas:** connect, seed, and re-test admin, checkout and order on the real cluster.
- [x] **Cloudinary:** add the account keys and test product photo upload.
- [x] **Google Sheets (test):** sheet on Sushant's Google account, Apps Script deployed, both values set locally and on Vercel; test enquiry INQ-2026-12-00001 reached the sheet.
  - [x] Delete the test enquiry INQ-2026-12-00001 and its jobs from the database.
  - [ ] Delete its row from the sheet's **2026-12 Dec** tab, and the **Connection test** tab.
- [ ] **Google Sheets (client, before launch):** a new sheet on the client's Google account, the same Apps Script with a **new** secret, deployed as a web app; put its `/exec` URL and secret in Vercel as `GOOGLE_SCRIPT_URL` and `GOOGLE_SCRIPT_SECRET`, then redeploy.
- [ ] **Client data:** enter the product list, prices and photos (through the admin or bulk import), and the logo.
  - Send the client `docs/Client-Checklist.docx` (everything we need from them) and `docs/Product-List-Template.xlsx` (one row per product; its headings match the bulk import). Both updated 28 Dec. Save the filled Products sheet as CSV and load it in Admin > Products > Import.
  - Fill **Unit (Nepali)** for each product (admin form, or `unit_ne` in the import file); without it the Nepali site shows the English unit. Orders and invoices keep the English name and unit.

## Business details (when the client sends them)

- [ ] **Contact details:** phone and WhatsApp numbers (the owner adds them in Admin > Settings), email, office hours, map location (`config/site.ts` and the dictionaries).
- [ ] **Terms:** delivery areas, charges and pickup address; sale, cancellation and refund terms.
- [ ] **PAN:** whether it may be shown on the About page and footer.
- [ ] **Payment:** QR image and bank details (uploaded in Admin > Settings). Not available yet (24 Dec); until then the order page tells buyers the QR comes on WhatsApp.
- [ ] **Tax invoice:** the format, after the accountant confirms the PAN and VAT lines. You change what the invoice holds; Sujal styles how it looks. Decided 24 Dec: no VAT or PAN line on the invoice for now.
- [ ] **Export:** EXIM code, VAT on exports, the INR rate, and which products can be exported. Then tick **Available for export** on those products (Admin > Products, or `export` in the import file). None is ticked yet, so buyers outside Nepal can't order anything.

## From the site review (24 Dec), for later

- [ ] **Contact page label:** the live Contact page shows "sushant" above the phone number. It is the label typed for that number in Admin > Settings > Contact numbers on the live site: change it to "Office" or leave it empty. Confirm the number is the one on the registration certificate.
- [ ] **Own photos:** the home cover and About photos are Pexels stock photos, and the demo products use Wikimedia photos until the real products are entered; the firm's own photos will look more credible.

## Quality

- [x] **Automated tests:** unit tests (`npm test`) and browser tests of checkout, payment and invoice in English and Nepali (`npm run test:e2e`).

## Launch

- [x] **Vercel hosting:** live at https://trade-lilac-ten.vercel.app, with environment variables imported from `apps/web/.env.vercel`.
  - [x] `/api/cron/outbox` scheduled once a day (Hobby plan).
  - [ ] Optional: Vercel Pro, then set the schedule back to every 15 minutes.
- [ ] **Domain:**
  - The domain itself, with `NEXT_PUBLIC_SITE_URL` set to it.
  - Run `npm run og:cards -w @pitl/web` if the home page wording changed.
- [x] **Atlas network access** for the host.
- [x] **First owner account** on the database.
- [x] **`docs/DEPLOY.md`:** a step-by-step launch checklist, plus `vercel.json` and `npm run env:check`.
- [ ] **Analytics:** in Vercel > Analytics, press **Enable** for the project, then redeploy (DEPLOY.md section 4, step 6). The code is in; it counts page views on the live site only. Counting actions (add to cart, order placed) needs Vercel Pro.
- [x] **Order alert keys:** `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` are in Vercel (Production) since 28 Dec, and `.env.vercel` is deleted. The live Admin > Settings > Order alerts no longer says alerts aren't set up.
- [ ] **Order alerts on the owner's phone:** the owner switches alerts on in Admin > Settings > Order alerts on their phone (iPhone: Add to Home Screen first) and presses **Send a test alert** (DEPLOY.md sections 3 and 6). No device has them on yet.
- [x] **Final test on the live site (28 Dec):** Nepal order PITL-2026-12-00004 placed on a phone and its transaction ID sent; enquiry INQ-2026-12-00006 through the contact form; both shown in the admin and copied to the Google Sheet. No browser or server errors.
  - [ ] An international order: no product is marked for export yet, so checkout from India rightly refuses them all. Repeat once the client's export products are in.
  - [ ] Delete the test rows PITL-2026-12-00004 and INQ-2026-12-00006 from the sheet's **2026-12 Dec** tab.
- [ ] **Before the client goes live:** delete the test records and the demo products, so numbering starts at 00001 (DEPLOY.md section 6).

## Not doing

- **Two-step sign-in (2FA):** not for now (decided 28 Dec). The PRD recommends it; the admin is protected by its password, the sign-in lockout and the password check before payment QR changes. It can be added later.
- **Email (Resend):** decided against. The owner sees new orders and payments in the admin (the Orders badge, the tab title and Order alerts), and talks to buyers on WhatsApp. The code sends no email while the email settings are empty, so this can be added later without code changes.
