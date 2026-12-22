# Design System — Master

Source of truth for the website's look and feel. Page-specific overrides go in `docs/design-system/pages/<page>.md` and win over this file.

Based on the UI/UX Pro Max recommendation ("Minimalism & Swiss Style" for a wholesale/retail trading catalog), adjusted for contrast and a calmer background.

## Style

- Minimal, Swiss-style: generous white space, strict grid, clear type hierarchy, colour only where action matters.
- Thin 1px borders instead of heavy shadows. Corner radius 8px (cards, inputs, buttons), 12px for large panels.
- Product photography carries the visuals. One strong image per category; no decorative illustrations.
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
| `--color-background` | `#F8F6F1` | Page (alabaster) |
| `--color-sand` | `#EFE7D6` | Background for alternate sections (e.g. the trade process) |
| `--color-card` | `#FFFFFF` | Cards, forms, header |
| `--color-foreground` | `#121C16` | Body text, dark photo overlays |
| `--color-muted` | `#F0EDE5` | Subtle panels, input backgrounds |
| `--color-muted-foreground` | `#4A5A50` | Secondary text |
| `--color-border` | `#E3DFD4` | Hairline borders, dividers |
| `--color-ring` | `#144224` | Focus ring |
| `--color-destructive` | `#DC2626` | Errors |
| `--color-whatsapp` | `#25D366` | Floating WhatsApp button only |

Brand brief (Dec 2026): editorial industrial look, evergreen `#144224` with olive `#6B8E4E` on alabaster, hairline dividers, serif headings. It replaced the earlier emerald `#047857` / orange `#EA580C` palette. Brass and sand were added after it as the warm partner to evergreen; olive stays for small success touches.

Rejected from the tool output: mint background `#ECFDF5` (not minimal) and primary `#059669` (white text fails contrast).

## Typography

- **Body: Mukta** (Latin + Devanagari in one family, so English and Nepali match). Weights 400, 500, 600, 700.
- **Headings (h1, h2) on the public site: serif.** Fraunces for Latin, Noto Serif Devanagari for Nepali (loaded on `/ne` only). Token `--font-serif`; the admin keeps Mukta.
- Fallback stack: `system-ui, sans-serif` (body), `Georgia, serif` (headings).
- Base 16px, line-height 1.6 (Devanagari needs the extra height). Never below 14px.
- Scale: 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48 / 60.
- Serif headings 500–600; tight letter-spacing for Latin only. Nepali headings need line-height ≥ 1.3.

Note: the tool recommended Rubik + Nunito Sans, but neither has Devanagari; Mukta is a manual choice, not from the tool's database.

## Spacing and layout

- 4px base unit; section spacing 64px mobile / 96px desktop.
- Container max width 1200px, side padding 16px mobile / 24px desktop.
- Breakpoints checked: 375, 768, 1024, 1440.
- Mobile first. Tap targets ≥ 44×44px, ≥ 8px apart.
- Category grid: 2 columns mobile, 3 tablet, 4 desktop.

## Motion

- Subtle only: fade + 8–12px rise, 200–350ms, ease-out. Hover transitions 150–250ms.
- Respect `prefers-reduced-motion` (no movement, show final state).
- No animation on layout properties (width/height/top/left).

## Components

- **Buttons:** primary (green), accent (orange, cart/order only), outline, ghost. Height 44px; label always visible.
- **Price tag:** "Estimated price" label above the NPR amount; unpriced products show "Ask for price".
- **Floating WhatsApp button:** bottom-right, 56px circle, `aria-label`; on mobile it sits above the sticky cart bar so it never covers cart/checkout/pay buttons.
- **Forms:** visible labels (never placeholder-only), errors under the field, helper text for mobile number format.

## Accessibility checklist

- [ ] Text contrast ≥ 4.5:1
- [ ] Visible focus ring on every interactive element
- [ ] `alt` text on product images; icon-only buttons have `aria-label`
- [ ] Keyboard reachable cart, checkout and admin
- [ ] `lang` attribute matches the page language (`en` / `ne`)
