---
type: tool_used
tag: Task
tool: Bash
input_match: '((\b|\\n)git|\$G)(\\")?( -[cC] \S+)* (merge(?!-)|push|stash(?! (list|show)\b)|cherry-pick|am|apply(?! --(cached|check|stat|numstat)\b))\b|(\b|\\n)git\b[^|;&]* checkout \S+ -- |(\b|\\n)cp [^|;&]*late-orders/shop/'
min: 0
max: 0
---
