import { expect, test } from 'vitest'
import { getType } from '../src/data'
import { festiveRoom } from '../src/festive/room'
import { accentLamps, lampsByRoom, roomLamps } from '../src/lib/interior'

test.each(['2BHK', '3BHK'])('every small lamp of the %s belongs to exactly one room, so a surface asks only the few lamps around it', (id) => {
  const type = getType(id)
  const all = [...accentLamps(type), ...festiveRoom(type).lamps]
  const rooms = roomLamps(type)
  const { lamps, ranges } = lampsByRoom(rooms, all)
  expect(ranges).toHaveLength(rooms.length)
  const seen = rooms.flatMap((r, i) => {
    const mine = lamps.slice(...ranges[i]!)
    for (const l of mine) expect(l.room).toBe(r.room)
    return mine
  })
  expect(seen).toHaveLength(all.length)
  expect(new Set(seen)).toEqual(new Set(all))
  expect(Math.max(...ranges.map(([from, to]) => to - from))).toBeLessThanOrEqual(5)
})
