# Step 1: Intake

**Goal:** start the analysis workspace of one brand and decide which pages represent it.
**Who:** script. **Tool:** `node analysis/scripts/new.mjs`. **Output:** `_extraction/intake.json`.

## Do

```bash
node analysis/scripts/new.mjs acme https://www.acme.com/ --pages=https://www.acme.com/products/,https://www.acme.com/contact/ \
  --name="Acme" --portal=institutional --portal-type=institutional --locale=en-US
```

1. Pick **the home plus 1 to 3 inner pages** that show what the home does not: a product or article page, and a page
   with a form. More pages add cost to step 3 only when you capture by hand.
2. Have a code repository of the brand (an application or the design system itself)? Add `--repo=<local folder>`,
   with or without a URL, and do [step 2b](02b-repository.md) too.
3. Use the brand's real name in `--name`: step 2 searches the web and npm with it.
4. Viewports default to 1440 and 390 (desktop and mobile). Add 1024 only if the site changes layout there.
5. Edit `intake.json` to add `dismiss` selectors for cookie banners (e.g. `"text=Accept"`), so they do not count as the
   site's components. The banner is still captured if you leave it; analysis treats it like any other button.
6. If the brand owner filled a brief, put it in `design-systems/<ds>/BRIEF.md` (blueprint:
   `blueprints/design-system/BRIEF.template.md`). Its reference URLs are good pages for the intake.

## Done when

- `intake.json` lists the pages you need, with the right name, portal and locale.

Next: [step 2, discover references](02-discover.md).
