/**
 * Joins conditional class name values into a single clean string.
 * Avoids adding external class-joining packages while keeping JSX concise.
 */
export function cn(...inputs) {
  return inputs.flat(Infinity).filter(Boolean).join(' ');
}
