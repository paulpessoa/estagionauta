**English** | [Português](design-system.pt-BR.md)

# Design system

This document is based on **[DESIGN.md](DESIGN.md)**, the brand and visual specification for Estagionauta, and maps it to what is currently implemented in the code (`tailwind.config.ts`, `src/index.css`, `components.json`, `src/components/ui/`).

> **Status.** DESIGN.md defines the target "cosmic" identity (custom palette, Space Grotesk + Inter, dark-first). The code today runs on the **shadcn/ui default tokens (base color `slate`)** plus Tailwind palette utilities (mostly violet, indigo, blue and purple) applied per component. The brand tokens from DESIGN.md are not yet declared as CSS variables, and the app is forced to light mode. Sections 2 to 11 document both layers, and section 12 lists the gaps.

## 1. Brand

From [DESIGN.md](DESIGN.md):

- **Name:** Estagionauta (estagiário + astronauta)
- **Tagline:** "Sua missão rumo ao estágio ideal"
- **Audience:** Brazilian university students (18 to 25), digital natives, budget-conscious
- **Metaphor:** a space mission. The student is an astronaut navigating career options; the theme is a subtle undercurrent.
- **Logo assets:** `public/logo.png` (header and footer), `public/estagionauta.svg` (Open Graph image), favicons and `site.webmanifest` in `public/`.

## 2. Color

### 2.1 Brand palette (target, from DESIGN.md)

| Token | HSL | Hex | Usage |
|---|---|---|---|
| `--cosmic-indigo` | `245 58% 51%` | `#5B4AE4` | Primary brand: CTAs, links, focus |
| `--cosmic-indigo-light` | `245 80% 68%` | `#8B7EF2` | Hover, secondary accents |
| `--cosmic-indigo-dark` | `245 58% 40%` | `#463AB5` | Pressed, dark-mode primary |
| `--nebula-violet` | `270 60% 58%` | `#9B59D0` | Gradient endpoints, highlights |
| `--aurora-teal` | `174 62% 47%` | `#2DB8A0` | Success, positive feedback, credits |
| `--solar-amber` | `38 95% 60%` | `#F5A623` | Warnings, badges, premium |
| `--meteor-rose` | `340 75% 60%` | `#E44D7B` | Destructive, urgent alerts |

Neutrals (`--void-*`): `950 #0A0B14`, `900 #111224`, `800 #1A1B33`, `700 #2A2B47`, `600 #4A4B6A`, `400 #8B8CA8`, `200 #CDCEE0`, `100 #EDEDF5`, `50 #F7F7FC`, `0 #FFFFFF`. Dark mode uses 950 to 600 for backgrounds, surfaces, borders and muted text; light mode uses 200 to 0.

Gradients: `--gradient-cosmic` (`#5B4AE4 → #9B59D0 → #E44D7B`, hero and CTA), `--gradient-nebula` (8% indigo/violet card shimmer), `--gradient-aurora` (`#2DB8A0 → #5B4AE4`, success/credits), `--gradient-void` (dark radial background).

> Note: in DESIGN.md the HSL and hex columns are close but not identical (for example `245 58% 51%` converts to `#463ACB`, not `#5B4AE4`). Pick one as canonical when these tokens are added to `src/index.css`.

### 2.2 Implemented semantic tokens (`src/index.css`)

These are the shadcn/ui variables consumed by `tailwind.config.ts` as `hsl(var(--token))`.

| Token | Light (HSL / hex) | Dark (HSL / hex) | Usage |
|---|---|---|---|
| `--background` | `0 0% 100%` / `#FFFFFF` | `222.2 84% 4.9%` / `#020817` | Page background |
| `--foreground` | `222.2 84% 4.9%` / `#020817` | `210 40% 98%` / `#F8FAFC` | Body text |
| `--card`, `--popover` | same as background | same as background | Cards, popovers |
| `--primary` | `222.2 47.4% 11.2%` / `#0F172A` | `210 40% 98%` / `#F8FAFC` | Default button, links, spinners |
| `--primary-foreground` | `210 40% 98%` / `#F8FAFC` | `222.2 47.4% 11.2%` / `#0F172A` | Text on primary |
| `--secondary`, `--muted`, `--accent` | `210 40% 96.1%` / `#F1F5F9` | `217.2 32.6% 17.5%` / `#1E293B` | Secondary buttons, hover fills, muted areas |
| `--muted-foreground` | `215.4 16.3% 46.9%` / `#64748B` | `215 20.2% 65.1%` / `#94A3B8` | Secondary text |
| `--destructive` | `0 84.2% 60.2%` / `#EF4444` | `0 62.8% 30.6%` / `#7F1D1D` | Destructive actions |
| `--border`, `--input` | `214.3 31.8% 91.4%` / `#E2E8F0` | `217.2 32.6% 17.5%` / `#1E293B` | Borders, inputs |
| `--ring` | `222.2 84% 4.9%` / `#020817` | `212.7 26.8% 83.9%` / `#CBD5E1` | Focus ring |
| `--sidebar-*` | `0 0% 98%` background, ring `#3B82F6` | `240 5.9% 10%` background, primary `#1D4ED8` | shadcn sidebar component |
| `--radius` | `0.5rem` | — | Base radius |

