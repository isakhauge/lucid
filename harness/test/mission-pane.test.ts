import { expect, test } from 'bun:test'
import { readMission } from '../../plugins/lucid/hooks/mission'

const main = { name: 'mission.md', text: '---\nstatus: open\nnext: start an expedition\n---\n# Heading goal\n\n## Log\n\n- 2026-12-20: old\n- 2026-12-21: dream ended\n' }
const log = {
  name: 'expedition-x.md',
  text: '---\nstatus: open\nupdated: 2026-12-21\nnext: pick\n---\nGoal: Real goal\n\n## Free heading\nLeg: 1, why?\nEvidence: a, src1\nEvidence: b, src2\nCandidate: q1\nCandidate: q2\nCandidate: q3\nPicked: q1\nRejected: q2, because less\nLeg: 2, q1?\n',
}
const dream = { name: 'dream-x.md', text: '---\nstatus: done\n---\n## What would have to be true\n\n1. Cause is shared. Unchecked.\n2. Counting works. Checked.\n' }

test('nothing without mission.md', () => expect(readMission([log])).toBeUndefined())

test('reads an expedition log by its fixed line starts', () => {
  expect(readMission([main, log])).toEqual({ goal: 'Real goal', leg: '2, q1?', open: ['q3'], evidence: 'b, src2' })
})

test('a Mission from a dream has no leg', () => {
  expect(readMission([main, dream])).toEqual({ goal: 'Heading goal', leg: 'no leg yet, next: start an expedition', open: ['Cause is shared.'], evidence: '2026-12-21: dream ended' })
})
