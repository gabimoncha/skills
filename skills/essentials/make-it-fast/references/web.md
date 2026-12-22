# Web

Score by LCP, INP, CLS and TTFB on a throttled mid-range device profile, cold cache and warm cache. Field data uses the 75th percentile, and "good" is LCP 2.5 s, INP 200 ms and CLS 0.1. Use the user's own field data to choose pages when it exists.

## Contract lock

For each hot page, at mobile and desktop widths, signed in and signed out:

- **Visual:** screenshots of the settled page and of its loading, empty and error states.
- **DOM:** the accessibility tree, title, meta tags, structured data and the HTML served without JavaScript.
- **API:** the requests the page makes and the responses it uses. Fewer requests is a win. Different data is a failure.
- **Interaction:** the result of each main action, focus order and the URL after navigation.

## Find where the time goes

| Question | Tool |
| --- | --- |
| How does the page load? | Lighthouse against the production build. Run it at least 5 times, because one score is noise. |
| What blocks the main thread or the LCP element? | Chrome DevTools Performance panel. In a script, Playwright's `browser.startTracing()` writes a trace that panel opens (Chromium only). The Playwright trace viewer is for test debugging. |
| How slow is an interaction? | The `web-vitals` library's attribution build while a script clicks and types. A page-load Lighthouse run cannot measure INP. Its Total Blocking Time is only a proxy. |
| Which components render, and why? | React DevTools Profiler with "Record why each component rendered" on, or the React tracks in the Performance panel. Production React has profiling off. Use a profiling build, such as `next build --profile`, and take final numbers without it. |
| What is in the bundle? | Next.js with Turbopack: `next analyze` (16.4 and later) or `next experimental-analyze` (16.1 to 16.3). Next.js with webpack: `@next/bundle-analyzer`. Vite, Rollup or Rolldown: `rollup-plugin-visualizer`. Any bundle with source maps: `source-map-explorer`. |
| Is the server slow? | High TTFB: load [api-backend.md](api-backend.md) too. |

`why-did-you-render` is archived and expected to break with React Compiler. Use it only where the project already has it.

## Symptoms and fixes

| Symptom | Look for | Fix |
| --- | --- | --- |
| High TTFB | Uncached rendering, serial server fetches, redirects | Static or cached rendering, parallel fetches, streaming the shell |
| LCP waits after HTML arrives | Late discovery, client-side fetch, lazy-loaded hero, blocking CSS or fonts | Put the element in the HTML, preload it, `fetchpriority="high"`, right-sized AVIF or WebP |
| Request waterfall | Fetch in a child after the parent renders, chains of imports | Lift and parallelize fetches, preload the route's data and code |
| Large JavaScript | Barrel imports, duplicate versions, heavy library for one function, polyfills for old browsers | Remove it, split by route and interaction, move work to the server |
| Page visible but dead | Hydration of static content | Server components, islands, partial or deferred hydration |
| Slow INP | Long tasks, layout thrash, synchronous work in the handler | Paint first and defer the rest, split tasks, move work to a worker |
| Re-render storm | Context value rebuilt each render, state held too high, unstable props | Move state down, split the context, then memoize. With React Compiler on, check what it skipped before adding manual memoization. |
| Slow long list | Thousands of mounted rows | Virtualize, or `content-visibility`. Check find-in-page, anchors and screen readers. |
| CLS | Images, ads or embeds without dimensions, font swap | Reserve space, matched fallback font metrics |
| Slow repeat visit | Missing or short cache headers | `immutable` on hashed assets, revalidation on HTML |
| Third-party scripts | Tag managers, chat, analytics | Measure with each one blocked, then defer or ask to remove |

A cached page must never serve one user's content to another. Test the cache key with both contract users.

## Usually needs approval

A CDN or edge runtime, a rendering-mode change that allows stale content, replacing a UI library, removing a third-party script, dropping old browsers.
