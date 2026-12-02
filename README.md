# Ebook Search for Amazon.de

A small, browser-only application for composing Amazon.de Kindle search links. Choose filters, inspect the generated URL, and open the results on Amazon.

[Open the GitHub Pages app](https://crispstrobe.github.io/ebook-search-de/).

The application is plain HTML, CSS, and JavaScript. It needs no Amazon API key, server, database, framework, or npm dependencies. It can be hosted on Vercel, GitHub Pages, or any static web server, including beneath a repository subdirectory.

## Included features

- Separate Kindle+ subscription, €0 purchase-price, and all-Kindle search modes.
- A searchable, expandable map of 98 archived category entries, with English and German-store branches and fantasy/science-fiction subcategories.
- Keywords, author, language, title, series, publisher, ratings, publication month, purchase-price range, and sorting.
- A live Amazon URL preview and a decoded parameter view.
- Amazon search-link import, including additional refinements the form does not represent; tracking and affiliate parameters are removed.
- Local saved searches, JSON backup import/export, and shareable links that restore the exact settings.
- A responsive layout, keyboard access, and a persistent search action on small screens.
- Generated source download, Vercel configuration, and a GitHub Pages deployment workflow.

## Run locally

Use Node.js 22:

```sh
npm run dev
```

Open the printed address, normally `http://localhost:4173/`. No `npm install` is required. Serve the app over HTTP; double-clicking `index.html` uses `file://`, which browsers restrict for JavaScript modules.

## Deploy

| Target | Included configuration | Setup |
| --- | --- | --- |
| Vercel | `vercel.json` | Import the repository. The configuration runs the tests and build, then serves `dist/`. No environment variables are required. |
| GitHub Pages | `.github/workflows/deploy-pages.yml` | Push the files, then select **Settings → Pages → Source → GitHub Actions**. Run the deployment workflow on the default branch. |
| Any static host | The generated `dist/` | Upload the directory contents while preserving the relative paths. |

See [deployment instructions](docs/DEPLOYMENT.md) for the complete steps, CLI alternatives, and project-subdirectory checks.

## Development commands

```sh
npm test
npm run build
npm run preview
npm run source:zip
```

`build` copies the static application from `public/` into a clean `dist/`, adds `.nojekyll`, and generates `dist/downloads/kindle-finder-source.zip` for the app's **Download source** link. It makes no network requests. `preview` serves that complete output. The live source server (`dev`) serves `public/`; use `preview` to check the generated download. `source:zip` separately creates a portable source archive in the project directory's parent; to choose a destination, use:

```sh
npm run source:zip -- /absolute/path/kindle-finder-source.zip
```

The archive includes source, tests, documentation, and both deployment configurations. It excludes Git history, host identity files, credentials, build output, and downloads. It is generated with Node's standard library and does not require a separate ZIP utility.

## How the search works

Amazon handles catalogue search and filtering. This app constructs a URL for Amazon's `/s` endpoint, with the Kindle index and refinements such as category and author. For example, the original reference search is:

```text
https://www.amazon.de/s?i=digital-text&rh=n%3A530886031%2Cp_n_feature_nineteen_browse-bin%3A4787284031%2Cp_27%3Awight&s=relevancerank
```

After URL decoding, the `rh` value contains three comma-separated refinements:

```text
n:530886031
p_n_feature_nineteen_browse-bin:4787284031
p_27:wight
```

The category identifiers and refinement parameters come from Amazon links and documented research. Amazon does not provide a stable public contract for these shopping URLs. Catalogue membership, prices, filter behaviour, and category IDs can change. This project's tests check its URL construction and local behaviour; they do not prove that Amazon currently applies every refinement. See [filter mapping notes](docs/FILTER-MAPPINGS.md) for evidence and verification status.

Kindle subscription eligibility and a €0 purchase price are separate criteria. Always review Amazon's current offer before borrowing or buying.

## Architecture and privacy

- Application files are in `public/`; reusable logic and data are in `public/assets/`.
- Development and packaging tools use only Node's standard library.
- Relative asset paths allow the same build at `/` and `/repository-name/`.
- Search-state links use the URL fragment, so they do not require server rewrites.
- Saving a search or importing a backup stores it in the current browser and origin. Ordinary drafts are held in memory. Use export and import to move saved searches between browsers or sites.
- GitHub logs visitor IP addresses for security when serving GitHub Pages. Search terms are sent to Amazon.de when the visitor opens the generated search. Search settings are visible to anyone given the full share link. See the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- The app does not fetch Amazon results, scrape Amazon, or require access to your Amazon account. Opening a generated search navigates to Amazon, where Amazon's own session and settings apply.

This is an independent utility and is not affiliated with or endorsed by Amazon.

## Validation

The query module has 24 automated tests, including a byte-for-byte regression for the original `wight` URL, Unicode and punctuation, subscription versus zero-price filtering, date/price validation, URL imports, additional refinements, tracking removal, and share-state restoration.

Browser checks covered the original link, saved-search persistence after reload, extra-filter imports, custom category edits, shared settings, invalid price ranges, publication month controls, and the 390px/768px responsive frames. The same application was loaded beneath a project subdirectory and its copied search link retained that subdirectory. This validates local app behaviour; Amazon catalogue results were not live-validated. The public GitHub Pages deployment is linked above.
