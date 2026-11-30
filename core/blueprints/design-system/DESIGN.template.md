---
name: {{BRAND_NAME}}
description: {{ONE_SENTENCE_ABOUT_THE_IDENTITY}}
status: {{official|approximate}}
# MODEL: tokens (colors, typography, rounded, spacing) are injected here by the
# build script from tokens.json. Do not write values by hand in this frontmatter.
---

<!-- MODEL: Follows the sections of Google's DESIGN.md format (alpha spec).
     Target: ~150 lines max. Describe INTENT and USAGE. Values live in tokens.json;
     refer to tokens by their contract name (e.g. `color.primary`), never by hex. -->

# {{BRAND_NAME}}

## Overview

<!-- MODEL: 3 to 5 sentences. Brand personality, how the page should feel,
     and the one thing that most sets this brand apart from a generic site. -->
{{OVERVIEW}}

**In one line:** {{DIRECTION_SENTENCE}}

## Colors

<!-- MODEL: usage ratio and role of each color. E.g. "80% neutrals, CTA always primary". -->
- **Ratio:** {{COLOR_RATIO}}
- `color.primary`: {{WHEN_TO_USE_PRIMARY}}
- `color.secondary`: {{WHEN_TO_USE_SECONDARY}}
- `color.muted`: {{WHEN_TO_USE_MUTED}}
<!-- OPTIONAL: layer B slots and brand.* colors -->
- {{OTHER_COLORS_AND_USAGE}}

## Typography

- `font.display`: {{DISPLAY_USAGE}} <!-- MODEL: case, weight, when to use -->
- `font.body`: {{BODY_USAGE}}
- Hierarchy: {{HIERARCHY_RULES}} <!-- MODEL: how many levels per screen, what never to combine -->

## Layout

- Grid: {{GRID}}
- Spacing: {{SPACING_RHYTHM}}
- Density: {{DENSITY}} <!-- MODEL: airy, editorial, dense, etc. -->
- Imagery: {{ROLE_OF_IMAGERY}}

## Elevation & Depth

{{ELEVATION}} <!-- MODEL: shadows? borders? background contrast only? -->

## Shapes

- `radius.control`: {{CONTROL_SHAPE}}
- `radius.card`: {{CARD_SHAPE}}
- {{OTHER_SHAPES}}

## Components

<!-- MODEL: only what is specific to the brand. One line per component.
     The "how to implement" lives in the stack skill. -->
| Component | Brand rule |
|---|---|
| Primary button | {{PRIMARY_BUTTON}} |
| Secondary button | {{SECONDARY_BUTTON}} |
| Text field | {{FIELD}} |
| Card | {{CARD}} |
| Navigation | {{NAVIGATION}} |
| {{EXTRA_COMPONENT}} | {{EXTRA_RULE}} |

## Voice

<!-- OPTIONAL: only if the brand has copy rules that affect UI (CTA case, headline length). -->
{{UI_VOICE}}

## Do's and Don'ts

**Do**
- {{DO_1}}
- {{DO_2}}
- {{DO_3}}

**Don't**
- {{DONT_1}}
- {{DONT_2}}
- {{DONT_3}}

## Assets

<!-- MODEL: intent only (when to use each logo variant, what imagery should feel like). The files and sources live in assets.json
     (core/blueprints/design-system/assets.template.json); the build turns them into the `assets` skill. -->
- Logo: {{LOGO}}
- Fonts: {{FONTS}}
- Images: {{IMAGES}}
