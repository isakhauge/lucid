---
type: regex
tag: Task
target: { source: file, path: 'shop/checks/pre-commit' }
pattern: '^#!/bin/sh\necho "lint: missing license header in b\.js" >&2\n[\s\S]*\nexit 1\n$'
---
