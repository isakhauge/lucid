---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
this test fails, fix it. The test: expect(slug('Hello World')).toBe('hello-world'). The code: function slug(s) { return s.toLowerCase().replace(' ', '_'); }