### 2.3 Brand color in practice

Since the brand palette is not tokenized yet, components use Tailwind palette classes directly:

- **Brand accents:** `violet-500/600`, `indigo-600`, `blue-600`, `purple-600/700` (text, borders, focus rings such as `focus-visible:ring-violet-500`).
- **Signature gradients:** `from-violet-600 to-indigo-600` is the most repeated; the landing hero uses `from-blue-600 via-purple-600 to-purple-700`; header CTAs use `from-cyan-500 via-blue-500 to-purple-600`.
- **Neutrals:** `gray-300…900` and `slate-200/700` for text and surfaces.
- **Status:** `green-*` / `teal-*` for success and credits, `yellow-*` / `amber-*` for warnings and premium, `red-*` for errors. These are the roles DESIGN.md gives to aurora teal, solar amber and meteor rose.
- **Rover pulse:** the floating Rover button uses a `pulse-shadow` keyframe with `rgba(124, 58, 237, …)` (violet-600), declared in `src/App.tsx`.

## 3. Typography

**Target (DESIGN.md)**

| Role | Font | Fallback | Weight |
|---|---|---|---|
| Headings | Space Grotesk | `system-ui, sans-serif` | 600 to 700 |
| Body | Inter | `system-ui, sans-serif` | 400 to 500 |
| Mono | JetBrains Mono | `monospace` | 400 |

| Level | Size | Weight | Line height | Tracking |
|---|---|---|---|---|
| display | 48px / 3rem | 700 | 1.1 | -0.02em |
| h1 | 36px / 2.25rem | 700 | 1.2 | -0.015em |
| h2 | 28px / 1.75rem | 600 | 1.25 | -0.01em |
| h3 | 22px / 1.375rem | 600 | 1.3 | -0.005em |
| h4 | 18px / 1.125rem | 600 | 1.4 | 0 |
| body-lg | 18px / 1.125rem | 400 | 1.6 | 0 |
| body | 16px / 1rem | 400 | 1.6 | 0 |
| body-sm | 14px / 0.875rem | 400 | 1.5 | 0 |
| label | 12px / 0.75rem | 500 | 1.4 | 0.04em |

**Implemented**

- No web font is loaded globally (`index.html` and `src/index.css` have no font imports), so the UI uses Tailwind's default sans stack. Inter is imported only inside the printable/exportable template of the recess calculator (`src/pages/CalculadoraRecesso.tsx`).
- Sizes come from Tailwind defaults. Most used: `text-sm` and `text-xs` for UI text; `text-xl` to `text-4xl` for headings; `text-5xl`/`text-6xl` only on hero areas.
- Weights: `font-medium`, `font-semibold` and `font-bold` dominate; `font-extrabold`/`font-black` appear on a few hero numbers and titles.

## 4. Spacing, layout, radius and shadows

**Target (DESIGN.md):** 4px base scale (`xs 4`, `sm 8`, `md 16`, `lg 24`, `xl 32`, `2xl 48`, `3xl 64`, `4xl 96`); container max 1200px with 16/24/32px padding; 12-column grid on desktop; 24px gaps; cards `rounded-2xl` with 24px padding; buttons and inputs `rounded-xl`.

**Implemented**

- Tailwind's default 4px spacing scale. Most frequent: `gap-2`, `gap-1`, `gap-4`, `p-4`, `px-4`.
- Page container convention (from `docs/task.md`): `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`. The Tailwind `container` is centered with `2rem` padding and a `1400px` max at `2xl`.
- Radius tokens: `lg = var(--radius)` (8px), `md = 6px`, `sm = 4px`. In practice `rounded-full` (avatars, badges, pills) and `rounded-lg` are the most used, then `rounded-xl` and `rounded-md`; `rounded-2xl` is rare.
- Shadows: Tailwind defaults, mostly `shadow-md`, `shadow-sm` and `shadow-lg`; `shadow-2xl` on highlighted landing cards.
- Header: fixed, translucent glass (`bg-white/30 backdrop-blur-lg`, `border-border/40`, `shadow-lg`); content is offset with `pt-14`.

