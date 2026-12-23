/** The query part of an address inside a flat, so that a shared link opens furnished or empty as it was seen. */
export function viewSearch(search: string, furnished: boolean): string {
  const params = new URLSearchParams(search)
  if (furnished) params.delete('furnished')
  else params.set('furnished', 'no')
  const text = params.toString()
  // `?no3d` stays as short as it was typed.
  return text ? `?${text.replace(/=(?=&|$)/g, '')}` : ''
}
