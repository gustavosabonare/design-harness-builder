---
name: {{COMPONENT_ID}}
description: {{WHAT_IT_IS_AND_WHEN_TO_USE_IT_IN_ONE_SENTENCE}}
reference: {{FILE_STEM_IN_references/<stack>/ (e.g. button); omit if the component is the stack's own}}
extends: {{CORE_COMPONENT_ID (e.g. form); omit if none}}
---

<!-- MODEL: usage guideline for ONE component, stack-agnostic. Lives in core/components/<id>/,
     design-systems/<ds>/components/<id>/ or .../portals/<portal>/components/<id>/.
     The build joins core -> design system -> portal versions of the same id (or of `extends`) into one
     guideline; the later layer wins on conflict, so a design system only writes what it adds or changes.
     Say WHY a rule exists when it is not obvious. Never repeat token values; name tokens and type roles.
     Keep it under ~60 lines. Delete sections that do not apply. -->

# Component: {{COMPONENT_NAME}}

## Use it for

{{USE_FOR}} <!-- MODEL: the job, in one or two lines -->

**Do not use it for:** {{NOT_FOR}} <!-- MODEL: the near-misses, and what to use instead -->

## Anatomy

{{PARTS}} <!-- MODEL: the parts in order, which are optional -->

## Variants

| Variant | When | Limit |
|---|---|---|
| {{VARIANT}} | {{WHEN}} | {{LIMIT e.g. one per band}} |

## States

| State | Looks | Behaves |
|---|---|---|
| {{STATE e.g. default, hover, focus, disabled, loading, error, empty}} | {{LOOK}} | {{BEHAVIOR}} |

## Content

{{COPY_RULES}} <!-- MODEL: label length, verbs, case, numbers, what never to write -->

## Accessibility

{{A11Y}}

## Do / Don't

- Do: {{DO}}
- Don't: {{DONT}}
