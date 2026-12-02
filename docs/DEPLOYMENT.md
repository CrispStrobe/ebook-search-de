# Deploying Kindle Finder

The deployable app consists of static files. It has no server routes, environment variables, API keys, build dependencies, or database migrations. Local tools and the supplied CI use Node.js 22. The browser does not need Node.

## Vercel

### Deploy from a Git repository

1. Put the complete source directory in a GitHub, GitLab, or Bitbucket repository, preserving the `.github` directory if you also want GitHub Pages support.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Use the directory containing `package.json` as the project's Root Directory.
4. The included `vercel.json` sets Framework Preset to **Other**, Build Command to `npm test && npm run build`, and Output Directory to `dist`.
5. Deploy. Subsequent commits to the configured production branch can trigger new deployments.

You do not need to add environment variables. There are no npm package dependencies; Vercel's normal dependency installation step is harmless and can be skipped if desired.

### Deploy with the Vercel CLI

With the Vercel CLI installed and authenticated, run from the project directory:

```sh
vercel
```

Follow the CLI's project-selection steps. To publish a production deployment after reviewing a preview:

```sh
vercel --prod
```

The hosting configuration is intentionally platform-specific only at the repository root. The static app never calls Vercel functions.

## GitHub Pages

### Recommended: the included GitHub Actions workflow

1. Create a GitHub repository and push the source files, including `.github/workflows/deploy-pages.yml`.
2. Open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. Open **Actions → Deploy to GitHub Pages → Run workflow** and select the repository's default branch. Later pushes to `main` or `master` trigger the workflow automatically.
4. The workflow tests the app, creates `dist/`, uploads it, and publishes it. The deployment job exposes the resulting site URL.

The workflow deploys only when the selected branch is the repository's default branch. If you use a default branch other than `main` or `master`, add its name to the workflow's `on.push.branches` list. Manual runs still work on any correctly configured default branch.

The workflow uses separate build and deployment jobs. Only the deployment job receives `pages: write` and `id-token: write`; the build job can read source and Pages configuration. No personal access token or repository secret is required. The `github-pages` deployment environment must permit the chosen default branch.

GitHub Pages availability depends on the repository visibility and GitHub plan. See the [official Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

### Repository subpaths

A project site commonly lives at an address such as:

```text
https://USERNAME.github.io/REPOSITORY/
```

The application uses relative asset URLs and fragment-based search links, so the repository name does not need to be compiled into the source. Keep the trailing slash on the base URL, and preserve the `assets/` directory alongside `index.html`.

To check the same arrangement locally:

```sh
npm run build
npm run preview -- --base /kindle-finder/
```

Open `http://localhost:4173/kindle-finder/`. This serves the same files at a project subpath rather than at the site root.

### Alternative: branch-based publishing

If you prefer publishing a directory from a branch, copy the **contents** of `dist/` to the root or `docs/` folder of that publishing branch and select it under **Settings → Pages**. Keep the generated `.nojekyll` file. Do not select this source repository's `docs/` folder directly: it contains maintenance documentation, not the application.

## Other static hosting

Run `npm run build`, then upload the contents of `dist/`. The build includes `.nojekyll` and a matching portable ZIP for the app's **Download source** link. The app itself needs no bundler; the build copies static source and creates that source download.

No SPA fallback or wildcard rewrite is required. The application has one document, and saved search links use its URL fragment.

## Local preview options

```sh
npm run dev -- --host 0.0.0.0 --port 8080
npm run preview -- --port 8080 --base /kindle-finder/
```

`dev` serves `public/`. `preview` serves `dist/`, including the generated source download. The server also accepts `--dir DIRECTORY`, supports `GET` and `HEAD`, sends the JavaScript MIME type for `.mjs` files, and returns a real 404 for missing assets. Preview runners may pass `--strictPort`; the server always fails if the requested port is unavailable. It is a small development server; production hosting should serve the static files directly.

## Maintenance

- Update the relevant records in `public/assets/` when Amazon changes its category or refinement identifiers.
- Keep `docs/FILTER-MAPPINGS.md` synchronized with the mapping's sources and validation status.
- Run `npm test` and `npm run build` before deploying changes.
- Use a new browser session or refresh after deploying to check that the host is serving the updated files.
- Saved searches in browser storage remain tied to the deployment origin. An independent deployment does not share another origin's browser data.

## Official hosting references

- [Vercel static configuration](https://vercel.com/docs/project-configuration/vercel-json): `framework`, `buildCommand`, `outputDirectory`, and headers.
- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages): build artifact, deployment permission, environment, and dependency requirements.
- [GitHub publishing source configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site): choosing GitHub Actions or a publishing branch.
- [actions/setup-node](https://github.com/actions/setup-node): configuring the Node.js version for CI.

These references were checked on 1 December 2026. A deployable configuration has been supplied; publication to a particular Vercel project or GitHub repository requires selecting that account and project.
