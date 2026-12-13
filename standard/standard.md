# The Standard itself

## Intent

The Standard documents the rule registry and never contradicts it. These rules fail the build when a generated block drifts from the registry, and when the Standard copies a definition that belongs to the Glossary.

## Rules

<!-- generated:rules STD -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [STD-001](#std-001) | error | claude-code | Every generated block in `standard/` matches the rule registry, every rule area has its file with its `rules`, `rationale` and `examples` blocks, and `standard/README.md` holds the index and the Standard's version. |
| [STD-002](#std-002) | error | claude-code | No file in `standard/` repeats a Glossary definition; it links to the term instead. |
<!-- /generated -->

## Rationale

<!-- generated:rationale STD -->
### STD-001

Every generated block in `standard/` matches the rule registry, every rule area has its file with its `rules`, `rationale` and `examples` blocks, and `standard/README.md` holds the index and the Standard's version.

The registry is the single source of every rule; a hand edit inside a generated block would make the Standard disagree with the Linter. Edit the registry, then run `harness standard build` (spec section 7).

### STD-002

No file in `standard/` repeats a Glossary definition; it links to the term instead.

The Glossary is the single source of meaning; a copied definition drifts when the Glossary changes (spec section 7).
<!-- /generated -->

## Examples

<!-- generated:examples STD -->
### STD-001 examples

- Passes: a block in step with the registry.
- Fails: a hand edit inside a block.
- Fails: a block for an unknown area.
- Fails: README without its area files.

Failing example, `standard/standard.md`:

```text
 <!-- generated:rules STD -->
| edited by hand |
 <!-- /generated -->
```

### STD-002 examples

- Passes: links to the term.
- Fails: copies the definition.

Failing example, `standard/x.md`:

```text
A **Widget** is a part that does exactly one job in the Collection.
```
<!-- /generated -->
```

### STD-002 examples

- Passes: links to the term.
- Fails: copies the definition.

Failing example, `standard/x.md`:

```text
A **Widget** is a part that does exactly one job in the Collection.
```
<!-- /generated -->
```

### STD-002 examples

- Passes: links to the term.
- Fails: copies the definition.

Failing example, `standard/x.md`:

```text
A **Widget** is a part that does exactly one job in the Collection.
```
<!-- /generated -->
