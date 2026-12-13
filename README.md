# meals

Sub-project of [vtvz.me](https://vtvz.me), served at <https://vtvz.me/meals/>.

## Deployment

GitHub Pages is deployed via GitHub Actions (`.github/workflows/pages.yml`) on every push to `master`.
The contents of the `site/` directory are published as-is.

Before the site is deployed, the `migrate` job applies pending Supabase migrations
(`supabase db push`). If it fails, the site is not deployed. It needs:

| Name                    | Kind     | Value                                 |
| ----------------------- | -------- | ------------------------------------- |
| `SUPABASE_PROJECT_REF`  | variable | Supabase project ref                  |
| `SUPABASE_ACCESS_TOKEN` | secret   | Supabase personal access token        |
| `SUPABASE_DB_PASSWORD`  | secret   | database password (same as in `.env`) |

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
