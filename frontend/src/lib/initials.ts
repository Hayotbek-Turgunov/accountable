const letter = (text: string) => (Array.from(text)[0] ?? "").toUpperCase();

/**
 * The first letter of the first and last word of the name, in capitals (S39). With no name,
 * the first letter of the email.
 */
export function initials(name: string | null | undefined, email: string): string {
  const words = (name ?? "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return letter(email.trim());
  if (words.length === 1) return letter(words[0]);
  return letter(words[0]) + letter(words[words.length - 1]);
}
