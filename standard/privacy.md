# Privacy

## Intent

The Plugin is public, and skills often start from private work. These rules keep private names and contact data out of every tracked file. A local denylist guards the names that must never be written down in the repo, and a committed generic pattern set catches email addresses and internal hostnames in CI. Both are errors in every status, `migrating` included.

## Rules

<!-- generated:rules PRIV -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [PRIV-001](#priv-001) | error | claude-code, portable | No file holds a term from the local denylist `~/.lucid/harness/denylist.txt`. The rule runs only where that file exists, and `harness lint` says when it does not. |
| [PRIV-002](#priv-002) | error | claude-code, portable | No file holds an email address or an internal hostname. Placeholder domains such as `example.com` are allowed. |
<!-- /generated -->

## Rationale

<!-- generated:rationale PRIV -->
### PRIV-001

No file holds a term from the local denylist `~/.lucid/harness/denylist.txt`. The rule runs only where that file exists, and `harness lint` says when it does not.

Skills often start from private work. The denylist names what must never be published, and it is never committed, so the names it guards never appear in the repo. Findings cite the denylist line, not the term (spec section 14).

### PRIV-002

No file holds an email address or an internal hostname. Placeholder domains such as `example.com` are allowed.

A committed, generic pattern set catches private data without a private list, so it runs in CI on every PR, forks included (spec section 14).
<!-- /generated -->

## Examples

<!-- generated:examples PRIV -->
### PRIV-001 examples

- Passes: no denylisted term.
- Passes: no denylist, as in CI.
- Fails: a denylisted term, any case.
- Fails: a denylisted phrase in a skill.

Failing example, `docs/a.md`:

```text
Built for AcmeCorp.
```

### PRIV-002 examples

- Passes: placeholder and no-reply addresses.
- Fails: an email address.
- Fails: an internal hostname.

Failing example, `docs/a.md`:

```text
Ask ada@lovelace.dev.
```
<!-- /generated -->
