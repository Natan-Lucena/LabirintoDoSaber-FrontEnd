import { shuffle } from "../common/shuffle";

const MAX_SHUFFLE_TRIES = 5;

export function createState(pairs, random = Math.random) {
  const ids = pairs.map((p) => p.id);
  const sameOrder = (list) => list.every((id, idx) => id === ids[idx]);
  let swatchIds = shuffle(ids, random);
  for (let i = 1; i < MAX_SHUFFLE_TRIES && ids.length > 1 && sameOrder(swatchIds); i += 1) {
    swatchIds = shuffle(ids, random);
  }
  if (ids.length > 1 && sameOrder(swatchIds)) {
    swatchIds = [...ids.slice(1), ids[0]];
  }
  return { pairs, swatchIds, selectedId: null, matched: [], attempts: 0, errors: 0 };
}

export function selectWord(state, id) {
  if (state.matched.includes(id)) {
    return state;
  }
  return { ...state, selectedId: state.selectedId === id ? null : id };
}

/** outcome: "none" | "correct" | "wrong" */
export function tryPair(state, swatchId) {
  if (state.selectedId === null || state.matched.includes(swatchId)) {
    return { state, outcome: "none" };
  }
  if (state.selectedId === swatchId) {
    return {
      outcome: "correct",
      state: {
        ...state,
        matched: [...state.matched, swatchId],
        selectedId: null,
        attempts: state.attempts + 1,
      },
    };
  }
  return {
    outcome: "wrong",
    state: {
      ...state,
      selectedId: null,
      attempts: state.attempts + 1,
      errors: state.errors + 1,
    },
  };
}

export function isComplete(state) {
  return state.matched.length === state.pairs.length;
}