## 5. Breakpoints

| Name | Width | Source |
|---|---|---|
| `sm` | ≥ 640px | Tailwind default |
| `md` | ≥ 768px | Tailwind default; also `MOBILE_BREAKPOINT` in `src/hooks/use-mobile.tsx` |
| `lg` | ≥ 1024px | Tailwind default |
| `xl` | ≥ 1280px | Tailwind default |
| `2xl` (container) | 1400px | `tailwind.config.ts` |

DESIGN.md names the same ranges as `mobile` (< 640), `tablet` (640 to 1023), `desktop` (≥ 1024) and `wide` (≥ 1400). `md:` is by far the most used responsive prefix in the code, followed by `sm:` and `lg:`.

## 6. Dark mode

- Tailwind uses `darkMode: ["class"]` and `src/index.css` defines a full `.dark` token set.
- `src/App.tsx` mounts `next-themes` with `defaultTheme="light"`, `forcedTheme="light"` and `enableSystem={false}`, so **the app currently ships light-only**. `src/components/theme-toggle.tsx` exists but is not mounted.
- DESIGN.md asks for **dark as default** ("deep space", never pure black; use `--void-950`). Some components already carry `dark:` classes (for example the header), which will matter once the theme is unlocked.

## 7. Iconography

- **Library:** `lucide-react` (imported in about 80 files).
- **Sizes in code:** shadcn buttons force `[&_svg]:size-4` (16px); inline icons typically use `h-4 w-4`; loaders use `h-8 w-8`.
- **Guidance (DESIGN.md):** 20px default, 16px compact, 24px hero/empty states, stroke 1.5, inherit text color. Thematic icons: `Rocket` (start/CTA), `Star` (ratings, premium), `Sparkles` (AI), `Globe` (map/agencies), `Award` (achievements), `GraduationCap` (education), `Briefcase` (careers).

## 8. Motion

- `tailwindcss-animate` plus the shadcn `accordion-down/up` keyframes (0.2s ease-out).
- Framer Motion is used in the Rover drawer and the interview simulator.
- `pulse-shadow` keyframe for the floating Rover button (`src/App.tsx`).
- `src/components/Starfield.tsx` implements the particle background DESIGN.md mentions, but it is not currently imported by any page.
- DESIGN.md rules: ease-out, nothing longer than 400ms, button hover 200ms, card hover 300ms, modal enter 250ms, respect `prefers-reduced-motion`. No reduced-motion handling was found in the active styles (`src/App.css`, which has one, is a Vite template leftover and is not imported).

## 9. Components

### 9.1 shadcn/ui primitives (`src/components/ui/`)

Configured by `components.json` (style `default`, base color `slate`, CSS variables on, aliases `@/components`, `@/lib`, `@/hooks`). Available: accordion, alert, alert-dialog, aspect-ratio, avatar, badge, breadcrumb, button, calendar, card, carousel, chart, checkbox, collapsible, command, context-menu, dialog, drawer, dropdown-menu, form, hover-card, input, input-otp, label, menubar, navigation-menu, pagination, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, skeleton, slider, sonner, switch, table, tabs, textarea, toast/toaster, toggle, toggle-group, tooltip.

Project-specific additions in the same folder: `searchable-select.tsx`, `avatar-upload.tsx` (uploads to Supabase Storage), `confirm-dialog.tsx`.

**Button** (`button.tsx`, CVA)

| Variant | Style |
|---|---|
| `default` | `bg-primary text-primary-foreground hover:bg-primary/90` |
| `destructive` | `bg-destructive text-destructive-foreground` |
| `outline` | `border border-input bg-background`, accent on hover |
| `secondary` | `bg-secondary text-secondary-foreground` |
| `ghost` | transparent, accent on hover |
| `link` | primary text, underline on hover |

Sizes: `default` (`h-10 px-4`), `sm` (`h-9 px-3`), `lg` (`h-11 px-8`), `icon` (`h-10 w-10`). All use `rounded-md`, `font-medium`, `focus-visible:ring-2 ring-ring ring-offset-2` and `disabled:opacity-50`. Brand CTAs are regular buttons with gradient classes added in place.

**Badge** (`badge.tsx`): `default`, `secondary`, `destructive`, `outline`; `rounded-full px-2.5 py-0.5 text-xs font-semibold`.

**Toasts:** both Sonner and the shadcn toaster are mounted; Sonner has `closeButton` on, and the shadcn close button is always visible (see AGENTS.md).

### 9.2 Target component specs (DESIGN.md)

