# Accessibility Report — ClientDesk

## Target Standard

WCAG 2.2 Level AA (evaluated via Playwright Chromium DOM inspection on `/login` and source-code audit of `src/components/ui/modal.tsx`, `src/components/app-shell.tsx`, and `src/app/globals.css`).

## Automated & Code-Audit Findings

| Check | Target | Result | Evidence |
| ----- | ------ | ------ | -------- |
| Form input labeling (`A11Y-01`) | `/login` | PASS | `email` and `password` inputs both have matching `<label for="...">` |
| Image alt text | `/login` | PASS | Logo `<img>` has `alt="Akvora"` |
| Icon button labels | `/login` | PASS | Theme toggle (`aria-label="Toggle theme"`) and password toggle (`aria-label="Show password"`) |
| Focus visibility | Global (`globals.css`) | PASS | `*:focus-visible` defines a 2px ring outline with `outline-offset: 2px` |
| Reduced motion support | Global (`globals.css`) | PASS | `@media (prefers-reduced-motion: reduce)` disables modal/drawer animations |
| Landmark regions (`A11Y-02`) | `AuthShell` (`/login`, `/setup`) | FAIL | Playwright reported `landmarks: []` — missing `<main>` landmark |
| Modal ARIA attributes | `src/components/ui/modal.tsx` | PASS | Sets `role="dialog"`, `aria-modal="true"`, `aria-label={title}`, and `Escape` close |
| Modal focus trapping | `src/components/ui/modal.tsx` | FAIL | No focus trap or focus restoration on close; `Tab` can move behind backdrop |

## Recommendations

1. Wrap `AuthShell` (`src/components/auth/auth-shell.tsx`) content in a `<main>` landmark.
2. Add focus trapping (and returning focus to the trigger element on close) inside `Modal` (`src/components/ui/modal.tsx`).
