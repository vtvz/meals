# meals

Sub-project of [vtvz.me](https://vtvz.me), served at <https://vtvz.me/meals/>.

## Deployment

GitHub Pages is deployed via GitHub Actions (`.github/workflows/pages.yml`) on every push to `master`.
The contents of the `site/` directory are published as-is.

The custom domain comes from the user site repo `vtvz/vtvz.github.io`, so this repo needs no `CNAME` file.
