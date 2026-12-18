# Skill Domains are ranked by Layer, and dependencies point downward

When skills Delegate to and Reference each other ([ADR 0007](0007-front-doors-delegate-to-internal-skills.md)), a change in one can silently break another. Before this, redirects already ran both ways between `inquiry` and `thinking`. Every Skill Domain now has an integer Layer in the Layer Registry, `layers.yaml`. The registry owns each Skill Domain's id, layer, concern, status and export flag, and `taxonomy.yaml` keeps only capabilities and verbs. A skill may Delegate to or Reference only its own Skill Domain and the Front Doors of lower Layers, always by Qualified Name. Layer 0 is the foundation and the highest number is the apex, so a new orchestrating Skill Domain takes the next integer and nothing else is renumbered. Layers need not be contiguous. The starting order is: 6 `ask`, 5 `inventory`, 4 `authoring`, 3 `planning`, 2 `thinking`, 1 `inquiry`, 0 `language`.

## Considered Options

- **Same-Layer Delegation with a cycle check**: rejected. It needs a whole-graph check, while forbidding it lets the Linter compare two numbers and makes cycles impossible.
- **Layer as a field in `taxonomy.yaml`**: rejected in favour of a dedicated registry that holds everything about a Skill Domain. Neither file repeats a field of the other.
- **Layer 0 as the apex**: rejected. New Skill Domains mostly arrive on top, and each would renumber every other Layer.

## Consequences

- Redirects that pointed upward or sideways (`inquiry-grill-plan` to `thinking`, `language-simplify-prose` to `thinking`, `thinking` to `planning`) are stripped. A Front Door declines a request that its Skill Domain does not cover, and the agent picks another Front Door from its description.
- When one Skill Domain needs another on the same Layer, one of them moves to a different Layer.
- `ask` sits at the top so that it can suggest every Front Door. Nothing can Delegate to it.
