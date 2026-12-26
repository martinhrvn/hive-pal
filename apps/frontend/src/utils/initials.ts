/** Up to two initials for an avatar: "Jane Van Doe" → "JD", "jane@…" → "J". */
export function getInitials(nameOrEmail: string): string {
  const words = nameOrEmail.split('@')[0].trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Array.from keeps characters outside the basic plane in one piece.
  return picked
    .map(word => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase();
}
