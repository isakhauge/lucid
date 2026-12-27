// The search of the graph page: which skills, scripts and MCP servers fit the words a user types. client.ts imports it
// in the browser, and the tests import it on their own.
import type { Domain, Node } from './suite.ts'

/** Words that say nothing about what is looked for. */
const FILLER = new Set('a an and are can do for from how i in is it me my of on or some something the this to want what which with'.split(' '))
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
/** A word without its ending, so that "write" finds "writing" and "reviews" finds "review". */
const stem = (word: string) => word.length > 4 ? word.replace(/(?:ing|ed|es|s|e)$/, '') : word

/** The nodes that hold every word of the query, in their name with its prefix or in what they say of themselves. The
 *  one whose name is typed in full comes first, then the Front Doors, since those are what a user can start. */
export function search(nodes: Node[], domains: Domain[], query: string): Node[] {
  const typed = query.trim().toLowerCase().replace(/^\//, ''), all = wordsOf(typed)
  const kept = all.filter(word => !FILLER.has(word)), words = (kept.length ? kept : all).map(stem)
  if (!words.length) return []
  const found = nodes.flatMap(node => {
    const name = wordsOf(node.full ?? node.label)
    const concern = node.kind === 'door' ? node.concern ?? domains.find(domain => domain.id === node.domain)?.concern : ''
    const about = wordsOf(`${node.about ?? ''} ${node.hint}`), rest = wordsOf([node.card, concern, ...node.asks ?? []].join(' '))
    let score = 0
    for (const word of words) {
      if (name.some(one => one.startsWith(word))) score += 1
      else if (node.label.toLowerCase().includes(word)) score += 2
      else if (about.some(one => one.startsWith(word))) score += 3
      else if (rest.some(one => one.startsWith(word))) score += 4
      else return []
    }
    const exact = typed === node.label.toLowerCase() || typed === node.full?.toLowerCase()
    return [{ node, rank: exact ? 0 : node.kind === 'door' ? 1 : 2, score }]
  })
  return found.sort((a, b) => a.rank - b.rank || a.score - b.score || a.node.label.localeCompare(b.node.label)).map(one => one.node)
}
