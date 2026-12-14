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

To use the selected skills directly from a clone, run these commands once
from the checkout you want to keep. If dotfiles manages your global skill
folders, apply dotfiles first.

```sh
mise run link --dry-run
mise run link
```

[The selection](scripts/link.mjs) includes internal skills. The task creates
links in `~/.agents/skills` and `~/.claude/skills`. It stops before writing
if a name is taken. Remove conflicting installs with their original installer.
Edits and pulls reach both agents through the links. Start a fresh session to
reload skill descriptions. Rerun the task to add newly selected skills.

To link extra skills in the same run, pass `--include /path/to/skill` once
per directory containing a `SKILL.md`. The task checks all names and
destinations before creating any links.

`mise.toml` pins Node.js to `26.13.1` for the `.mjs` tools. Run the tests with
Bun:

```sh
bun run test
```

## License

[MIT](LICENSE)
