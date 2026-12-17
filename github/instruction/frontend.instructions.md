---
applyTo: "frontend/**"
---
# Frontend rules
- React + Vite + TypeScript strict, Tailwind via the Vite plugin. No UI component library.
- The visual source of truth is docs/design/ (one HTML file and one screenshot per page). Match layout,
  spacing, colors and typography. Never paste a design HTML file into a single component: split it into
  small components and reuse the shared ones.
- Data comes only from the API types in SPEC.md section 9 (frontend/src/api). Never hardcode names, numbers,
  slots or sample data. If a design shows data the API does not provide, omit it and list it at the end of your reply.
- All visible text goes through react-i18next keys (ar and en). Arabic is RTL: use logical utilities
  (ms-, me-, ps-, pe-, start-, end-, text-start), never left/right.
- Every data page has loading, empty and error states. Refetch after mutations, no optimistic updates.
- Fonts and icons load locally from npm packages. No CDN links, no external scripts.
- Colors come from theme tokens or CSS variables. The operator brand color is --brand.
- Each page gets vitest + testing-library tests for its main behavior.
- Files <= 200 lines, functions <= 30 lines, no any, no console.log.