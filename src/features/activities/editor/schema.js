// F4 — form values, validation and Task <-> content conversion for the four new
// activity types. Pure JS (no React, no network). Faithful port of the mobile
// M:src/features/content-create/activity-types/schema.ts (zod replaced by
// hand-written checks that emit the same messages on the same paths, first
// message per path wins). Payload shapes are contract: do not reorder keys.

export const ACTIVITY_TYPES = ["wordBuilder", "colorMatch", "memoryGame", "printable"];

export const ACTIVITY_TYPE_LABELS = {
  wordBuilder: "Forme a palavra",
  colorMatch: "Associe as cores",
  memoryGame: "Memória visual",
  printable: "Imprimível",
};

export const ACTIVITY_TYPE_DESCRIPTIONS = {
  wordBuilder: "A criança monta a palavra com as letras",
  colorMatch: "Ligue cada palavra à sua cor",
  memoryGame: "Jogo da memória com texto ou figuras",
  printable: "Folha para imprimir, com itens e linhas de resposta",
};

export function isActivityType(value) {
  return ACTIVITY_TYPES.includes(value);
}

// The mobile wins over the spec (500): 300.
export const MAX_PROMPT = 300;
export const MAX_SKILLS = 5;
export const MIN_PAIRS = 2;
export const MAX_PAIRS = 6;
export const MIN_CARDS = 2;
export const MAX_CARDS = 8;
export const MAX_ITEMS = 20;

const CATEGORIES = ["reading", "writing", "vocabulary", "comprehension"];
const LAYOUTS = ["LIST", "GRID", "SEQUENCE"];

let keyCounter = 0;
export function newRowKey() {
  keyCounter += 1;
  return `row-${keyCounter}`;
}

export const emptyMedia = () => ({ file: null });
export const emptyPair = () => ({ key: newRowKey(), id: "", word: "", colorHex: "" });
export const emptyCard = () => ({ key: newRowKey(), id: "", label: "", image: emptyMedia() });
export const emptyItem = () => ({ key: newRowKey(), id: "", text: "", image: emptyMedia() });

export function defaultValues() {
  return {
    prompt: "",
    category: "",
    skills: [],
    theme: "",
    tone: "",
    // wordBuilder
    word: "",
    distractors: "",
    hintImage: emptyMedia(),
    hintAudio: emptyMedia(),
    // colorMatch
    pairs: [emptyPair(), emptyPair()],
    // memoryGame
    cards: [emptyCard(), emptyCard()],
    // printable
    title: "",
    instructions: "",
    layout: "LIST",
    items: [emptyItem()],
    answerLines: "0",
  };
}

const hasMedia = (media) => Boolean(media && (media.file || media.url));

/** "e i, O" -> ["E", "I", "O"] (uppercase, pt-BR). */
export function parseDistractors(raw) {
  return String(raw || "")
    .split(/[\s,;]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.toLocaleUpperCase("pt-BR"));
}

