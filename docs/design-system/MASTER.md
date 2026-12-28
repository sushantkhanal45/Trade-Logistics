# Design System — Master

Source of truth for the website's look and feel. Page-specific overrides go in `docs/design-system/pages/<page>.md` and win over this file.

Based on the UI/UX Pro Max recommendation ("Minimalism & Swiss Style" for a wholesale/retail trading catalog), adjusted for contrast and a calmer background.

**Layout reference (Dec 2026): Framo, "Megastore" demo** (ThemeForest item 65730875, by Okler), used as a visual reference only; no code or images were copied. It suits a firm with many unrelated categories: a department-first storefront with search, an "All categories" menu, a category sidebar and product rows.

## Style

- Minimal, Swiss-style: generous white space, strict grid, clear type hierarchy, colour only where action matters.
- Light grey page with white cards. Thin 1px borders; a soft shadow only on hover.
- Corners: 16px for cards and panels (`rounded-2xl`), 12px for inputs and image tiles, fully round (pill) for buttons, chips and the search bar.
- Product photography carries the visuals. One strong image per category; no decorative illustrations, except the home cover.
- Icons: Lucide only, 1.5px stroke. No emoji as icons.

## Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#144224` | Evergreen ink: links, primary buttons, active states, structural accents |
| `--color-primary-hover` | `#0C2D17` | Hover/pressed primary, dark bands |
| `--color-on-primary` | `#FFFFFF` | Text on primary |
| `--color-olive` | `#6B8E4E` | Olive highlights: icons, rules, step numbers, large type only (3.8:1 on white) |
| `--color-olive-light` | `#B9CF9F` | Small success touches on dark (hero ticks) |
| `--color-brass` | `#B08A3E` | Warm metallic accent: thin rules, step numbers, timeline dots, icons (3.5:1, decoration and large type only) |
| `--color-brass-deep` | `#8A6420` | Brass text on light backgrounds, e.g. small labels above headings (5.4:1 on white) |
| `--color-brass-light` | `#D9BE7C` | Brass on evergreen/dark sections and the hero (5.7:1 on evergreen) |
| `--color-accent` | `#B45309` | **Only** "Add to Cart" and "Place Order" (burnt amber, 5:1 with white) |
| `--color-accent-hover` | `#92400E` | Hover/pressed accent |
| `--color-on-accent` | `#FFFFFF` | Text on accent |
| `--color-gold` | `#E9B949` | Home cover only: the truck stripe, the selected category and ticks on dark green |
| `--color-background` | `#F4F5F3` | Page (cool light grey) |
| `--color-primary-soft` | `#E8F0EA` | Icon wells, the current menu item, soft badges |
| `--color-sand` | `#F3ECDF` | Quote prompts (tinted tile) |
| `--color-mist` | `#E7EEF3` | "How ordering works" tile, alternate icon tint |
| `--color-card` | `#FFFFFF` | Cards, forms, header |
| `--color-foreground` | `#111A14` | Body text, dark photo overlays |
| `--color-muted` | `#F1F2EF` | Image tiles, search bar, subtle panels |
| `--color-muted-foreground` | `#4D5A52` | Secondary text |
| `--color-border` | `#E3E6E1` | Hairline borders, dividers |
| `--color-ring` | `#144224` | Focus ring |
| `--color-destructive` | `#DC2626` | Errors |
| `--color-whatsapp` | `#25D366` | Floating WhatsApp button only |

Brand brief (Dec 2026): editorial industrial look, evergreen `#144224` with olive `#6B8E4E` on alabaster, hairline dividers, serif headings. It replaced the earlier emerald `#047857` / orange `#EA580C` palette. Brass and sand were added after it as the warm partner to evergreen; olive stays for small success touches.

Rejected from the tool output: mint background `#ECFDF5` (not minimal) and primary `#059669` (white text fails contrast).

## Typography

- **Body: Mukta** (Latin + Devanagari in one family, so English and Nepali match). Weights 400, 500, 600, 700.
- **Public site: Plus Jakarta Sans** for Latin text and all headings (geometric sans, as in the Framo reference). It has no Devanagari, so Nepali characters fall through to Mukta in the same stack. The admin keeps Mukta only.
- Headings bold (700) with slightly tight tracking for Latin; Nepali headings get no negative tracking and line-height 1.4 (set globally with `:lang(ne)`).
- Fallback stack: `system-ui, sans-serif`. The old serif headings (Fraunces, Noto Serif Devanagari) were removed; `--font-serif` is kept as an alias of the sans.
- Base 16px, line-height 1.6 (Devanagari needs the extra height). Never below 14px.
- Scale: 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48 / 60.

Note: the tool recommended Rubik + Nunito Sans, but neither has Devanagari; Mukta is a manual choice, not from the tool's database.

## Spacing and layout

