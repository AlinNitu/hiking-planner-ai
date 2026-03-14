# Claude Code Custom Skills

This directory contains project-specific Claude Code skills (slash commands).

## How to add a skill

1. Create a Markdown file in this directory, e.g. `my-skill.md`
2. The file name becomes the slash command: `/my-skill`
3. The file content is the prompt that Claude receives when the skill is invoked

## Example skill file (`gen-route.md`)

```markdown
Generate a new FastAPI router in apps/api/app/routers/ with:
- A module named after the first argument
- A Pydantic request/response model stub in apps/api/app/models/
- The router registered in apps/api/app/main.py
- An empty service stub in apps/api/app/services/
```

## Current skills

_(none yet — add .md files here to create project skills)_

## References

- [Claude Code skills documentation](https://docs.anthropic.com/claude-code/skills)