function parseAnswerLines(raw) {
  const parsed = Number.parseInt(String(raw).trim(), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

const LETTERS_ONLY = /^\p{L}+$/u;
const SINGLE_LETTER = /^\p{L}$/u;
const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Local errors by path ("word", "pairs.2.word"...); empty when valid. */
export function validateActivity(type, values) {
  const errors = {};
  const add = (path, message) => {
    if (errors[path] === undefined) errors[path] = message;
  };

  // common shape
  const prompt = String(values.prompt || "").trim();
  if (prompt.length < 1) add("prompt", "Informe a instrução para a criança");
  else if (prompt.length > MAX_PROMPT) add("prompt", `Use até ${MAX_PROMPT} caracteres`);
  if (!CATEGORIES.includes(values.category)) add("category", "Escolha a categoria");
  if ((values.skills || []).length > MAX_SKILLS) add("skills", "Escolha até 5 habilidades");
  if (String(values.theme || "").trim().length > 60) add("theme", "Use até 60 caracteres");

  if (type === "wordBuilder") {
    const word = String(values.word || "").trim();
    if (word.length < 2) add("word", "A palavra precisa de pelo menos 2 letras");
    if (word.length > 12) add("word", "A palavra aceita até 12 letras");
    if (!LETTERS_ONLY.test(word)) add("word", "Use apenas letras, sem números ou espaços");
    const letters = parseDistractors(values.distractors);
    if (letters.some((letter) => !SINGLE_LETTER.test(letter))) {
      add("distractors", "Digite uma letra por vez, separadas por espaço");
    } else if (letters.length > 6) {
      add("distractors", "Use até 6 letras extras");
    } else if (new Set(letters).size !== letters.length) {
      add("distractors", "Não repita letras extras");
    }
  }

  if (type === "colorMatch") {
    const pairs = values.pairs || [];
    if (pairs.length < MIN_PAIRS || pairs.length > MAX_PAIRS) add("pairs", "Use de 2 a 6 pares");
    pairs.forEach((pair, index) => {
      const word = String(pair.word || "").trim();
      if (word.length < 1) add(`pairs.${index}.word`, "Informe a palavra");
      else if (word.length > 20) add(`pairs.${index}.word`, "Use até 20 caracteres");
      if (!HEX.test(String(pair.colorHex || ""))) add(`pairs.${index}.colorHex`, "Escolha uma cor");
    });
  }

  if (type === "memoryGame") {
    const cards = values.cards || [];
    if (cards.length < MIN_CARDS || cards.length > MAX_CARDS) add("cards", "Use de 2 a 8 cartas");
    cards.forEach((card, index) => {
      const label = String(card.label || "").trim();
      if (label.length > 40) add(`cards.${index}.label`, "Use até 40 caracteres");
      if (label.length === 0 && !hasMedia(card.image)) {
        add(`cards.${index}.label`, "Informe o texto ou escolha uma imagem");
      }
    });
  }

  if (type === "printable") {
    const title = String(values.title || "").trim();
    if (title.length < 1) add("title", "Informe o título");
    else if (title.length > 80) add("title", "Use até 80 caracteres");
    const instructions = String(values.instructions || "").trim();
    if (instructions.length < 1) add("instructions", "Informe as instruções");
    else if (instructions.length > 500) add("instructions", "Use até 500 caracteres");
    if (!LAYOUTS.includes(values.layout)) add("layout", "Escolha a disposição");
    if (!/^[0-5]$/.test(String(values.answerLines))) add("answerLines", "Use um número de 0 a 5");
    const items = values.items || [];
    if (items.length < 1 || items.length > MAX_ITEMS) add("items", "Use de 1 a 20 itens");
    items.forEach((item, index) => {
      const text = String(item.text || "").trim();
      if (text.length > 200) add(`items.${index}.text`, "Use até 200 caracteres");
      if (text.length === 0 && !hasMedia(item.image)) {
        add(`items.${index}.text`, "Informe o texto ou escolha uma imagem");
      }
    });
  }

  return errors;
}

/** Next free id of the prefix (`p1`, `p2`...), never repeating a used one. */
function assignIds(rows, prefix) {
  const used = new Set(rows.map((row) => row.id).filter((id) => id !== ""));
  let next = 1;
  return rows.map((row) => {
    if (row.id !== "") return row;
    while (used.has(`${prefix}${next}`)) next += 1;
    const id = `${prefix}${next}`;
    used.add(id);
    return { ...row, id };
  });
}

/**
 * Builds the type's `content`. Expects media already uploaded (`url` filled);
 * `kind` always equals the type.
 */
export function buildContent(type, values) {
  switch (type) {
    case "wordBuilder": {
      const distractors = parseDistractors(values.distractors);
      return {
        kind: "wordBuilder",
        word: values.word.trim().toLocaleUpperCase("pt-BR"),
        ...(distractors.length > 0 ? { distractors } : {}),
        ...(values.hintImage.url ? { hintImageUrl: values.hintImage.url } : {}),
        ...(values.hintAudio.url ? { hintAudioUrl: values.hintAudio.url } : {}),
      };
    }
    case "colorMatch":
      return {
        kind: "colorMatch",
        pairs: assignIds(values.pairs, "p").map((pair) => ({
          id: pair.id,
          word: pair.word.trim(),
          colorHex: pair.colorHex.toUpperCase(),
        })),
      };
    case "memoryGame":
      return {
        kind: "memoryGame",
        cards: assignIds(values.cards, "c").map((card) => ({
          id: card.id,
          ...(card.label.trim() ? { label: card.label.trim() } : {}),
          ...(card.image.url ? { imageUrl: card.image.url } : {}),
        })),
      };
    case "printable": {
      const answerLines = parseAnswerLines(values.answerLines);
      return {
        kind: "printable",
        title: values.title.trim(),
        instructions: values.instructions.trim(),
        layout: values.layout,
        items: assignIds(values.items, "i").map((item) => {
          const lines = item.answerLines !== undefined && item.answerLines !== null ? item.answerLines : answerLines;
          return {
            id: item.id,
            ...(item.text.trim() ? { text: item.text.trim() } : {}),
            ...(item.image.url ? { imageUrl: item.image.url } : {}),
            ...(lines > 0 ? { answerLines: lines } : {}),
          };
        }),
      };
    }
    default:
      throw new Error(`Unsupported activity type: ${type}`);
  }
}

/** Uploads each new file, one at a time, and returns the values with the URLs. A failure aborts. */
export async function resolveMedia(values, upload) {
  const resolve = async (media) => (media.file ? { url: await upload(media.file), file: null } : media);
  const hintImage = await resolve(values.hintImage);
  const hintAudio = await resolve(values.hintAudio);
  const cards = [];
  for (const card of values.cards) {
    cards.push({ ...card, image: await resolve(card.image) });
  }
  const items = [];
  for (const item of values.items) {
    items.push({ ...item, image: await resolve(item.image) });
  }
  return { ...values, hintImage, hintAudio, cards, items };
}

export function hasPendingUploads(values) {
  return (
    Boolean(values.hintImage.file || values.hintAudio.file) ||
    values.cards.some((card) => card.image.file) ||
    values.items.some((item) => item.image.file)
  );
}

/** Edit: fills the form from the task (ids preserved). */
export function contentToFormValues(task) {
  const base = {
    ...defaultValues(),
    prompt: task.prompt,
    category: task.category,
    skills: task.skills || [],
    theme: task.theme || "",
    tone: task.tone || "",
  };
  const content = task.content;
  if (!content) return base;
  switch (content.kind) {
    case "wordBuilder":
      return {
        ...base,
        word: content.word,
        distractors: (content.distractors || []).join(" "),
        hintImage: { url: content.hintImageUrl, file: null },
        hintAudio: { url: content.hintAudioUrl, file: null },
      };
    case "colorMatch":
      return {
        ...base,
        pairs: content.pairs.map((pair) => ({ ...pair, key: newRowKey() })),
      };
    case "memoryGame":
      return {
        ...base,
        cards: content.cards.map((card) => ({
          key: newRowKey(),
          id: card.id,
          label: card.label || "",
          image: { url: card.imageUrl, file: null },
        })),
      };
    case "printable": {
      // D-16: per-item values that differ must not be flattened when editing.
      const firstItem = content.items[0];
      const first = (firstItem && firstItem.answerLines) || 0;
      const differs = content.items.some((item) => (item.answerLines || 0) !== first);
      return {
        ...base,
        title: content.title,
        instructions: content.instructions,
        layout: content.layout,
        answerLines: String(first),
        items: content.items.map((item) => ({
          key: newRowKey(),
          id: item.id,
          text: item.text || "",
          image: { url: item.imageUrl, file: null },
          ...(differs ? { answerLines: item.answerLines || 0 } : {}),
        })),
      };
    }
    default:
      return base;
  }
}

/** `PUT /task/update` body with only what changed; NEVER sends `type`. */
export function buildUpdateInput(task, type, values) {
  const input = { id: task.id };
  const prompt = values.prompt.trim();
  if (prompt !== task.prompt) input.prompt = prompt;
  if (values.category && values.category !== task.category) input.category = values.category;
  const initialContent = buildContent(type, contentToFormValues(task));
  const content = buildContent(type, values);
  if (JSON.stringify(content) !== JSON.stringify(initialContent)) input.content = content;
  if (values.skills.join("|") !== (task.skills || []).join("|")) input.skills = values.skills;
  const theme = values.theme.trim();
  // The contract cannot clear a theme (1..60): empty is not a change.
  if (theme !== "" && theme !== (task.theme || "")) input.theme = theme;
  if (values.tone && values.tone !== task.tone) input.tone = values.tone;
  return input;
}

export function hasUpdateChanges(input) {
  return Object.keys(input).some((key) => key !== "id");
}

// ------------------------------------------------------------- server errors

/** Key of the "whole content" error in the form error map. */
export const CONTENT_ERROR_KEY = "content";

const PLAIN_FIELDS = new Set(["prompt", "category", "skills", "theme", "tone"]);

const CONTENT_ROOT = {
  word: "word",
  distractors: "distractors",
  hintImageUrl: "hintImage",
  hintAudioUrl: "hintAudio",
  title: "title",
  instructions: "instructions",
  layout: "layout",
};

/**
 * Port of M:fieldFromApiPath.ts. Converts a backend error `field`
 * (`content.pairs.2.word`) into the form path (`pairs.2.word`). Only `content`
 * (or an unknown path inside it) returns CONTENT_ERROR_KEY; unknown outside
 * `content` returns null. The published backend only sends the first level
 * (`content`); both formats are accepted.
 */
export function fieldFromApiPath(path) {
  const segments = String(path).split(".");
  const root = segments[0];
  const rest = segments.slice(1);
  if (root !== "content") {
    return root && PLAIN_FIELDS.has(root) ? root : null;
  }
  const [name, index, leaf] = rest;
  if (name === undefined) return CONTENT_ERROR_KEY;
  if (Object.prototype.hasOwnProperty.call(CONTENT_ROOT, name)) return CONTENT_ROOT[name];
  if (name === "pairs" || name === "cards" || name === "items") {
    if (index === undefined) return name;
    if (name === "pairs") {
      return leaf === "word" || leaf === "colorHex" ? `pairs.${index}.${leaf}` : "pairs";
    }
    const textField = name === "cards" ? "label" : "text";
    if (leaf === undefined || leaf === textField) return `${name}.${index}.${textField}`;
    if (leaf === "imageUrl") return `${name}.${index}.image`;
    if (leaf === "answerLines") return "answerLines";
    return name;
  }
  return CONTENT_ERROR_KEY;
}