- **`apps/web/src/app/globals.css` is the single source of truth.** Colours, fonts, radii and shadows are `@theme` tokens; the building blocks below are classes in its components layer. Pages use these classes instead of repeating long class lists, and a plain utility on an element (e.g. `w-full`) still overrides them.
- 4px base unit; sections 32px apart on phones, 48px from tablet up (`page-stack`).
- Container: `shell` — full width with 16px sides on phones, 24px on tablets, 32px from laptop, capped at 1440px.
- Header: dark info bar (location, phone, language); then logo, search and cart (sticky); then the "All categories" menu and page links (desktop, sticky). On phones the search sits under the header and scrolls away.
- Header row 2 (categories menu and links) from 1024px; the "pay by QR" note only from 1280px, so nothing wraps on a laptop. The cart shows its label from 1024px.
- Home cover (`home/HeroHighway.tsx`): a minimal illustrated road scene, not photos. Pale sky fading from sage `#DDE8D8` to cream `#F7F3E8`, a green hill and the road. A plain modern container truck carries the logo and the firm's full English name; the container stays green and only the category line under the name changes. A white card names the load, links to it and lets visitors pick another; it changes every 5.5s, with a pause button. Keep it uncluttered: no truck art, houses, trees or patterns (client feedback, Dec 2026). Text is dark green on the pale sky, headline `heading-highway` (34–52px phone, 48–72px desktop, extra bold). Everything that loops has `hero-loop`; with reduced motion nothing moves.
- Product pages: category sidebar from 1024px (240px, 272px from 1280px); category chips that scroll sideways below that.
- Breakpoints checked: 390, 768, 1024, 1280, 1440.
- Mobile first. Tap targets ≥ 44×44px, ≥ 8px apart.
- Product grid: 2 columns mobile, 3 tablet, 4 from 1280px.

## Motion

- Subtle only, except the home cover: fade + 8–12px rise, 200–350ms, ease-out. Hover transitions 150–250ms.
- Respect `prefers-reduced-motion` (no movement, show final state).
- No animation on layout properties (width/height/top/left).

## Components

- **Classes in globals.css:** `shell`, `page-stack`, `surface` (white rounded card), `lift` (hover lift), `heading-hero` / `heading-page` / `heading-section`, `eyebrow`, `heading-highway`, `icon-well`, `btn` with `btn-primary` / `btn-accent` / `btn-outline` / `btn-light` / `btn-glass` and `btn-lg` / `btn-sm`, `link-more`, `chip` / `chip-active`, `field`, `scroll-row`.
- **Buttons:** pill-shaped (`btn`). Primary (green), accent (amber, cart/order only), outline, light and glass (on photos). Height 44px, 48px with `btn-lg`; label always visible.
- **Price tag:** "Estimated price" label above the NPR amount; unpriced products show "Ask for price".
- **Floating WhatsApp button:** bottom-right, 56px circle, `aria-label`; on mobile it sits above the sticky cart bar so it never covers cart/checkout/pay buttons.
- **Forms:** visible labels (never placeholder-only), errors under the field, helper text for mobile number format.

## Toasts

- `<Toaster>` (`components/ui/Toaster.tsx`, Sonner) sits once in each root layout; call `toast.success/error/info` from client code.
- For quick results: added to cart, removed or cleared (with Undo, 8 s), estimate downloaded, copy failed, payment details sent; in the admin, every finished action: saves, deletes, new orders, a new buyer link, bulk price saves and imports (with a "See products" button).
- Not for form mistakes (they stay by the field), the buyer's order or enquiry confirmations, or lists of what failed (rows another person changed, file errors): those stay on the page.
- Admin forms wrap their action in `withSavedToast` (`lib/toast.ts`). After a redirect, use `<FlashToast param message>`.
- Bottom right on laptops, bottom centre on phones, always above the chat button. White card, green tick; text from the dictionaries on the site.

## Confirm dialogs (admin)

- Anything that can't be taken back asks first in `<ConfirmDialog>` (`components/admin/ConfirmDialog.tsx`): a native modal `<dialog>` in the middle of the screen over a dimmed page, never an inline second button or the browser's `confirm()`.
- Used for deleting an enquiry, product or category, removing the demo products, a new buyer link (the old one stops working), and leaving or discarding unsaved prices.
- The heading is a question that names the item ("Delete “Basmati Rice”?"); the text says what goes with it. Buttons: cancel ("Keep it", "Stay", "Keep editing") and the action, red for deletes.
- Focus starts on cancel; Escape closes it; a click outside doesn't. While the action runs neither works, and an error shows inside the dialog. On phones the buttons stack, action on top.
- `DeleteSection` (`components/admin/DeleteSection.tsx`) wraps it for delete blocks: pass `question` and, if needed, `warning`.

## Accessibility checklist

- [ ] Text contrast ≥ 4.5:1
- [ ] Visible focus ring on every interactive element
- [ ] `alt` text on product images; icon-only buttons have `aria-label`
- [ ] Keyboard reachable cart, checkout and admin
- [ ] `lang` attribute matches the page language (`en` / `ne`)
