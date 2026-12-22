export function postTemplate(slug: string): string {
  const title = slug
    .split("-")
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
  return `---
title: "${title}"
description: "One line that says what the reader gets"
tags: []            # up to 4, lowercase letters and digits only
# cover_image: https://...
# canonical_url: https://...
# product: "Name of the thing you shipped"
links: {}
#  site: https://...
#  repo: https://github.com/wkalidev/...
built_with: []
ai_assisted: false
---
Start with the one thing that surprised you. Numbers help.

A second paragraph that says why it matters.

## The first thing I learned

Each "## " section becomes one post in the X thread, so keep the first
sentence of each section short and concrete.

## The second thing I learned

Write it the way you would explain it to a friend.

## Try it

Links go here.
`;
}
