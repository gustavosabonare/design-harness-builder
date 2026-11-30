# Craft: anti-AI-slop

<!-- MODEL: FINAL, universal content. Applies to every brand and stack.
     If a brand needs to break a rule, its own DESIGN.md says so, not this file. -->

Rules so the page does not look "AI-generated". When the brand's DESIGN.md says otherwise, **the brand wins**.

## Color

- Use tokens only. No hex, rgb or Tailwind palette colors (`bg-blue-500`, `text-gray-600`) in page code.
- No decorative gradients (purple→blue, mesh, "aurora") unless the brand asks for them.
- No dark background with neon glow by default. Dark mode only if the product asks for it.
- One accent color per screen. If everything calls for attention, nothing does.

## Typography

- Use the `type.*` scale. No `text-[37px]`.
- At most 3 visible text sizes in the same fold.
- Headlines never get gradients, shadows or outlines.
- No emoji in headlines, buttons or menu items.

## Layout

- Do not start every page with a centered hero + 3 feature cards with icons. Pick the structure from the template and the content.
- Left-aligned by default; center only short, intentional blocks.
- Spacing from the `space.unit` scale. Different sections get different breathing room, not `py-24` everywhere.
- No cards inside cards inside cards.
- Grid column counts that fit the content, not always 3.

## Components

- Import from the design system/stack. **Never recreate** a component that already exists (Button, Input, Card, Sheet…).
- No `rounded-2xl shadow-xl` on everything. Radius and shadow come from the `radius.*` and `shadow.*` tokens.
- Icons from a single library, same stroke and size.
- No "New!", "🔥", "Beta" badges the content did not ask for.

## Content

- No "Lorem ipsum", "Product 1", "John Doe", "Acme". Use the samples from PRODUCT.md.
- No generic marketing copy ("Elevate your experience", "Unlock your potential", "All-in-one solution").
- Numbers, prices and dates in the product's locale format.
- Images: use the placeholder defined by the brand. Do not invent image URLs or use random stock image services.

## Motion

- Transitions only with `motion.*`. No entrance animation on everything as you scroll.
- Respect `prefers-reduced-motion`.
