# About Foldkit

## What Foldkit Is

Foldkit is evolving into Effect's full-stack application framework. [Effect UI](https://ui.effect.website/), now in public preview, will be its frontend foundation.

Foldkit 0.x is an open source TypeScript frontend framework built on [Effect](https://effect.website). It follows The Elm Architecture: an application has one Schema-defined Model, events arrive as Messages, a pure `update` function moves the Model forward, and every side effect is described as data and run by the runtime.

The framework ships routing, server rendering, a headless accessible component library, two test frameworks, DevTools, and a project scaffolder. A Foldkit application is a browser single-page application, optionally prerendered or server rendered.

## Who Builds It

Devin Jameson started Foldkit and joined the Effect team to develop its full-stack framework. Read [Foldkit Joins Effect](/blog/foldkit-joins-effect) for more. The Foldkit 0.x source is available on [GitHub](https://github.com/foldkit/foldkit).

Everything is released under the MIT license. The published packages are `foldkit`, `@foldkit/ui`, `@foldkit/node`, `@foldkit/devtools`, `@foldkit/devtools-mcp`, `@foldkit/vite-plugin`, `@foldkit/markdown`, `@foldkit/oxlint-plugin`, and `create-foldkit-app`.

## How It Is Built

Every change lands through a pull request against `main`, with typechecking, linting, unit tests, and browser end-to-end tests running on each one. A merge that touches the site deploys straight to [foldkit.dev](https://foldkit.dev), and only when the bundled framework sources still match their published releases. Package releases take the longer path: they publish a canary snapshot first and deploy it to [canary.foldkit.dev](https://canary.foldkit.dev), which runs the same smoke tests against the real deployment before anything is promoted.

Releases go out through Changesets. Every user-visible change to a published package carries a changeset that becomes its changelog entry.

## Project Status

We no longer recommend starting new projects with Foldkit 0.x. Active frontend development is happening in Effect UI. We'll keep fixing critical bugs in Foldkit 0.x at least until Effect UI ships with an upgrade guide.

## This Site

foldkit.dev is itself a Foldkit application. The documentation, the blog, the searchable API reference, and the in-browser playground all run through the same Model, update, and view that the docs describe. The [source is on GitHub](https://github.com/foldkit/foldkit/tree/main/packages/website).

The site is also built to be read by agents. Every page is available as Markdown, the full documentation is available as one file, and a read-only JSON [Content API](/api) describes the site to a program.

## Where to Go Next

- The [setup guide](/get-started) covers the Foldkit 0.x CLI and generated project structure.
- [Why Foldkit](/introduction/why-foldkit) explains why Foldkit exists and the principles behind its design.
- [Contact](/contact) lists the ways to reach the project.
