# Chasing mobile Lighthouse 100

Ondra already scored 100 on desktop. This is the write-up of the mobile pass: what was slow, what I changed, and how I measured it without fooling myself.

## Measure in the right place first

My first local mobile runs said Performance **69–76**. PageSpeed Insights on the live site said **99**:

| PageSpeed Insights, mobile (live site, before) | |
|---|---|
| Performance / Accessibility / Best Practices / SEO | 99 / 100 / 100 / 100 |
| First Contentful Paint | 1.1 s |
| Largest Contentful Paint | 2.0 s |
| Total Blocking Time | 10 ms |
| Cumulative Layout Shift | 0 |
| Speed Index | 2.4 s |

The gap is the machine. Lighthouse's mobile mode doesn't slow the CPU for real. It records a trace on your computer, then *simulates* a phone by multiplying the CPU time it saw by 4. My laptop was busy, and its Lighthouse CPU benchmark swung from 714 to 1,809 between runs, so the same page scored anywhere from 60 to 76. Two rules came out of that:

1. **Absolute scores come from PageSpeed Insights**, which runs on fixed hardware.
2. **Local runs are only for A/B tests**: two builds on the same machine, runs alternating between them, compared by median.

## What was slow

The LCP element on a phone is the first line of the hero's animated transcript. It was in the server HTML, yet Lighthouse put 2.8 s of "render delay" in front of it. Everything the main thread does before that paint is multiplied by 4, so the targets were:

- **Motion** (the animation library), about 200 KB of JavaScript. It was used for three small effects: transcript lines blurring in, the price rolling when you switch billing, and the waitlist success message.
- **Lenis smooth scroll**, which loaded and ran on every device, although touch screens keep native scrolling anyway.
- **Huge `filter: blur()` layers.** A 900 × 600 px glow blurred by 120 px, more glows in the mockup and the call to action, and a `backdrop-blur` across the whole mockup. Blurs that size are expensive to paint on a slow CPU.
- **A blur in the mockup's entrance animation**, so the LCP text was repainted every frame while it rose into place.

## What I changed

| Change | Why it's safe |
|---|---|
| Rewrote the three Motion effects as CSS keyframes (`enter-blur`, `price-roll`, `pop-in`, `wave-bar`) and removed the dependency | They look the same. Exit animations were cut, which nobody notices in a 0.4 s swap. |
| Lenis now loads with `import()` after `requestIdleCallback`, and only when `(hover: hover) and (pointer: fine)` | Phones never download it. Desktop still gets smooth scrolling. |
| Glows are `radial-gradient(closest-side, …)` instead of `blur()` | A soft radial gradient looks nearly the same as a heavily blurred circle, and it costs almost nothing to paint. |
| The mockup's entrance animation uses transform only, with no filter | The LCP text paints once and is then just moved. |
| The first transcript line skips the entrance animation | It's in the server HTML, so it shows up in the very first paint. |
| `prefers-reduced-motion` reads through `useSyncExternalStore` | Same behavior as before, without Motion's hook. |

## Result

An A/B test on one machine: `main` and this branch as production builds, served side by side, with 5 Lighthouse mobile runs each, alternating between the two. Medians:

| | Performance | LCP | Total Blocking Time | Speed Index | JavaScript (transferred) |
|---|---|---|---|---|---|
| Before (`main`) | 71 | 3.37 s | 834 ms | 2.61 s | 212 KB |
| After | 81 | 3.19 s | 487 ms | 1.90 s | 165 KB |
| Change | +10 | −5% | **−42%** | **−27%** | **−22%** |

These numbers are lower than PageSpeed's because this machine is slower; only the difference between the two rows matters. Preview deployments sit behind Vercel's login, so PageSpeed Insights can't test them. The absolute score is checked on the live URL after deploy: [run PageSpeed Insights](https://pagespeed.web.dev/report?url=https%3A%2F%2Fondra-saas-landing.vercel.app%2F&form_factor=mobile).

## What's left

- React and the Next.js runtime are now the largest script, about 230 KB before compression. On a simulated phone, their startup is most of the remaining Total Blocking Time.
- The HTML is about 119 KB, because Next.js inlines the React Server Components payload next to the markup. It compresses well, but it is still parsed before first paint.
- The stylesheet is 70 KB, or about 12 KB compressed. It is almost all utility classes the page actually uses, so there isn't much to remove.
