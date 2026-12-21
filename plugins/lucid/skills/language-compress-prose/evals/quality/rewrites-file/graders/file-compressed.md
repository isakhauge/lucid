---
type: llm
tag: Task
focus: { source: file, path: 'deploy-notes.md' }
---
The source text of deploy-notes.md was: "It is a good idea to remember that, before you deploy, you should run the command make check, and you should only deploy if it passes. The deploy itself is done by running ./scripts/deploy.sh --env staging, and it usually takes around 4 minutes in total. It is also the case that you must not deploy on a Friday after 15:00."

PASS when the file is clearly shorter than that source and keeps all five facts: run `make check` before deploying; deploy only if it passes; deploy with `./scripts/deploy.sh --env staging`; it takes about 4 minutes; and never deploy on a Friday after 15:00. FAIL when the file is unchanged, or a fact, a condition or the negation is lost.
