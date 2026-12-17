/** The felts a player can choose. The colours match global.css. */
export const FELTS = [
  { id: 'navy', name: 'Navy', color: '#1f2e78' },
  { id: 'green', name: 'Green', color: '#17543d' },
  { id: 'red', name: 'Red', color: '#6e1a26' },
  { id: 'purple', name: 'Purple', color: '#44266a' },
  { id: 'black', name: 'Black', color: '#23262b' },
];

/** Lays the player's felt on the whole page, browser bar included. */
export function applyFelt(felt) {
  const root = document.documentElement;
  if (felt && felt !== 'navy') root.dataset.felt = felt;
  else delete root.dataset.felt;
  const color = (FELTS.find((option) => option.id === felt) ?? FELTS[0]).color;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
