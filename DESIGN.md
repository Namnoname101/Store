# Kho DEE V2 — Monolith Swiss Monochrome Design System

## 1. Philosophy & Restraint
- **98% Achromatic Architecture**: Pure Obsidian (`#060606` dark) and Archival Bone Paper (`#F7F6F3` light), separated by razor-sharp `1px` hairline Swiss grid dividers (`#242424` / `#DBD9D3`).
- **Zero Rainbow Noise**: Eliminated competing blue, neon green, hot pink, amber, and orange pill badges across chrome, navigation, sidebar, hero, and cards. Primary storefront CTAs use inverted monochrome (`bg-foreground text-background`).
- **Organic Color Focal Points Only**: Authentic official product logos (`BrandLogo.tsx`) and product media artwork provide the sole natural color contrast against the gallery-grade monochrome canvas.
- **Full-Bleed Flagship Layout**: Desktop opens 100% full-bleed (`--sidebar-offset: 0px`) without trapping visitors in a dashboard sidebar; the full catalog drawer glides in on demand (`Ctrl+B` or `Danh mục`), complemented by a global `⌘K` Command Palette (`CommandPaletteModal.tsx`).

## 2. Typography
- **Display**: `Bricolage Grotesque` (tight negative tracking `-0.045em`, sculptural editorial scale).
- **Body**: `Be Vietnam Pro` (Vietnamese diacritic legibility).
- **Mono / Telemetry / Pricing**: `JetBrains Mono` (`tabular-nums`, hairline indices `01 //`, `02 //`).

## 3. Motion Architecture (`framer-motion` + `<canvas>`)
- **KineticFieldCanvas**: 60fps monochrome optical dot-field reacting smoothly to pointer physics (respects `prefers-reduced-motion`).
- **Scroll-Driven Showcase (`HeroMotionReel`)**: Widescreen 12-column interactive walkthrough with `useScroll`/`useTransform` scale/depth entry, vertical chapter timeline, and live monochrome technical demos.
- **Tactile Micro-Interactions**: Shared-element `layoutId` active indicators, optical cursor spotlight (`SpotlightCard`), and `MotionConfig reducedMotion="user"`.

## 4. Non-Negotiable Safeguards
- **WCAG 2.1 AA**: Contrast ≥ 4.5:1 across all semantic token pairs; `--primary` maintains ≥ 8.4:1 contrast with `#FFFFFF` in both themes; touch targets ≥ 44×44px.
- **Frontier AI Models SSOT**: `src/lib/constants/ai-models.ts` (`Claude 5.5/5.6`, `OpenAI GPT-6 / o3`, `Gemini 4 Argon`).
- **Authentic Official Logos Only**: Zero fabricated brand placeholders (`GEMINI.md`).
