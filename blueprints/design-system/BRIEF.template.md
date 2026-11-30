<!-- FILL: from blueprints/design-system/BRIEF.template.md -->
<!-- MODEL: the brand brief, the INPUT of a design system. The brand owner fills it before anything is generated;
     DESIGN.md, tokens.json, assets.json, PRODUCT.md and the skeleton are written FROM it.
     Not copied into the built harness. Sections marked (required) must be filled: the build warns while they still
     hold {{...}} fields. A section left blank on purpose says "none" or "not defined" instead of keeping the field.
     Every blank becomes an assumption in ASSUMPTIONS.md, and assumptions are where harnesses drift from the real brand:
     shape and type are the guesses most often wrong. A reference URL (section 1) removes most of them.
     ISOLATION: the design system is written only from core/, this brief and this brand's own pages. Never read or reuse
     another folder in design-systems/; a gap goes to ASSUMPTIONS.md or back to the brand owner as a question. -->

# Brand brief: {{BRAND_NAME}}

**Filled by:** {{WHO}} on {{DATE}}

## 1. References (required)

| Page | URL or screenshot | What it shows best |
|---|---|---|
| {{e.g. Home}} | {{https://... or file in this folder}} | {{e.g. hero, buttons, footer}} |

- **When this brief and the references disagree, which wins?** {{site | brief}}
- Brand guide or Figma, if any: {{link or "none"}}

<!-- With at least one URL, run the analysis (analysis/README.md) first: it measures sections 2-5 and 8 from the real pages,
     and this brief then adds the rules a page cannot show (usage, ratios, voice). -->

## 2. Colors and their roles (required)

| Color | Hex | Role | Allowed on | Never |
|---|---|---|---|---|
| {{e.g. Brand blue}} | {{#0055FF}} | {{primary button fill / text / background / card / border / link / accent}} | {{e.g. all pages}} | {{e.g. as text on white}} |

- Default page background: {{hex}} · Main text: {{hex}} · Supporting text: {{hex}} · Cards: {{hex}} · Borders: {{hex}}
- Primary button: fill {{hex}}, label {{hex}} · Secondary button: fill {{hex}}, label {{hex}} (or outline)
- Ratio on a typical page: {{e.g. 80% neutrals, 15% dark accent, ≤5% brand blue}}
- Colors limited to one portal or campaign: {{e.g. employer-brand colors only on careers pages, or "none"}}

## 3. Typography by level (required)

- Family: {{name}} · Licensed? {{yes / no}} · Weights available: {{e.g. 100, 300, 400, 700, 900}} · Files: {{in assets/fonts/ | Google Fonts | to be sent}}
- Free fallback the brand accepts, if any: {{family or "none"}}

| Level | Desktop size | Mobile size | Weight | Case | Line height | Example text |
|---|---|---|---|---|---|---|
| Hero title (h1) | {{px}} | {{px}} | {{e.g. 500}} | {{UPPERCASE / Sentence case}} | {{e.g. 1.2}} | {{real headline}} |
| Section title (h2) | {{px}} | {{px}} | {{weight}} | {{case}} | {{lh}} | {{example}} |
| Card title (h3) | {{px}} | {{px}} | {{weight}} | {{case}} | {{lh}} | {{example}} |
| Body | {{px}} | {{px}} | {{weight}} | Sentence case | {{lh}} | |
| Caption / legal | {{px}} | {{px}} | {{weight}} | Sentence case | {{lh}} | |
| Button label | {{px}} | {{px}} | {{weight}} | {{case}} | — | {{e.g. ABOUT US}} |

## 4. Shape (required)

| Element | Corner radius | Height | Border | Shadow |
|---|---|---|---|---|
| Button | {{e.g. 0 (square) / 8px / pill}} | {{e.g. 64px}} | {{none / 1px}} | {{none}} |
| Card | {{radius}} | — | {{border}} | {{shadow}} |
| Text field | {{radius}} | {{height}} | {{border color and width}} | — |
| Image | {{radius}} | — | — | — |

- Content max width: {{e.g. 1280px}} · Side margin: {{e.g. 24px}} · Space between sections: {{e.g. 96px}}

## 5. Key components

One line each; a screenshot is enough. Leave out what the brand does not have.

| Component | Look and rule |
|---|---|
| Primary button | {{e.g. square brand blue, white uppercase label, one per section}} |
| Secondary button | {{e.g. solid dark accent, white label}} |
| Card | {{e.g. #F0F0F0 fill, square, no border, 32px padding}} |
| Text field | {{look}} |
| Tag / badge | {{look or "none"}} |
| {{other}} | {{look}} |

## 6. Imagery

- Hero: {{full-bleed photo / video / split text + image / typography only}}; text on it: {{white on dark scrim / none}}
- Photography style: {{e.g. real employees, natural light, offices}} · Never: {{e.g. stock handshakes, 3D renders}}
- Brand graphics: {{e.g. a shape cut from the logo, outlined giant words; or "none"}}
- Icons: {{library (Lucide, own set in assets/icons/) and style: line/filled, stroke width}}

## 7. Logo and files (required)

| Asset | File | Use |
|---|---|---|
| Logo, default | {{assets/logo.svg or "to be sent"}} | {{on light backgrounds}} |
| Logo, inverse | {{assets/logo-inverse.svg}} | {{on dark backgrounds}} |
| Symbol / favicon | {{assets/mark.svg}} | {{small spaces}} |

- Clear space and minimum size: {{e.g. clear space = height of the "X"; min 24px high}}
- Font files: {{assets/fonts/*.woff2, one per weight, or "Google Fonts"}}

<!-- Files go in design-systems/<ds>/assets/ (never committed) and are declared in assets.json. -->

## 8. Page shell

- Header: {{full bar with links / hamburger at every width / floating}}; background {{hex}}; sticky? {{yes/no}}
- Navigation items (label → link): {{...}}
- Header actions: {{e.g. language switch, "Join us" button}}
- Footer: background {{hex}}; content {{logo, link groups, social icons, legal, address}}
- Social networks: {{list}}, shown as {{icons / text}}

## 9. Tone of voice (required)

| We are | But not |
|---|---|
| {{e.g. disruptive}} | {{e.g. rebellious}} |

| | Good example | Bad example (why) |
|---|---|---|
| Headline | {{...}} | {{...}} |
| Button label | {{...}} | {{...}} |
| Body sentence | {{...}} | {{...}} |

- Language and region: {{e.g. en-US}} · Form of address: {{e.g. "you", informal}} · Banned words: {{...}}

## 10. Portals and audiences

| Portal / product | Audience | Typical page | Main action |
|---|---|---|---|
| {{e.g. corporate site}} | {{investors, press, candidates}} | {{home}} | {{e.g. "About us"}} |

## 11. Constraints

- Legal text and disclaimers: {{when they are required and their exact wording, or "none"}}
- Accessibility target: {{e.g. WCAG 2.2 AA}}
- Confidential or not-to-use: {{e.g. real figures, employee names}}
