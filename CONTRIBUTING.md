# Contributing

Thanks for your interest in this project. Issues and pull requests are welcome, in English or Japanese.

## Before you start

- For a bug, open an issue with the bug report template
- For a new feature or a larger change, open an issue first so that we can agree on the direction before you write code
- Small fixes (typos, translations, obvious bugs) can go straight to a pull request

## Development

See "Local development" in the [README](README.md#local-development). In short (Node.js 22.18 or later):

```sh
npm install
npm run dev:maplibre      # no setup needed
npm run dev:google-map    # needs VITE_GOOGLE_MAPS_API_KEY in apps/google-map/.env.local
```

Before you open a pull request:

```sh
npm run format    # format and sort imports with Biome
npm run lint
npm run build     # type check and build both apps (the Google Maps app needs an API key; any value works for the build)
```

There are no automated tests yet, so please also check your change in a browser.

## Guidelines

The design rules are written in [AGENTS.md](AGENTS.md) (it is also the instructions for coding agents). The main ones:

- **Keep the two apps in sync.** Each app only creates its base map. Everything else lives in the shared packages (`packages/`). A change to the map must work the same in both apps
- **Avoid `useEffect`.** State lives in a store outside React (`packages/ui/src/store.ts`), and the map and the URL subscribe to it directly. Use event handlers, ref callbacks, `useSyncExternalStore`, and `use()` instead
- **UI strings go in `packages/ui/src/i18n/`**, in every language
- **The link preview images** (`packages/ui/public/og/`) show each language's `title` and `description`. If you change those strings, say so in the pull request so that the images can be remade
- **Update both READMEs** (`README.md` and `README_ja.md`) when you change something they describe
- **Write code comments and commit messages in English**
- **Don't add hosting-specific config** (such as `wrangler.jsonc` or serverless functions). The apps must stay plain static sites

## Releases

Changes are recorded only in [GitHub Releases](../../releases) (there is no CHANGELOG file). The release notes are generated from the titles of the merged pull requests, so please give your pull request a title that describes the change in an English sentence (for example, "Add a filter for the award year").

Versions follow [Semantic Versioning](https://semver.org/), with git tags as the source of truth. For this app, a major version means a change that needs action from people who host it, or that changes how already-shared URLs look (URL parameters, language paths, environment variables, build commands, the required Node.js version).

## Data

The data in `packages/data/data/` belongs to Tabelog (Kakaku.com, Inc.) and is not covered by the MIT License (see [NOTICE.md](packages/data/data/NOTICE.md)). For this reason:

- Pull requests that add or change the data are not accepted. If a restaurant looks wrong, please open an issue instead
- Information that changes over time (business hours, ratings, closures, and so on) is intentionally not included

## License

By contributing, you agree that your contributions to the source code are licensed under the [MIT License](LICENSE).
