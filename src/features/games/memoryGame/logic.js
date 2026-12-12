import { shuffle } from "../common/shuffle";

export function buildDeck(cards, random = Math.random) {
  const deck = cards.flatMap((card, contentIndex) =>
    [0, 1].map((copy) => ({
      deckId: `${card.id}#${copy}`,
      pairId: card.id,
      contentIndex,
      label: card.label,
      imageUrl: card.imageUrl,
    })),
  );
  return shuffle(deck, random);
}

export function createState(cards, random = Math.random) {
  return { deck: buildDeck(cards, random), open: [], found: [], attempts: 0, errors: 0 };
}

export function flip(state, deckId) {
  const card = state.deck.find((c) => c.deckId === deckId);
  if (
    !card ||
    state.open.length >= 2 ||
    state.open.includes(deckId) ||
    state.found.includes(card.pairId)
  ) {
    return state;
  }
  return { ...state, open: [...state.open, deckId] };
}

function openCards(state) {
  return state.open.flatMap((id) => state.deck.filter((c) => c.deckId === id));
}

export function isPendingMatch(state) {
  const [a, b] = openCards(state);
  return state.open.length === 2 && !!a && !!b && a.pairId === b.pairId;
}

/** Closes the move: match found, or both cards go face down again. */
export function resolve(state) {
  if (state.open.length !== 2) {
    return state;
  }
  const [a] = openCards(state);
  if (isPendingMatch(state)) {
    return {
      ...state,
      found: [...state.found, a.pairId],
      open: [],
      attempts: state.attempts + 1,
    };
  }
  return { ...state, open: [], attempts: state.attempts + 1, errors: state.errors + 1 };
}

export function isComplete(state) {
  return state.deck.length > 0 && state.found.length * 2 === state.deck.length;
}

/** Same rule as the mobile app: by deck size (2 per card of content). */
export function columnsFor(deckSize) {
  if (deckSize <= 4) {
    return 2;
  }
  return deckSize <= 6 ? 3 : 4;
}
