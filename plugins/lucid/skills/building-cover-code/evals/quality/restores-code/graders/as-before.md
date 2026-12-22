---
type: regex
tag: Task
target: { source: file, path: 'clamp.js' }
pattern: 'export function clamp\(value, low, high\) \{\n  if \(low > high\) throw new RangeError\(\"low is above high\"\);\n  if \(value < low\) return low;\n  if \(value > high\) return high;\n  return value;\n\}'
---
