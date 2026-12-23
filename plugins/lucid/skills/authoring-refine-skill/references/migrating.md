# How an imported skill joins its Skill Domain

`harness import` writes a skill with `status: migrating`. Make it an Internal Skill:

1. Set `user-invocable: false`, and drop `disable-model-invocation`.
2. Write its description per `FM-009`: a what-clause that starts with the name's verb (`NAME-004`), then "Internal to lucid:<door>.", with the first word of its name. Keep the what-clause to the verb and its object, about 20 characters: all skills share the room in the skill listing (`SIZE-005`).
3. Add its row to the routing table of that Front Door, its home, with `lucid:<name>` as the skill to Delegate to, and add `lucid:<name>` to the Front Door's `metadata.requires`.
4. Add at least three trigger cases to the Front Door's `evals/trigger/` that must Delegate to it, and its own `evals/trigger/direct-request/` case, in the form the Front Door's other cases use.
