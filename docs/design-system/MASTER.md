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
| `--color-primary` | `#047857` | Links, primary buttons, active states (white text passes 4.5:1) |
| `--color-primary-hover` | `#065F46` | Hover/pressed primary |
| `--color-on-primary` | `#FFFFFF` | Text on primary |
| `--color-accent` | `#EA580C` | **Only** "Add to Cart" and "Place Order" |
| `--color-accent-hover` | `#C2410C` | Hover/pressed accent |
| `--color-on-accent` | `#FFFFFF` | Text on accent (use bold, ≥ 16px) |
| `--color-background` | `#FAFAF9` | Page |
| `--color-card` | `#FFFFFF` | Cards, forms, header |
| `--color-foreground` | `#0F172A` | Body text |
| `--color-muted` | `#F5F5F4` | Subtle panels, input backgrounds |
| `--color-muted-foreground` | `#475569` | Secondary text |
| `--color-border` | `#E7E5E4` | Borders, dividers |
| `--color-ring` | `#047857` | Focus ring |
| `--color-destructive` | `#DC2626` | Errors |
| `--color-whatsapp` | `#25D366` | Floating WhatsApp button only |

Rejected from the tool output: mint background `#ECFDF5` (not minimal) and primary `#059669` (white text fails contrast).

## Typography

- **Mukta** for everything (Latin + Devanagari in one family, so English and Nepali match). Weights 400, 500, 600, 700.
- Fallback stack: `system-ui, sans-serif`.
- Base 16px, line-height 1.6 (Devanagari needs the extra height). Never below 14px.
- Scale: 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48.
- Headings 600–700, tight letter-spacing (-0.01em) for Latin only.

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
