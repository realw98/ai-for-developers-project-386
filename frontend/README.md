# Frontend

The frontend is built with React, TypeScript, and Vite. Oxlint handles linting, and
Oxfmt handles formatting.

## Formatting

From the repository root, run `make format-frontend` to format frontend files or
`make check-format-frontend` to check formatting without changing files.

Formatting is checked as part of `make check`. Oxfmt excludes generated API SDK
files in `src/generated/` and shadcn/ui components in `src/components/ui/`.
