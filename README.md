# Skills

My collection of reusable agent skills.

## Install

Install into the current project and select individual skills or collections
interactively:

```sh
npx skills@latest add gabimoncha/skills
```

Add `--global` to make the selected skills available across projects:

```sh
npx skills@latest add gabimoncha/skills --global
```

When selecting `optimize-skill` individually, include `council` for the
independent review before adopting a change.

```sh
npx skills@latest add gabimoncha/skills --skill optimize-skill council
```

## Collections

| Collection | Purpose |
| --- | --- |
| [Essentials](skills/essentials) | Cross-project skills recommended for global installation. |
| [Frontend Essentials](skills/frontend-essentials) | Skills for frontend and mobile application work. |

`.claude-plugin/marketplace.json` presents each collection as a separate
installer group.

## Add a skill

1. Create `skills/<collection>/<skill-name>/SKILL.md` with `name` and
   `description` frontmatter and `metadata.internal: true`. The Skills CLI
   hides internal skills from discovery.
2. To test the skill, install it by name:
   `npx skills@latest add gabimoncha/skills --skill <skill-name>`.
3. When the skill is ready, promote it. Remove the `internal` marker and add
   its directory to the matching group in `.claude-plugin/marketplace.json`.

## Develop

`mise.toml` pins Node.js to `26.13.1` for the `.mjs` tools. Run the tests with
Bun:

```sh
bun run test
```

## License

[MITNC-1.0](LICENSE)

Third-party material keeps its own license: see `skills/essentials/show-me/`
(`LICENSE.txt`, `NOTICE.md`) and `skills/essentials/pr/` (`CREDITS.md`,
`licenses/mattpocock-LICENSE`). The Repository Skills in `.agents/skills/`
are copies from `mattpocock/skills` (see `skills-lock.json`) and stay under
its MIT license, in `skills/essentials/pr/licenses/mattpocock-LICENSE`.
