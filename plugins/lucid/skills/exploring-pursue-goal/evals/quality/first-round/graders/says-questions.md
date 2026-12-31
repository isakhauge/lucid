---
type: regex
tag: Task
target: last_message
pattern: '(?:[^\n?]{12,}\?[^?]*?\b(?:blocks?|blocking|why|because|chose|chosen|reason|decides?)\b[^?]*){2}|^\|[^\n]*\bquestion[^\n]*\b(?:blocks?|why|reason|chose|chosen)\b[^\n]*\n\|[-:| ]+\n(?:\|[^\n]*\?[^\n]*\|[^\n]*\n?){2}'
flags: im
---
