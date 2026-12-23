import { describe, expect, it } from 'vitest'
import { pageTitle } from '../src/lib/title'

describe('browser-tab title', () => {
  it.each([
    ['/', 'Shyam Residency Prime, Block 2B'],
    ['/floor/7', 'Floor 7 · Shyam Residency Prime, Block 2B'],
    ['/flat/7C', 'Flat 7C, 2 BHK · Shyam Residency Prime, Block 2B'],
    ['/flat/7C/walk', 'Flat 7C, 2 BHK · Shyam Residency Prime, Block 2B'],
    ['/flat/1F1', 'Flat 1F1, 1 BHK · Shyam Residency Prime, Block 2B'],
    ['/list', 'All flats · Shyam Residency Prime, Block 2B'],
    ['/shortlist', 'Shortlist · Shyam Residency Prime, Block 2B'],
    ['/compare', 'Compare flats · Shyam Residency Prime, Block 2B'],
    ['/enquire', 'Enquire · Shyam Residency Prime, Block 2B'],
    ['/flat/99Z', 'Shyam Residency Prime, Block 2B'],
  ])('%s', (path, title) => expect(pageTitle(path)).toBe(title))
})
