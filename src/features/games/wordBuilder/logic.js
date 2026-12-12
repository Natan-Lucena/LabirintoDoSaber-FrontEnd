import { shuffle } from "../common/shuffle";

const MAX_RESHUFFLES = 5;

/** Letters as code points in NFC: "PÃO" has 3 letters. */
export function toLetters(word) {
  return Array.from(String(word == null ? "" : word).normalize("NFC"));
}

export function buildTiles(content, random = Math.random) {
  const wordLetters = toLetters(content.word);
  const extras = (content.distractors || []).flatMap((item) =>
    toLetters(String(item).toUpperCase()),
  );
  const target = wordLetters.join("");
  const distinct = new Set(wordLetters).size > 1;

  const pool = [...wordLetters, ...extras].map((letter, index) => ({
    id: `tile-${index}`,
    letter,
  }));
  let tiles = shuffle(pool, random);
  for (
    let attempt = 0;
    attempt < MAX_RESHUFFLES &&
    distinct &&
    tiles.map((tile) => tile.letter).join("") === target;
    attempt += 1
  ) {
    tiles = shuffle(pool, random);
  }
  return tiles;
}

export function createState(tiles, slotCount) {
  return {
    tiles,
    slots: Array.from({ length: slotCount }, () => null),
    attempts: 0,
    errors: 0,
  };
}

export function placeTile(state, tileId) {
  const index = state.slots.indexOf(null);
  if (index === -1 || state.slots.includes(tileId)) {
    return state;
  }
  const slots = [...state.slots];
  slots[index] = tileId;
  return { ...state, slots };
}

/** Returns to the pool the tile in slot `slotIndex` and the following ones. */
export function undoFrom(state, slotIndex) {
  if (state.slots[slotIndex] == null) {
    return state;
  }
  const slots = state.slots.map((id, index) => (index >= slotIndex ? null : id));
  return { ...state, slots };
}

export function clearSlots(state) {
  return { ...state, slots: state.slots.map(() => null) };
}

export function letterOf(state, tileId) {
  const tile = state.tiles.find((t) => t.id === tileId);
  return tile ? tile.letter : "";
}

export function formedWord(state) {
  return state.slots.map((id) => letterOf(state, id)).join("");
}

export function isFull(state) {
  return state.slots.every((id) => id !== null);
}

/** Checks the full word and counts the attempt; an incomplete word does not count. */
export function check(state, word) {
  if (!isFull(state)) {
    return { state, correct: false };
  }
  const correct = formedWord(state) === String(word).normalize("NFC");
  return {
    correct,
    state: {
      ...state,
      attempts: state.attempts + 1,
      errors: state.errors + (correct ? 0 : 1),
    },
  };
}
