# Work split

Two people work on this repo at the same time. The split is by layer: Sujal owns how the screens look, and Sushant owns the data, integrations and launch. Each person owns a set of files, so both can work at once without merge conflicts.

- Sujal's tasks: [tasks/SUJAL.md](tasks/SUJAL.md)
- Sushant's tasks: [tasks/SUSHANT.md](tasks/SUSHANT.md)

## Who owns which files

All paths are under `apps/web/` unless shown otherwise.

| Sujal (UI) | Sushant (data and launch) |
|---|---|
| `src/components/**` | `src/actions/**` |
| `src/app/globals.css`, `src/app/fonts.ts` | `src/lib/**` |
| New `loading.tsx`, `not-found.tsx`, `error.tsx` files | `src/models/**` |
| The JSX in `src/app/**/page.tsx` and `layout.tsx` | `generateMetadata` and data loading in those files |
| `public/**`, `scripts/og/**` | `src/app/api/**`, `src/app/robots.ts`, `src/app/sitemap.ts` |
| `docs/design-system/**` | `src/proxy.ts`, `src/config/site.ts`, `src/store/**`, `src/i18n/dictionaries.ts` |
| | `scripts/**` (except `og/`), `next.config.ts`, `.env.example`, `README.md` |
| | `tests/**`, `vitest.config.mts`, `playwright.config.ts` |

## Shared files

Pull before you edit these, keep the change small, and push soon after.

| File | Rule |
|---|---|
| `src/app/**/page.tsx`, `layout.tsx` | Sujal changes the JSX; Sushant changes metadata and data loading. If you need to change the other person's part, tell them first. |
| `src/i18n/dictionaries/en.json`, `ne.json` | Change only the blocks for the screen you're working on. Put a new block next to a related one, never at the end of the file. Don't reformat. Keep en and ne in step. |
| `package.json`, `package-lock.json` | Ask before adding a package. Only one person installs at a time, and the lockfile is committed together with `package.json`. |
| `docs/DAILY_PROGRESS.md` | Pull first. Add your entries under the day's date heading, then commit and push right away. |

## Handing work over

- **Sujal needs data a screen doesn't have:** Sujal tells Sushant. Sushant adds it in `lib/` or `actions/` and passes it in.
- **Sushant adds a new field or feature:** Sushant adds plain, working markup, then Sujal styles it.

## Git

- Each person has their own branch from `main`: `sushant` and `sujal`. Never push to the other person's branch.
- Start each day with `git pull origin main` on your branch.
- Make small commits. Add files by path, not with `git add -A`.
- Open a pull request into `main` when a piece of work is finished, and merge often. Long-lived branches are where conflicts come from.
- Never commit `apps/web/.env`, `darta.jpg` or `pan.jpg`.

## Running the app

- Everyone uses the same database, `pitl`, which is also the live site's. Delete your test orders, quotes and enquiries after testing.
- On the same computer, use different ports (e.g. 3000 and 3001), and don't run `npm run build` while the other dev server is running, because they share `apps/web/.next`.
