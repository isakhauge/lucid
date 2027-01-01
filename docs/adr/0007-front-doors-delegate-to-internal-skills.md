# Front Doors Delegate to Internal Skills

Partly superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md): an Internal Skill is a reference file, and no Linter or Eval checks this rule.

Partly superseded by [ADR 0020](0020-a-skill-domain-can-have-several-front-doors.md): a Skill Domain has one main Front Door, and may have extra ones.

Every skill used to be User-invoked: a Front Door named a slash command and stopped, and no skill loaded another. That made users learn every skill name, and it kept Skill Domains from building on each other's work. So users now see only Front Doors, one per Skill Domain. A Front Door can be started by a user and by the agent, and it Delegates each request through the Skill tool to the Internal Skills of its own Skill Domain or to Front Doors of lower Layers ([ADR 0008](0008-domain-layering.md)). It then composes their results. Internal Skills set `user-invocable: false` and never `disable-model-invocation: true`, because that setting blocks the Skill tool and with it Delegation. This replaces the principle "User-invoked by default" from [ADR 0001](0001-source-skills-with-portable-export.md) and the Front Door's routing-only role from [ADR 0002](0002-domain-is-the-export-unit.md). The Skill Domain stays the export unit.

## Considered Options

- **Keep every skill User-invoked**: rejected. Users carry the whole skill list in their heads, and a skill cannot reuse another.
- **Internal content as reference files of the Front Door**: rejected. Internal Skills would lose their own `allowed-tools`, `model` and `context: fork`.

## Consequences

- Isolation is soft. `user-invocable: false` only hides a skill from the slash-command menu, so the agent still sees its description and can load it unasked. The Internal Skill description form ("Internal to lucid:<sd>.") lowers that risk, and an Eval per Internal Skill measures it.
- Every description now sits in the agent's context, so the 4,000-character total cap on descriptions applies to all skills.
- The Glossary terms User-invoked Skill and Model-invoked Skill are retired.
- Every skill changes invocation mode, which is a MAJOR-class change for each one ([ADR 0005](0005-per-skill-semver-without-per-skill-pinning.md)). Below 1.0.0 that bumps MINOR, so each skill goes to 0.2.0 and the plugin goes from 0.4.0 to 0.5.0.
- Positive trigger Evals move from Internal Skills to their Front Door.
