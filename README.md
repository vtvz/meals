# meals

Sub-project of [vtvz.me](https://vtvz.me), served at <https://vtvz.me/meals/>.

## Deployment

GitHub Pages is deployed via GitHub Actions (`.github/workflows/pages.yml`) on every push to `master`.
The contents of the `site/` directory are published as-is.

The custom domain comes from the user site repo `vtvz/vtvz.github.io`, so this repo needs no `CNAME` file.

## Database (Supabase)

Project `meals` (ref `qjedoohjhertwoqhittk`, region `eu-central-1`), linked via `supabase link`.
Migrations live in `supabase/migrations/` and are applied with:

```sh
supabase db push --remote
```

The database password is read from `SUPABASE_DB_PASSWORD` in the gitignored `.env`.

### Security model: RLS is the source of truth

Migration `lock_down_public_schema` makes every new object in `public` closed by default:

- no automatic grants to `anon` / `authenticated` on new tables, sequences or functions
  (functions also lose the default `PUBLIC` execute);
- event trigger `rls_auto_enable` turns on Row Level Security for every table created in `public`.

For each new table, explicitly `grant` the privileges the API roles need **and** write RLS policies.
Without both, the table is unreachable through the Data API.
