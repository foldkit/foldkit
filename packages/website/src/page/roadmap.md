# Roadmap

## Current Goal

Foldkit is evolving into Effect's full-stack application framework. Effect UI will be its frontend foundation. Read [Foldkit Joins Effect](/blog/foldkit-joins-effect) for the full-stack direction.

## Effect UI

Active frontend development is happening in [Effect UI](https://ui.effect.website/). It is in public preview, and its APIs are experimental.

## Foldkit 0.x

We no longer recommend starting new projects with Foldkit 0.x. We'll keep fixing critical bugs in Foldkit 0.x at least until Effect UI ships with an upgrade guide. The [documentation](/core/architecture) and [example applications](/example-apps) are available for existing applications. See the [pinned project status issue](https://github.com/foldkit/foldkit/issues/1969) for the transition and maintenance policy.

## How Foldkit Got Here

- **June 2025:** I started with the smallest useful version of The Elm Architecture on Effect: a Model, Messages, update, a view, and Commands.
- **August–September 2025:** virtual DOM rendering and routing landed, followed by the first prerelease and Create Foldkit App. At that point, Foldkit became something another person could actually install.
- **October 2025:** foldkit.dev went live, and I started the multiplayer typing game that became Typing Terminal.
- **February 2026:** regular 0.x releases replaced canaries. Foldkit UI began, and Subscriptions and ManagedResources gave external streams and stateful services explicit lifecycles.
- **March–April 2026:** DevTools made the running architecture visible. Scene joined Story so applications could be tested through either update or the rendered view. The Runtime also became inspectable by agents through the Model Context Protocol (MCP).
- **May 2026:** first-class Submodels and a rendering overhaul made large applications easier to divide without giving up one-way data flow or predictable performance.
- **June–July 2026:** Foldkit UI and DevTools became their own packages, the Oxlint plugin began enforcing Foldkit architecture, `@foldkit/markdown` shipped, and the rendering benchmark became reproducible from the repository.
- **August 2026:** build-time SSG and request-time SSR shipped behind an experimental boundary. This site moved onto Foldkit's own SSG path, and the documentation became available as Markdown and through a versioned JSON API for agents.
- **November 2026:** [Foldkit joined Effect](/blog/foldkit-joins-effect), and [Effect UI entered public preview](https://ui.effect.website/).

The [previous Foldkit 0.x roadmap](https://raw.githubusercontent.com/foldkit/foldkit/144eeb4797f1b1d7a07fde8b112bae5d290fe90d/packages/website/src/page/roadmap.md) documents the plans from before Foldkit joined Effect.
