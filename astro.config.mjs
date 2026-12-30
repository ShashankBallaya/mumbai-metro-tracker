// @ts-check
import { defineConfig } from 'astro/config';

// Static-first build for Cloudflare Pages. No adapter: every page is prerendered.
export default defineConfig({
  site: 'https://www.mumbaimetrotracker.com',
  output: 'static',
  // The styles travel inside the page, so the first paint never waits on a second request (it was four or five).
  build: { inlineStylesheets: 'always' },
  // `astro dev` only: bundle the lazily loaded libraries up front. Otherwise Vite finds them when the map or the
  // 3D scene first loads, bundles them again, and the open page gets "504 Outdated Optimize Dep": no map, no train.
  vite: { optimizeDeps: { include: ['maplibre-gl', 'three', 'gsap', 'gsap/ScrollTrigger', 'gsap/SplitText', 'lenis'] } },
});
