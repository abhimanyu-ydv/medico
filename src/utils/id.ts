/** Collision-resistant, sortable-ish ids that need no native dependency. */

let counter = 0;

export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 0xffff;
  const time = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 0xffffff).toString(36);
  return `${prefix}_${time}${counter.toString(36)}${rand}`;
}

/** Sequential document numbers: INV-000123, PT-000045, RTN-000007. */
export function docNo(prefix: string, counterValue: number, width = 6): string {
  return `${prefix}${String(counterValue).padStart(width, '0')}`;
}
