import { shuffle } from "../common/shuffle";
import { clampGameResult } from "../common/gameResult";
import { colorName } from "../common/colorNames";
import * as wb from "../wordBuilder/logic";
import * as cm from "../colorMatch/logic";
import * as mg from "../memoryGame/logic";
import { gameKindOf, validateGameContent, isPrintable, isGameType } from "../helpers";

const seq = (values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("shuffle", () => {
  it("returns a permutation without mutating the input", () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input, seq([0.1, 0.9, 0.5, 0.3]));
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("clampGameResult", () => {
  it("clamps to the contract limits", () => {
    expect(
      clampGameResult({ completed: true, correct: true, attempts: 0, errors: -3, durationMs: -1 }),
    ).toEqual({ completed: true, correct: true, attempts: 1, errors: 0, durationMs: 0 });
    expect(
      clampGameResult({ completed: true, correct: false, attempts: 99, errors: 99, durationMs: 9e9 }),
    ).toEqual({ completed: true, correct: false, attempts: 50, errors: 50, durationMs: 3600000 });
    expect(clampGameResult({ completed: true, correct: true, attempts: NaN, errors: 2.9, durationMs: 10.7 })).toMatchObject({
      attempts: 1,
      errors: 2,
      durationMs: 10,
    });
  });
});

describe("colorName", () => {
  it("finds the nearest palette colour", () => {
    expect(colorName("#2563EB")).toBe("azul");
    expect(colorName("#2060e0")).toBe("azul");
    expect(colorName("#fefefe")).toBe("branco");
    expect(colorName("nope")).toBe("cinza");
  });
});

describe("wordBuilder", () => {
  it("counts letters as NFC code points", () => {
    expect(wb.toLetters("PÃO")).toHaveLength(3);
    expect(wb.toLetters("PÃO")).toEqual(["P", "Ã", "O"]);
  });

  it("builds tiles with distractors and ids, never spelling the word", () => {
    const content = { word: "GATO", distractors: ["x", "Ab"] };
    const tiles = wb.buildTiles(content, seq([0.2, 0.7, 0.4, 0.9, 0.1]));
    expect(tiles).toHaveLength(7);
    expect(tiles.map((t) => t.id).sort()).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => `tile-${i}`).sort());
    expect(tiles.filter((t) => ["X", "A", "B"].includes(t.letter)).length).toBeGreaterThanOrEqual(3);
    const identity = () => 0.999999; // Fisher-Yates keeps order
    const unscrambled = wb.buildTiles({ word: "GATO" }, identity);
    expect(unscrambled.map((t) => t.letter).join("")).toBe("GATO"); // exhausts reshuffles
  });

  const tiles = [
    { id: "tile-0", letter: "O" },
    { id: "tile-1", letter: "S" },
    { id: "tile-2", letter: "A" },
  ];

  it("places tiles in the first empty slot and undoes from a slot", () => {
    let s = wb.createState(tiles, 3);
    s = wb.placeTile(s, "tile-1");
    s = wb.placeTile(s, "tile-2");
    expect(s.slots).toEqual(["tile-1", "tile-2", null]);
    expect(wb.placeTile(s, "tile-1")).toBe(s);
    s = wb.undoFrom(s, 0);
    expect(s.slots).toEqual([null, null, null]);
    expect(wb.undoFrom(s, 1)).toBe(s);
  });

  it("checks the word, counting attempts and errors", () => {
    let s = wb.createState(tiles, 3);
    s = wb.placeTile(wb.placeTile(s, "tile-0"), "tile-1");
    expect(wb.check(s, "OSA").state.attempts).toBe(0); // incomplete does not count
    s = wb.placeTile(s, "tile-2");
    const wrong = wb.check(s, "SOA");
    expect(wrong.correct).toBe(false);
    expect(wrong.state).toMatchObject({ attempts: 1, errors: 1 });
    const cleared = wb.clearSlots(wrong.state);
    expect(cleared.slots.every((x) => x === null)).toBe(true);
    expect(cleared.tiles).toBe(wrong.state.tiles);
    const ok = wb.check(s, "OSA");
    expect(ok.correct).toBe(true);
    expect(ok.state).toMatchObject({ attempts: 1, errors: 0 });
  });

  it("compares accents exactly", () => {
    let s = wb.createState([{ id: "a", letter: "A" }], 1);
    s = wb.placeTile(s, "a");
    expect(wb.check(s, "Ã").correct).toBe(false);
  });
});

describe("colorMatch", () => {
  const pairs = [
    { id: "a", word: "Azul", colorHex: "#2563EB" },
    { id: "b", word: "Verde", colorHex: "#16A34A" },
    { id: "c", word: "Rosa", colorHex: "#EC4899" },
  ];

  it("shuffles swatches to a different order", () => {
    const s = cm.createState(pairs, () => 0.999999);
    expect(s.swatchIds).not.toEqual(["a", "b", "c"]);
    expect([...s.swatchIds].sort()).toEqual(["a", "b", "c"]);
  });

  it("selects, deselects and switches words", () => {
    let s = cm.createState(pairs);
    s = cm.selectWord(s, "a");
    expect(s.selectedId).toBe("a");
    expect(cm.selectWord(s, "b").selectedId).toBe("b");
    expect(cm.selectWord(s, "a").selectedId).toBeNull();
  });

  it("ignores swatches without selection and counts attempts/errors", () => {
    let s = cm.createState(pairs);
    expect(cm.tryPair(s, "a").outcome).toBe("none");
    s = cm.selectWord(s, "a");
    const wrong = cm.tryPair(s, "b");
    expect(wrong.outcome).toBe("wrong");
    expect(wrong.state).toMatchObject({ attempts: 1, errors: 1, selectedId: null });
    const right = cm.tryPair(cm.selectWord(wrong.state, "a"), "a");
    expect(right.outcome).toBe("correct");
    expect(right.state).toMatchObject({ attempts: 2, errors: 1, matched: ["a"] });
    expect(cm.isComplete(right.state)).toBe(false);
  });

  it("completes when all pairs match", () => {
    let s = cm.createState(pairs);
    for (const id of ["a", "b", "c"]) {
      s = cm.tryPair(cm.selectWord(s, id), id).state;
    }
    expect(cm.isComplete(s)).toBe(true);
    expect(s).toMatchObject({ attempts: 3, errors: 0 });
  });
});

describe("memoryGame", () => {
  const cards = [{ id: "g", label: "Gato" }, { id: "c", label: "Cão" }];

  it("builds a deck with each card twice", () => {
    const deck = mg.buildDeck(cards, seq([0.3, 0.6, 0.1]));
    expect(deck).toHaveLength(4);
    expect(deck.map((c) => c.deckId).sort()).toEqual(["c#0", "c#1", "g#0", "g#1"]);
    expect(deck.filter((c) => c.pairId === "g")).toHaveLength(2);
  });

  it("columns follow the deck size", () => {
    expect(mg.columnsFor(4)).toBe(2);
    expect(mg.columnsFor(6)).toBe(3);
    expect(mg.columnsFor(8)).toBe(4);
    expect(mg.columnsFor(16)).toBe(4);
  });

  it("flips at most two cards and ignores repeated flips", () => {
    let s = mg.createState(cards);
    s = mg.flip(s, "g#0");
    expect(mg.flip(s, "g#0")).toBe(s);
    s = mg.flip(s, "c#0");
    expect(mg.flip(s, "g#1")).toBe(s);
    expect(s.open).toHaveLength(2);
  });

  it("counts a mismatch as attempt + error and flips back", () => {
    let s = mg.flip(mg.flip(mg.createState(cards), "g#0"), "c#0");
    expect(mg.isPendingMatch(s)).toBe(false);
    s = mg.resolve(s);
    expect(s).toMatchObject({ open: [], found: [], attempts: 1, errors: 1 });
  });

  it("counts a match as an attempt and completes the game", () => {
    let s = mg.createState(cards);
    s = mg.resolve(mg.flip(mg.flip(s, "g#0"), "g#1"));
    expect(s).toMatchObject({ found: ["g"], attempts: 1, errors: 0 });
    expect(mg.flip(s, "g#0")).toBe(s);
    expect(mg.isComplete(s)).toBe(false);
    s = mg.resolve(mg.flip(mg.flip(s, "c#0"), "c#1"));
    expect(mg.isComplete(s)).toBe(true);
    expect(s).toMatchObject({ attempts: 2, errors: 0 });
  });
});

describe("helpers", () => {
  it("classifies tasks", () => {
    expect(gameKindOf({ type: "multipleChoice", alternatives: [] })).toBe("quiz");
    expect(gameKindOf({ alternatives: [{ id: "1" }] })).toBe("quiz");
    expect(gameKindOf({ type: "wordBuilder" })).toBe("wordBuilder");
    expect(gameKindOf({ type: "printable" })).toBe("printable");
    expect(gameKindOf({ format: "PRINTABLE" })).toBe("printable");
    expect(gameKindOf({ type: "zzz" })).toBe("unknown");
    expect(isGameType("memoryGame")).toBe(true);
    expect(isGameType("quiz")).toBe(false);
    expect(isPrintable({ type: "printable" })).toBe(true);
  });

  it("validates content", () => {
    expect(validateGameContent({ type: "wordBuilder", content: { kind: "wordBuilder", word: "PÃO" } })).toBeNull();
    expect(validateGameContent({ type: "wordBuilder", content: { kind: "wordBuilder", word: "" } })).toBe("incomplete");
    expect(validateGameContent({ type: "wordBuilder" })).toBe("incomplete");
    expect(validateGameContent({ type: "colorMatch", content: { kind: "colorMatch", pairs: [{}] } })).toBe("incomplete");
    expect(validateGameContent({ type: "memoryGame", content: { kind: "colorMatch", cards: [{}, {}] } })).toBe("incomplete");
    expect(validateGameContent({ type: "memoryGame", content: { kind: "memoryGame", cards: [{ id: "a" }, { id: "b" }] } })).toBeNull();
  });
});
