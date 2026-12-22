# Sushant: data, integrations and launch

Your part is everything behind the screens, and getting the site live. Sujal refines the UI (see [SUJAL.md](SUJAL.md)). For who owns which files, see [../WORK_SPLIT.md](../WORK_SPLIT.md).

## Now

- [ ] Commit and push the bulk product import and export work (in progress in the other session).
- [ ] Merge `sushant` into `main` so Sujal starts from the current code.
- [ ] Give Sujal a database to work with (an Atlas database name of his own, or local MongoDB).

## Data and integrations

- [ ] **MongoDB Atlas:** connect, seed, and re-test admin, checkout and order on the real cluster.
- [ ] **Cloudinary:** add the account keys and test product photo upload.
- [ ] **Google Sheets:** set up the service account and the record spreadsheet on the client's Google account.
- [ ] **Google Drive:** a private folder for payment screenshots and invoices, linked from the sheet row.
- [ ] **Client data:** enter the product list, prices and photos (through the admin or bulk import), and the logo.

## Business details (when the client sends them)

- [ ] **Contact details:** phone and WhatsApp number, email, office hours, map location (`config/site.ts` and the dictionaries).
- [ ] **Terms:** delivery areas, charges and pickup address; sale, cancellation and refund terms.
- [ ] **PAN:** whether it may be shown on the About page and footer.
- [ ] **Payment:** QR image and bank details (uploaded in Admin > Settings).
- [ ] **Tax invoice:** the format, after the accountant confirms the PAN and VAT lines. You change what the invoice holds; Sujal styles how it looks.
- [ ] **Export:** EXIM code, VAT on exports, the INR rate, and which products can be exported.

## Launch

- [ ] **Vercel hosting:**
  - Environment variables on the host.
  - A schedule for `/api/cron/outbox`.
- [ ] **Domain:**
  - The domain itself, with `NEXT_PUBLIC_SITE_URL` set to it.
  - Run `npm run og:cards -w @pitl/web` if the home page wording changed.
- [ ] **Resend:**
  - Verify the sending domain.
  - Set `EMAIL_FROM`, `OWNER_EMAIL` and `OUTBOX_SECRET`.
- [ ] **Atlas network access** for the host.
- [ ] **First owner account** on the live database.
- [ ] **`docs/DEPLOY.md`:** a step-by-step launch checklist.
- [ ] **Final test on the live site:**
  - A Nepal order and an international order.
  - A quote and an enquiry.
  - Emails and sheet rows arriving.