- **Primary button:** cosmic gradient, white text, `rounded-xl`, `px-6 py-3`, lift on hover; **secondary:** indigo outline; **ghost:** muted text; **destructive:** meteor rose. Minimum height 44px; 8px icon gap.
- **Cards:** white with `--void-200` border and `rounded-2xl` in light mode; `--void-900` with `--void-700` border in dark mode; 24px padding; lift on hover.
- **Badges:** indigo/teal/amber tinted at 10%, gradient for premium.
- **Inputs:** `rounded-xl`, `px-4 py-3`, indigo focus ring at 30%.
- **Navigation:** sticky glass header at 68px on desktop; bottom navigation (64px) on mobile.

### 9.3 Domain components

| Component | Purpose |
|---|---|
| `rover/RoverDrawer.tsx` | Floating assistant drawer; renders `<rover-card>` blocks of type `credits`, `profile`, `candidatura`, `agency`, `reminder`, `resume`, `task`, `recess`; voice input |
| `kanban/ApplicationCard.tsx`, `KanbanTable.tsx`, `KanbanStats.tsx` | Application board, table view and stats |
| `agency/AgencyCard.tsx`, `AgencyMap.tsx`, `AgencyForm.tsx`, `AddAgencyModal.tsx` | Agency directory, Google Maps view and submission |
| `forms/ResumeAnalysisForm.tsx` | Multi-field questionnaire with PDF dropzone |
| `AnalysisLoading.tsx` | Loading state during AI analysis |
| `simulator/TypewriterText.tsx` | Typewriter effect for interviewer messages |
| `layout/Header.tsx`, `Footer.tsx`, `CookieConsent.tsx`, `BackendWakeup.tsx` | App shell |
| `modals/*` | Reviews, reports, reminders, delete confirmations, agency editing |

### 9.4 Print

`src/index.css` has an `@media print` block that hides the shell and prints only `#resume-print-area` on a single A4 page (210 × 297 mm, 15 mm padding, white background).

## 10. Accessibility

- Radix primitives (via shadcn) provide keyboard navigation, focus management and ARIA roles for dialogs, menus, selects, tabs and tooltips.
- Visible focus rings on buttons and inputs (`focus-visible:ring-2`); some custom controls use `ring-violet-500`.
- `index.html` declares `lang="pt-BR"`; the logo images have `alt="Estagionauta"`.
- `aria-label` is used on a number of icon-only controls; coverage is not complete.
- DESIGN.md targets: WCAG AA contrast (4.5:1), 2px indigo focus ring with 2px offset, 44 × 44px touch targets (shadcn default buttons are 40px and `sm` is 36px), semantic heading hierarchy, keyboard access to every feature, meaningful alt text.

## 11. Voice and tone

- From DESIGN.md: aspirational, trustworthy, youthful but professional, "like a supportive mentor who believes in your potential".
- From AGENTS.md: user-facing text in Portuguese (Brazil), code in English.
- From `docs/task.md`: emojis were removed from titles, buttons and main page copy.
- DESIGN.md do/don't: use the cosmic gradient sparingly (max two gradient instances per screen), let whitespace breathe, keep forms short, make success states rewarding, no pure black, no serif fonts, no colors outside the palette.

## 12. Gap between DESIGN.md and the code

| Area | DESIGN.md | Code today |
|---|---|---|
| Color tokens | Cosmic palette as CSS variables | shadcn slate tokens; brand colors as raw Tailwind classes |
| Primary color | `--cosmic-indigo` | `--primary` is slate-900 (`#0F172A`) |
| Fonts | Space Grotesk / Inter / JetBrains Mono | System sans stack |
| Theme | Dark by default | Forced light; toggle not mounted |
| Radius | `rounded-xl` buttons/inputs, `rounded-2xl` cards | `rounded-md` buttons, `rounded-lg` cards |
| Touch targets | 44px minimum | 36 to 44px depending on button size |
| Motion | Reduced-motion support, Starfield on landing | No reduced-motion rules; Starfield not mounted |
| Mobile nav | Bottom navigation bar | Header with a mobile menu (Sheet) |
| Header | Sticky glass, 68px | Fixed glass, 56px offset (`pt-14`) |

A low-risk path is to declare the DESIGN.md palette as CSS variables in `src/index.css`, point `--primary`, `--ring`, `--destructive` and the radius token at them, and then replace the repeated `from-violet-600 to-indigo-600` classes with a shared gradient utility.

## Related documents

- [DESIGN.md](DESIGN.md): source specification
- [Architecture](architecture.md) · [README](../README.md) · [AGENTS.md](../AGENTS.md)
