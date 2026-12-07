/** plural(1, 'guest') → '1 guest', plural(3, 'guest') → '3 guests' */
export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}
