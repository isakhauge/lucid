# Code smells

Signs that a change may be hard to live with. The names come from Martin Fowler's book "Refactoring". Each one is a judgment call, never a broken rule, and a documented rule of the project wins over it.

| Smell | What you see in the diff | What often helps |
|---|---|---|
| Mysterious Name | a name that does not say what the thing does or holds | a better name; if none comes, the design is unclear |
| Duplicated Code | the same logic in two places | one shared function |
| Feature Envy | a function that works mostly on another object's data | move it to that data |
| Data Clumps | the same few values that always travel together | one type that holds them |
| Primitive Obsession | a plain string or number that stands for a domain concept | a small type with the concept's name |
| Repeated Switches | the same choice on the same type in several places | one place that makes the choice |
| Shotgun Surgery | one logical change spread over many files | bring together what changes together |
| Divergent Change | one file edited for unrelated reasons | one file for each reason |
| Speculative Generality | options or layers that nothing uses yet | delete them until something needs them |
| Message Chains | a long walk through objects to reach a value | one method on the first object |
| Middle Man | a function or class that only passes calls on | call the target directly |
| Refused Bequest | a subclass that ignores most of what it inherits | hold the object instead of inheriting from it |
