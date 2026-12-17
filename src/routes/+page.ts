// Emit build/index.html (an empty app shell, since ssr is off) so that the PWA
// start URL /mealoop/ is answered with 200 instead of GitHub Pages' 404 fallback.
export const prerender = true;
