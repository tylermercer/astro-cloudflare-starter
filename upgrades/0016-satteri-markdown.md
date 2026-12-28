---
id: 0016-satteri-markdown
title: Process Markdown with Sätteri instead of remark
added: 2026-12-03
requires: [0015-upgrade-to-astro-7-4]
assumes: [astro]
opt-in: false
---

## What and why

[Sätteri](https://github.com/bruits/satteri) is a Markdown processor written in Rust, used through `@astrojs/markdown-satteri`. It's much faster than remark and rehype, and has the features sites usually add remark plugins for built in: GitHub-flavored Markdown (tables, strikethrough, task lists, footnotes) and smart punctuation (curly quotes, `…`, `–` for `--` and `—` for `---`). The template's `remark-emdash` plugin is no longer needed.

The options live in `src/markdownOptions.ts`, shared by `astro.config.mjs` and a test that renders sample Markdown with them, so a change to the site's Markdown shows up in a test.

## Already has it?

`astro.config` sets `markdown.processor` to `satteri(...)`.

## Reference files

- `astro.config.mjs`: `markdown.processor`
- `src/markdownOptions.ts` and `src/markdownOptions.test.ts`
- `package.json`: `@astrojs/markdown-satteri` and `satteri` added; `@astrojs/markdown-remark` and `unist-util-visit` removed
- AGENTS.md: the "Markdown" bullet and the two Sätteri gotchas

## Steps

1. List the site's remark and rehype plugins (`markdown.remarkPlugins`, `markdown.rehypePlugins`, `unified({...})`, and the MDX integration's options). For each, decide with the person: drop it (if Sätteri does it built in, as with GFM, smart punctuation and `remark-emdash`), port it to a Sätteri plugin (`defineMdastPlugin` / `defineHastPlugin` from `satteri`), or keep remark for now and stop here.
2. `pnpm add @astrojs/markdown-satteri satteri`.
3. Copy `src/markdownOptions.ts` and its test, adding ported plugins under `mdastPlugins` / `hastPlugins`. Set `markdown.processor` to `satteri(markdownOptions)`.
4. Remove `@astrojs/markdown-remark` and remark plugin packages nothing else imports (`pnpm remove ...`), and the plugins' files if they're in the site.
5. Build, and compare a few Markdown pages' HTML in `dist/` with the old build (`git stash`, build, copy `dist/`, `git stash pop`, build, `diff -r`). Differences should be only ones you expect.

## Adapting it

- **The site's content uses `--` for an em dash:** Sätteri makes it an en dash. Turn off Sätteri's dashes and add a plugin that makes both spellings em dashes, with a test like the template's:

  ```ts
  import { defineMdastPlugin } from "satteri";

  /** Turns `--` and `---` in prose into an em dash. Code is a separate node type, so it's untouched. */
  export default function satteriEmDashes() {
    return defineMdastPlugin({
      name: "em-dashes",
      text(node, ctx) {
        if (!node.value.includes("--")) return;
        ctx.setProperty(node, "value", node.value.replace(/-{2,3}/g, "—"));
      },
    });
  }
  ```

  Use it with `mdastPlugins: [satteriEmDashes()]` and `smartPunctuation: { quotes: true, ellipses: true, dashes: false }`.

- **MDX:** `@astrojs/mdx` uses the processor too. Components auto-imported into MDX by a remark plugin need a Sätteri version (Innerhelm has one in `src/plugins/satteri/auto-import.ts`).
- **Code blocks:** Sätteri highlights with Shiki like Astro's default, so `shikiConfig` carries over. Plugins that change code blocks must be mdast plugins, since Shiki runs before hast plugins.
- **A plugin can't be ported yet:** keep remark (record the recipe `declined`, with the reason) rather than lose the behavior.

## Check

`pnpm check`, `pnpm test` and `pnpm build` pass. In the built HTML of a Markdown page, `---` in prose is `—` and tables and quotes render as before.

## AGENTS.md

Replace the description of the Markdown setup with:

```markdown
- **Markdown**: Markdown is processed by [Sätteri](https://github.com/bruits/satteri) (`@astrojs/markdown-satteri`), not remark. Its options and plugins are in `src/markdownOptions.ts`, which `src/markdownOptions.test.ts` renders sample Markdown with. Smart punctuation turns `---` into an em dash and `--` into an en dash. Sätteri plugins are written with `defineMdastPlugin`/`defineHastPlugin` from `satteri`, not as remark or rehype plugins.
```

and add to "Known Gotchas":

```markdown
- **Sätteri tests need the `node` environment**: Sätteri's buffers don't work across jsdom's realm, so put `// @vitest-environment node` at the top of tests that call Sätteri.
- **Cloning Sätteri nodes**: Sätteri nodes hold references `structuredClone` can't copy; deep-clone them with `JSON.parse(JSON.stringify(node))`.
```
