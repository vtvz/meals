# mealoop

Sub-project of [vtvz.me](https://vtvz.me), served at <https://vtvz.me/mealoop/>.

## App

Installable PWA built with SvelteKit 3 (Svelte 5 runes, strict TypeScript) in SPA mode:

- `@sveltejs/adapter-static` emits plain files into `build/`; `404.html` is the SPA fallback,
  so GitHub Pages boots the app on any deep link. The home page is prerendered as `index.html`.
- `ssr = false`: all Supabase calls run in the browser as the signed-in user, so RLS decides access.
- `@vite-pwa/sveltekit` generates the manifest and a service worker that precaches the app shell
  (works offline); `src/lib/ReloadPrompt.svelte` offers reload when a new version is deployed.
- Icons are generated at build time from `static/icon.svg` (`pwa-assets.config.ts`).
- Production is served under `/mealoop`, the repository name (`paths.base` in `vite.config.ts`), dev from `/`.
- Other projects share the `vtvz.me` origin, each with its own Supabase project, so this app keeps
  to its path: the service worker and manifest are scoped to `/mealoop/`, and `localStorage` keys
  are prefixed with `mealoop.` (including the Supabase session, `storageKey: 'mealoop.auth'`).
- Config lives in `vite.config.ts` (SvelteKit 3 has no `svelte.config.js`).
- Public env vars are declared in `src/env.ts` and imported from `$app/env/public`.
- Styling: Tailwind CSS 4 with the `forms` plugin (`src/routes/layout.css`, loaded in the root layout);
  no component `<style>` blocks. `prettier-plugin-tailwindcss` sorts class names.

### Screens

The UI is in Russian. The root layout shows the login form until the user signs in,
then the header (household switcher, family page, logout) and the page.

| Route                | Screen                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `/`                  | categories; "Изменить" mode adds, renames, reorders, deletes                               |
| `/category/[id]`     | dishes, never cooked first, quick "cooked today"; paused dishes are hidden behind a toggle |
| `/category/[id]/new` | new dish with this category preselected                                                    |
| `/dish/[id]`         | notes, mark cooked on a picked date, history, pause, delete                                |
| `/dish/[id]/edit`    | edit title, notes, categories                                                              |
| `/family`            | received invites; household name, members, invites (owner); leave (guest)                  |

### State management

- **Shared app state** lives in rune-based classes in `src/lib/state/*.svelte.ts`
  (`$state` / `$derived` fields plus action methods), exported as one instance.
  A shared instance is safe because the app is client-only. Example: `auth.svelte.ts`
  (session, `user`, `isLoggedIn`, `login()`, `logout()`), started once in the root layout.
  - `family.svelte.ts`: households of the user, the open one (remembered in `localStorage`),
    members and invites.
  - `catalog.svelte.ts`: categories and dishes of the open household, loaded whole and filtered
    in the browser; actions reload the data after a change.
  - The root layout loads `family` on login and `catalog` whenever the open household changes,
    and renders pages only once the catalog is ready.
- Data actions return an error message or `null`; pages show it.
- Database types are generated into `src/lib/database.types.ts` with `npm run db:types`
  (from the local stack); rerun it after every migration. Aliases live in `src/lib/types.ts`.
- Shared Tailwind utilities (`btn-*`, `input`, `card`, `error-text`) are defined in `layout.css`.
- **Components** read state and call actions; they never call `supabase.auth` directly.
- **Local UI state** (form inputs, a submitting flag) stays in the component.

```sh
npm install
npm run dev     # dev server (needs .env, see .env.example)
npm run check   # type check
npm run lint    # prettier + eslint
npm run format  # prettier --write
npm run build   # production build into build/
npm run db:types  # regenerate database types from the local Supabase stack
```

For local development, copy `.env.example` to `.env` and fill the `PUBLIC_*` values
from `supabase status`, so the app talks to the local Supabase stack.
In CI the same variables come from repository variables and point at the hosted project.

### Git hooks

[Lefthook](https://lefthook.dev) runs on `pre-commit` (`lefthook.yml`): prettier and `eslint --fix`
on staged files (fixes are re-staged), then `npm run check` when code changed.
Lefthook is not an npm dependency; install it on your machine, then once per clone:

```sh
lefthook install
```

## Deployment

`.github/workflows/pages.yml` runs on every push to `master`:

1. `build`: `npm ci`, type check, lint, build, upload `build/` as the Pages artifact;
2. `migrate` (in parallel): applies pending Supabase migrations (`supabase db push`);
3. `deploy`: publishes to GitHub Pages only if both succeeded.

Repository settings it needs:

| Name                              | Kind     | Value                                 |
| --------------------------------- | -------- | ------------------------------------- |
| `SUPABASE_PROJECT_REF`            | variable | Supabase project ref                  |
| `PUBLIC_SUPABASE_URL`             | variable | Supabase API URL                      |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | variable | Supabase publishable (public) key     |
| `SUPABASE_ACCESS_TOKEN`           | secret   | Supabase personal access token        |
| `SUPABASE_DB_PASSWORD`            | secret   | database password (same as in `.env`) |

The custom domain comes from the user site repo `vtvz/vtvz.github.io`, so this repo needs no `CNAME` file.

## Database (Supabase)

Hosted Supabase project, linked locally via `supabase link --project-ref <ref>`.
Migrations live in `supabase/migrations/` and are applied with:

```sh
supabase db push --remote
```

The database password is read from `SUPABASE_DB_PASSWORD` in the gitignored `.env`.

### Local development

The CLI runs the whole stack in Docker; ports come from `supabase/config.jsonc`:

```sh
supabase start   # start the stack and apply migrations
supabase status  # show URLs and local keys
supabase stop    # stop it (data is kept in Docker volumes)
supabase db reset  # rebuild the local DB from migrations
```

| Service        | URL                                                     |
| -------------- | ------------------------------------------------------- |
| API            | http://127.0.0.1:54321                                  |
| Postgres       | postgresql://postgres:postgres@127.0.0.1:54322/postgres |
| Studio         | http://127.0.0.1:54323                                  |
| Mailpit (mail) | http://127.0.0.1:54324                                  |

Local commands target the local stack by default; pass `--remote` to hit the hosted project.

If `supabase start` fails to pull a `postgrest` image, delete `supabase/.temp/rest-version`:
`supabase link` copies the hosted PostgREST version there, and that tag may not be published as an image.

### Security model: RLS is the source of truth

Migration `lock_down_public_schema` makes every new object in `public` closed by default:

- no automatic grants to `anon` / `authenticated` on new tables, sequences or functions
  (functions also lose the default `PUBLIC` execute);
- event trigger `rls_auto_enable` turns on Row Level Security for every table created in `public`.

For each new table, explicitly `grant` the privileges the API roles need **and** write RLS policies.
Without both, the table is unreachable through the Data API.

### Data model

Migrations `households` → `household_invites` → `categories` → `dishes` → `cook_events`:

- **`households`** (families): every user owns exactly one (`owner_id` is unique). It is created
  by a trigger on `auth.users` (`create_own_household()`); a trigger on `households`
  then adds the default categories (`create_default_categories()`).
- **`household_members`**: the owner is a member too. The owner invites existing users by email
  (`household_invites`); an invited user accepts with `accept_invite()` and becomes a guest,
  keeping their own household. The owner removes guests; a guest can leave; the owner cannot.
- All members manage the household's content: **`categories`**, **`dishes`**
  (`paused_at` set = paused, hidden from lists), **`dish_categories`** (many-to-many)
  and **`cook_events`** (full cooking history, one row per cooked day).
- A category with dishes cannot be deleted: the `dish_categories` FK has no cascade
  and is deferred to commit, so deleting a whole household still cascades.
- Views (`security_invoker`): `dishes_with_stats` adds `last_cooked_on`, `times_cooked`, `category_ids`;
  `categories_with_counts` adds `dish_count`. Dish lists are sorted by `last_cooked_on asc nulls first`,
  so never-cooked dishes come first.
- RPC: `save_dish()` creates or updates a dish with its categories atomically and requires at least one;
  `my_invites()` and `household_members_list()` expose the emails the client cannot read from `auth.users`.
- Access is checked by `is_household_member()` / `is_household_owner()` (security definer helpers used in policies).

Public sign-ups are disabled (locally via `auth.enable_signup` in `supabase/config.jsonc`,
on the hosted project in the dashboard). Users are created manually: Studio →
Authentication → Users → Add user, with "Auto Confirm User".
