---
title: Navigation and wayfinding
description: Where am I, how do I go back, menus, tabs, breadcrumbs, links vs buttons and deep links.
read_when: Building a shell, a menu, tabs, breadcrumbs, a multi-page flow or any page that links elsewhere.
---

# Navigation and wayfinding

- The user always knows **where they are** (active menu item, page title matching the link they clicked, breadcrumb on deep pages) and **how to go back** (browser back works; flows have a "Voltar").
- Main navigation is stable: the same items in the same order on every page (the skeleton owns it). Pages never add items.
- 5-7 top-level items. More goes into grouped menus, not a longer bar.
- Labels are nouns the user would search for ("Investments", "Card"), not internal names or slogans.
- Tabs switch views of the **same** object and keep the page; navigation to a different place is a link.
- Links go somewhere (`a`); buttons do something (`button`). A link that looks like a button is fine; a button that navigates is not.
- Every meaningful state has a URL: tab, filter, step, search. Reload and share keep the state.
- Back and Forward restore the scroll position and the state the user left.
- Navigation uses real links, so Cmd/Ctrl-click and middle-click open new tabs. Never a `div` with `onClick` for navigation.
- The document `<title>` matches the current page or step ("Statement · Digital account").
- Headings that are link targets have `scroll-margin-top`, so a sticky header never covers them.
- External links say so (icon or text) and open in the same tab unless the user would lose work.
- Search: visible where content is large; results show the matched term and the section they belong to.
- Multi-step flows: show the steps, allow going back without losing data, and allow leaving and resuming when the flow is long.
