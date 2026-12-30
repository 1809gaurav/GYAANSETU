# GyanSetu contributor instructions

## Source of truth

- The top-level `client/`, `server/`, and `shared/` folders are the active app.
- The main version is the UI source of truth. Preserve its fonts, text sizes,
  colors, spacing, dimensions, layout, icons, and animations.
- Bring preview features into the main visual style only in their planned phase.
- Do not add MongoDB or Hugging Face TTS endpoints.
- Keep the GyanSarthi provider key on the server; never expose it in client code
  or a `VITE_*` variable.

## UI and accessibility

- Reuse existing Tailwind configuration, CSS, and class names. Do not redesign.
- Preserve keyboard, screen-reader, voice-command, and read-aloud behavior.
- Ask before making a bug fix that changes the UI or its behavior.
- Ask before importing an asset whose purpose or source is uncertain.
- Do not invent exam questions, dates, or factual content. Report content that
  appears missing or incorrect for the user to review.

## Code quality

- Use strict TypeScript, precise types, and no `any`.
- Keep files small and readable; reuse existing helpers and avoid duplication.
- Do not leave unused files or dependencies. Ask before deleting files,
  dependencies, or assets.
- Update directly related documentation and test the behavior being changed.
- Run the smallest relevant checks, then `npm run lint`,
  `npm run format:check`, `npm run check`, and `npm run build` when practical.

## Repository and security

- Work on `phase-0-setup` unless the user approves a different branch.
- Do not push to a remote until the user explicitly approves it.
- Never commit `.env` files, keys, `node_modules/`, or `dist/`.
- Review `.gitignore` and tracked files before the first commit.
- Scan changed files for secrets before every commit.
- Make small commits with clear messages.

## Phases

Complete only the current phase, report what changed and how to test it, then
wait for the user to say `next`.

1. **Phase 0:** repository setup, source organization, lint/format/type-check,
   documentation, and before/after UI baselines.
2. **Phase 1:** all screens using mock data shaped like the real API; reproduce
   the `"xyz"` voice/language concern in a test before changing matching.
3. **Phase 2:** Express API validation/error handling and frontend connection.
4. **Phase 3:** PostgreSQL with Drizzle, then JWT registration/login/logout,
   password hashing, protected routes, and per-user data isolation.
5. **Phase 4:** tests and deployment to Vercel, Render, and hosted PostgreSQL.

Keep the known issues in their approved phases. Do not make a visual change to
the missing Font Awesome icons without showing the user before and after.
