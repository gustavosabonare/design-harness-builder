---
title: Content and microcopy
description: Headlines, body copy, button labels, scannable text, tone, numbers in text and legal text.
read_when: Writing any visible text: headlines, buttons, labels, empty states, errors, FAQs.
---

# Content and microcopy

- **Front-load:** the first 2-3 words of a headline, link or list item carry the meaning. Users scan the left edge.
- **Headlines say the benefit or the answer**, not the category ("Your money earns every day", not "Returns").
- **Short paragraphs** (2-4 lines), one idea each. Lists for 3+ parallel items. Bold only the phrase someone scanning must not miss.
- **Buttons are verbs + object** in 1-3 words ("Open account", "View statement"). The same action has the same label everywhere.
- **Speak the user's words**, not internal jargon. When a technical term is unavoidable, explain it once, inline or in a tooltip.
- **Be specific:** numbers over adjectives ("Withdraw in 1 business day", not "Fast withdrawal").
- **Tone** comes from PRODUCT.md; this file only sets clarity. Never blame the user in errors; never joke in errors about money or data.
- **Legal and regulatory text** sits next to the claim it qualifies, in readable size, never hidden behind a link when it changes the decision.
- **Real sample content** from PRODUCT.md, sized like real data: long names, large numbers, empty values. Design for the long case.
- **Ellipsis "…"** (one character, not three dots) on menu items that open a follow-up ("Rename…") and on loading text ("Loading…").
- **Inline help first**; tooltips only for short, non-essential explanations.
- **Glued terms** use a non-breaking space ("10 MB", "100 km", "⌘ K"); brand names and codes get `translate="no"`.
- **Headlines avoid widows**: `text-wrap: balance` on headings.
- **Consistent vocabulary:** one term per concept on the whole product (not "account", "wallet" and "profile" for the same thing).
