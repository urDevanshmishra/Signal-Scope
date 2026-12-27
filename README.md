# SignalScope

An interactive **Signals and Systems** virtual laboratory built for engineering students, centered on learning **from equation to waveform**.

## Overview

- **`/`** — Dark-mode landing page with floating frosted-glass navigation bar, custom SVG waveform illustrations, workflow overview, and direct entry into the laboratory.
- **`/lab`** — Lazy-loaded interactive laboratory containing three focused workspaces:
  1. **Equation Builder** (default) — Safe AST-based mathematical expression parser (`t`, `π`/`pi`, `e`, `sin`, `cos`, `tan`, `exp`, `log`, `ln`, `sqrt`, `abs`, `sinc`), continuous-time plotting with domain-error and pole/asymptote gap detection, adaptive time-window controls, and plain-language equation analysis.
  2. **Signal Generator** — Ten standard continuous-time signals (periodic: sine, cosine, square, triangular, sawtooth; non-periodic: unit step, unit impulse, unit ramp, exponential decay, sinc), Continuous-Time / Discrete-Time / Compare views, sampling frequency controls, Nyquist rate & aliasing analysis, and approximate signal reconstruction.
  3. **Fourier Series** — Pure TypeScript harmonic synthesis engine (`N = 1…50`, default `5`), original vs. approximation waveform comparison, individual harmonic explorer, amplitude spectrum with Nyquist reference line, coefficient table, and Gibbs phenomenon guidance.

No backend server, database, authentication, or API keys are required. All signal calculations run client-side in the browser.

## Tech Stack

- **UI & Routing**: React 19, TypeScript (strict mode), React Router DOM 7
- **Build & Tooling**: Vite 8, Tailwind CSS 4 + modular CSS stylesheets, Lucide React
- **Visualization**: Chart.js 4 + `react-chartjs-2` (canvas rendering with custom stem and spectrum plugins)
- **Testing**: Node built-in test runner via `tsx --test`

## Local Development

Install dependencies and run the development server:

```bash
# With Bun (matches container lockfile bun.lock)
bun install
npm run dev

# Or with npm in a standalone checkout (remove bun.lock first if generating package-lock.json)
npm install
npm run dev
```

The app runs locally at `http://localhost:3000`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `3000`. |
| `npm run build` | Build the production bundle into `dist/` (with lazy-loaded `/lab` route chunk). |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run strict TypeScript type checking (`tsc --noEmit`). |
| `npm test` | Run all unit and regression tests via `tsx --test`. |
| `npm run clean` | Remove `dist/` and `server.js` cross-platform using Node.js. |

Additional strict checks:

```bash
npx tsc -p tsconfig.test.json --noEmit
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
```

## Performance Design & Limits

SignalScope is tuned to stay responsive on student hardware (target baseline: **Intel Core i3-7020U, 4 GB RAM, Windows 10**):

- **Code splitting**: `/lab` (including Chart.js and all mathematical modules) is lazy-loaded so the `/` landing page stays lightweight.
- **No continuous animations**: Chart.js animations are disabled (`animation: false`) and datasets use `parsing: false` where safe.
- **Bounded plot resolution**:
  - Equation Builder caps base plotted points at `3,000` (`default: 800`) and inserted singularity gap points at `200`, with bounded midpoint bisection (`640` probes max) for non-affine poles.
  - Signal Generator caps periodic/non-periodic plotting points at `MAX_PLOT_POINTS` (`50,000`) and discrete samples at `MAX_DISCRETE_SAMPLES` (`10,000`).
  - Fourier Series caps harmonic order at `50` (`default: 5`) and evaluates terms directly without redundant per-sample struct validation.
- **Error boundaries**: A top-level `AppErrorBoundary` and reusable per-chart `ChartErrorBoundary` prevent render failures from crashing sibling views or exposing stack traces.

## Project Structure

```text
src/
├── components/
│   ├── charts/      # 6 Chart.js components + UnitImpulseVisualization
│   ├── controls/    # Parameter, sampling, time-range, and harmonic controls
│   ├── equation/    # Equation Builder workspace and overview
│   ├── fourier/     # Fourier Series workspace and controls
│   ├── lab/         # Signal Generator info and workspace panels
│   ├── navbar/      # GlassNavbar, MobileMenu
│   ├── sections/    # Landing page sections and SiteFooter
│   └── ui/          # Shared UI primitives, SVG waveforms, error boundaries
├── data/            # Navigation, presets, landing and learning content
├── hooks/           # useResizeObserver
├── logic/           # Pure math modules (zero React/DOM/Chart.js imports) + tests
├── pages/           # LandingPage (/) and lazy-loaded LabPage (/lab)
├── styles/          # variables.css, global.css, navbar.css, landing.css, lab.css
├── utils/           # Display formatters and chart-data adapters + tests
├── App.tsx          # Routes, Suspense fallback, AppErrorBoundary
├── index.css        # Tailwind and stylesheet entry point
└── main.tsx         # React root mount
```

## Deployment Notes

- **Static SPA hosting**: `/lab` uses client-side routing via `BrowserRouter`. When deploying `dist/` to a standalone static host (such as Netlify, Vercel, or Cloudflare Pages), configure a rewrite rule so unknown paths serve `index.html` with HTTP 200. (No host-specific rewrite file is bundled by default.)
- **Template dependencies**: This workspace retains AI Studio runtime template packages (`@google/genai`, `express`, `dotenv`, `@types/express`) for platform compatibility. They are not imported or used by the client-side application.
