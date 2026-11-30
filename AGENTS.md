# Working on Moodwear

## Product decisions

Read `product.md` before implementing or modifying a feature. It is the source of truth for the audience, creative experience, MVP, and product boundaries. Work on the current objective only. Bring significant product or architectural decisions to the owner, explain the tradeoff, and get explicit approval before expanding scope. Challenge complexity that the current task does not need.

## Repository and stack

- Use Next.js App Router, React, strict TypeScript, and Tailwind CSS. Motion for React is the approved animation library. It is currently absent. Adding it or any other dependency requires a concrete need and explicit approval. The same applies to new frameworks, backend providers, databases, component libraries, and state management libraries.
- Use pnpm and respect the installed versions, lockfile, and project configuration. Routes and layouts live in `app/`, shared components in `components/`, and shared utilities in `lib/`. The `@/*` alias resolves from the repository root.
- The starter includes shadcn, Base UI, Lucide, next-themes, and Tailwind animation utilities. Reuse existing code where it fits. The generator example in the template README does not authorize installing packages or generating components. Keep these instructions here. `CLAUDE.md` points to this file.
- For questions about library, framework, SDK, API, CLI, or cloud-service usage, fetch current documentation through Context7. Resolve the library ID first unless the owner provides an exact ID. Choose a reputable, version-matched source when available, then query the full question one concept at a time. Refactoring, business logic, and general programming questions do not need this lookup. For Next.js code, also follow the installed guide requirement below.

## Styling and interaction

- Tailwind CSS is the exclusive styling system. Use utilities on components. Keep `app/globals.css` limited to Tailwind configuration, theme tokens, and essential global styles. Define reusable design tokens with Tailwind theme values and CSS variables. Extract a reusable React component when a UI pattern repeats.
- Do not add CSS Modules, `.module.css` files, component stylesheets, SCSS, styled-components, Emotion, or another CSS-in-JS system. Avoid static inline styles. Motion animation properties and unavoidable values calculated at runtime are the exceptions.
- Follow the owner's visual direction. Favor an image-first editorial layout, expressive typography, clear hierarchy, consistent spacing, and responsive composition. Keep controls accessible by keyboard with visible focus and meaningful labels. Give motion an interaction purpose and respect reduced-motion preferences.
- Avoid generic SaaS dashboards, excessive gradients, decorative cards, unnecessary borders, and gratuitous animations. A design for one screen does not settle the entire visual identity. Seek the owner's direction for brand-wide decisions.

## Engineering

- Favor readable names, small functions, and complete TypeScript types. Avoid unnecessary `any`. Follow established conventions and preserve working behavior outside the requested change.
- Default to Server Components. Use a Client Component where interactivity or a browser API requires it. Keep UI, business rules, and external service calls separate where their responsibilities differ. Introduce abstractions only when they solve a demonstrated problem.
- Keep credentials on the server. Validate user input and external API responses at their boundaries. Treat personal photographs and generated images as private by default. For AI features, account for inference cost, rate limits, and abuse before enabling requests.

## Working with the owner

1. State the goal in one sentence. Read the product definition and inspect the relevant code, configuration, and existing changes.
2. Explain the problem in simple technical terms, recommend one approach, and name the files it will affect and why. Break large changes into small checkpoints.
3. Make the smallest complete change. Keep edits focused and explain unfamiliar APIs, syntax, and architectural choices.
4. Verify the normal user journey, relevant edge cases, accessibility, and responsive behavior. Run the applicable checks from `package.json`: `pnpm lint`, `pnpm typecheck`, and `pnpm build`. Run relevant tests when available. There is currently no test script. Only claim checks that actually ran.
5. Report under **What changed**, **Files changed**, **How it works**, **How to test**, and **What I should understand**. List every created, modified, or deleted file and its purpose. Trace the data or execution flow, give one reproducible test, and disclose material assumptions and outstanding issues. Stop at the requested scope.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
