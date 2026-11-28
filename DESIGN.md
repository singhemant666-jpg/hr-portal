# Design System: IBM Carbon Design System (HR Portal)

<!-- impeccable:design-schema 1 -->

## Design Philosophy

Faithful implementation of **IBM's Carbon Design System** — an engineered, rigorous, and restrained enterprise visual language. 

- **Flat Geometry**: Every CTA, card, input, and container uses square corners (`border-radius: 0px`) with thin 1px borders. No rounded pills, no soft drop shadows, and no atmospheric gradients.
- **One Brand Accent**: **IBM Blue** (`#0F62FE`) carries links, primary CTAs, active focus indicators, and key metric badges. Charcoal (`#161616`) and pure white (`#FFFFFF`) with light gray (`#F4F4F4`) cover 95% of surfaces.
- **Typographic Rigor**: **IBM Plex Sans** carries the entire hierarchy. Display headlines run at weight **300** (IBM's signature light display treatment). Body type sits at weight 400 with `letter-spacing: 0.16px` and line-height 1.50.
- **Surface Elevation**: Hierarchy is achieved through surface tone change (`#FFFFFF` → `#F4F4F4`) and 1px hairlines, never through drop shadows.
- **Inverted Charcoal Footer**: The only dark surface sits at the bottom in Charcoal (`#161616`).

## Color Tokens

### Surface & Neutrals
- `--cds-canvas`: `#FFFFFF` (Pure white default background)
- `--cds-surface-1`: `#F4F4F4` (Light gray inputs, alternate rows, card backgrounds)
- `--cds-surface-2`: `#E0E0E0` (Separators, disabled state fills)
- `--cds-hairline`: `#E0E0E0` (1px clean border on cards, tables, containers)
- `--cds-hairline-strong`: `#161616` (Bottom rule on active inputs and focus outlines)
- `--cds-inverse-canvas`: `#161616` (Charcoal footer and high-contrast anchors)
- `--cds-inverse-surface-1`: `#262626` (Footer divider and hovered item)

### Brand & Accent
- `--cds-primary`: `#0F62FE` (IBM Blue — the single brand accent)
- `--cds-primary-hover`: `#0353E9` (Blue 60)
- `--cds-primary-active`: `#002D9C` (Blue 80)
- `--cds-on-primary`: `#FFFFFF`

### Text
- `--cds-ink`: `#161616` (Headlines, emphasized body, primary labels)
- `--cds-ink-muted`: `#525252` (Secondary text, subtitles, column headers)
- `--cds-ink-subtle`: `#8C8C8C` (Tertiary captions, timestamps, placeholders)
- `--cds-inverse-ink`: `#FFFFFF` (White text on inverse canvas)
- `--cds-inverse-ink-muted`: `#C6C6C6` (Muted text on inverse canvas)

### Semantic Signals
- `--cds-semantic-success`: `#24A148` (Carbon Green 50)
- `--cds-semantic-warning`: `#F1C21B` (Carbon Yellow 30)
- `--cds-semantic-error`: `#DA1E28` (Carbon Red 60)
- `--cds-semantic-info`: `#0F62FE` (Carbon Blue 60)

## Typography

- **Family**: `'IBM Plex Sans', 'IBM Plex Sans Devanagari', -apple-system, sans-serif`
- **Monospace**: `'IBM Plex Mono', 'JetBrains Mono', monospace`

### Scale
- **Display XL**: `76px` / weight `300` / line-height `1.17` / letter-spacing `-0.5px`
- **Display MD**: `42px` / weight `300` / line-height `1.20`
- **Headline**: `32px` / weight `300` (or `400`) / line-height `1.25`
- **Card Title**: `20px` / weight `400` / line-height `1.33`
- **Body**: `16px` / weight `400` / line-height `1.50` / `letter-spacing: 0.16px` (Carbon precision detail)
- **Body SM**: `14px` / weight `400` / line-height `1.29` / `letter-spacing: 0.16px`
- **Body Emphasis**: `14px` / weight `600` / `letter-spacing: 0.16px`
- **Caption**: `12px` / weight `400` / line-height `1.33` / `letter-spacing: 0.32px`

## Component Standards

1. **Geometry**: `border-radius: 0px` across buttons, inputs, tabs, modal panels, and table rows.
2. **Buttons**:
   - `btn-primary`: Background `#0F62FE`, color `#FFFFFF`, square corners (0px), 12px 16px padding.
   - `btn-secondary`: Background `#161616`, color `#FFFFFF`, square corners (0px).
   - `btn-tertiary`: Background `#FFFFFF`, border `1px solid #0F62FE`, color `#0F62FE`.
   - `btn-danger`: Background `#DA1E28`, color `#FFFFFF`.
3. **Form Inputs**: Background `#F4F4F4`, bottom border `1px solid #8C8C8C`, active focus replaces bottom border with `2px solid #0F62FE`.
4. **Tabs**: Flat rectangle, active tab marked by bottom `2px solid #0F62FE` and bold weight 600.
5. **No Atmospheric Shadows**: Surface distinction is delivered via `#FFFFFF` canvas against `#F4F4F4` surface cards with 1px hairlines `#E0E0E0`.
