// Evolution form model, validation and payload builders (gap-e4 §B1/B2).
// Verbatim port of M:src/features/evolution/register/schema.ts (no zod on the web).
//
// Form values (all strings for inputs):
//   { criteria: CriterionValues[], descriptiveRecord: string, nextSessionSuggestion: string }
//   CriterionValues = { key, goalId?, description, successCriterion?, result, attempts: "", successes: "",
//                       note: "", initialGoalStatus?, goalStatus? }
// `key` is a client-only React key (never sent).

export const CRITERION_RESULTS = ["ACHIEVED", "PARTIAL", "NOT_ACHIEVED", "NOT_OBSERVED"];
export const GOAL_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "ACHIEVED", "DISCONTINUED"];

export const CRITERION_RESULT_LABELS = {
  ACHIEVED: "Atingido",
  PARTIAL: "Parcial",
  NOT_ACHIEVED: "Não atingido",
  NOT_OBSERVED: "Não observado",
};

export const MAX_CRITERIA = 20;
export const MAX_COUNT = 100;
export const MAX_RECORD = 5000;
export const MAX_TEXT = 500;
export const MAX_SUGGESTION = 2000;

export const MESSAGES = {
  descriptionRequired: "Descreva o critério.",
  textTooLong: `Use no máximo ${MAX_TEXT} caracteres.`,
  countInvalid: `Use um número inteiro de 0 a ${MAX_COUNT}.`,
  attemptsRequired: "Informe as tentativas para registrar os acertos.",
  successesOverAttempts: "Os acertos não podem passar das tentativas.",
  tooManyCriteria: `Inclua no máximo ${MAX_CRITERIA} critérios.`,
  recordRequired: "Escreva o registro descritivo.",
  recordTooLong: `Use no máximo ${MAX_RECORD} caracteres.`,
  suggestionTooLong: `Use no máximo ${MAX_SUGGESTION} caracteres.`,
};

let keySeq = 0;
function nextKey() {
  keySeq += 1;
  return `crit-${keySeq}`;
}

/** "" or an integer 0–100 as text; anything else is invalid. */
function isValidCount(value) {
  const v = String(value ?? "").trim();
  return v === "" || (/^\d+$/.test(v) && Number(v) <= MAX_COUNT);
}

export function parseCount(value) {
  const v = String(value ?? "").trim();
  return /^\d+$/.test(v) ? Number(v) : undefined;
}

/** A free criterion added by the professional. */
export function emptyCriterion() {
  return {
    key: nextKey(),
    description: "",
    result: "NOT_OBSERVED",
    attempts: "",
    successes: "",
    note: "",
  };
}

/** Initial values for B1: the suggested criteria of the plan; without a plan, none. */
export function initialEvolutionValues(context) {
  const plan = context && context.plan;
  return {
    criteria: plan
      ? (context.suggestedCriteria || []).map((s) => ({
          key: nextKey(),
          goalId: s.goalId,
          description: s.description,
          ...(s.successCriterion ? { successCriterion: s.successCriterion } : {}),
          result: "NOT_OBSERVED",
          attempts: "",
          successes: "",
          note: "",
          initialGoalStatus: s.goalStatus,
          goalStatus: s.goalStatus,
        }))
      : [],
    descriptiveRecord: "",
    nextSessionSuggestion: "",
  };
}

/**
 * Initial values for B2 edit: what the evolution already has.
 * goalStatuses: { [goalId]: GoalStatus } read from GET /plan/:id (omit when unknown: no goal selects).
 */
export function evolutionToFormValues(evolution, goalStatuses) {
  return {
    criteria: (evolution.criteria || []).map((c) => ({
      key: nextKey(),
      ...(c.goalId ? { goalId: c.goalId } : {}),
      description: c.description || "",
      ...(c.successCriterion ? { successCriterion: c.successCriterion } : {}),
      result: c.result || "NOT_OBSERVED",
      attempts: c.attempts === undefined || c.attempts === null ? "" : String(c.attempts),
      successes: c.successes === undefined || c.successes === null ? "" : String(c.successes),
      note: c.note || "",
      ...(c.goalId && goalStatuses && goalStatuses[c.goalId]
        ? { initialGoalStatus: goalStatuses[c.goalId], goalStatus: goalStatuses[c.goalId] }
        : {}),
    })),
    descriptiveRecord: evolution.descriptiveRecord || "",
    nextSessionSuggestion: evolution.nextSessionSuggestion || "",
  };
}

/** "8 de 10 tentativas" when both counts are valid and successes ≤ attempts; else null. */
export function attemptsLabel(attempts, successes) {
  const total = parseCount(attempts);
  const hits = parseCount(successes);
  if (total === undefined || hits === undefined || hits > total) return null;
  return `${hits} de ${total} ${total === 1 ? "tentativa" : "tentativas"}`;
}

/**
 * Validate the form. Returns { valid, errors } where errors is a flat map:
 *   "criteria"                       -> list-level message (max 20)
 *   "criteria.<index>.description"   -> …
 *   "criteria.<index>.attempts" | ".successes" | ".note"
 *   "descriptiveRecord", "nextSessionSuggestion"
 * Field ids in the DOM should follow the same keys so the first invalid one can be focused.
 */
export function validateEvolution(values) {
  const errors = {};
  const criteria = values.criteria || [];
  if (criteria.length > MAX_CRITERIA) errors.criteria = MESSAGES.tooManyCriteria;

  criteria.forEach((c, i) => {
    const p = `criteria.${i}`;
    const desc = String(c.description || "").trim();
    if (!desc) errors[`${p}.description`] = MESSAGES.descriptionRequired;
    else if (desc.length > MAX_TEXT) errors[`${p}.description`] = MESSAGES.textTooLong;

    if (!isValidCount(c.attempts)) errors[`${p}.attempts`] = MESSAGES.countInvalid;
    if (!isValidCount(c.successes)) {
      errors[`${p}.successes`] = MESSAGES.countInvalid;
    } else {
      const attempts = parseCount(c.attempts);
      const successes = parseCount(c.successes);
      if (successes !== undefined) {
        if (attempts === undefined) {
          if (!errors[`${p}.attempts`]) errors[`${p}.successes`] = MESSAGES.attemptsRequired;
        } else if (successes > attempts) {
          errors[`${p}.successes`] = MESSAGES.successesOverAttempts;
        }
      }
    }
    if (String(c.note || "").length > MAX_TEXT) errors[`${p}.note`] = MESSAGES.textTooLong;
  });

  const record = String(values.descriptiveRecord || "").trim();
  if (!record) errors.descriptiveRecord = MESSAGES.recordRequired;
  else if (record.length > MAX_RECORD) errors.descriptiveRecord = MESSAGES.recordTooLong;

  if (String(values.nextSessionSuggestion || "").trim().length > MAX_SUGGESTION) {
    errors.nextSessionSuggestion = MESSAGES.suggestionTooLong;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** Only the goals whose status changed from what the screen opened with. */
function changedGoalUpdates(criteria) {
  const seen = new Set();
  const out = [];
  criteria.forEach((c) => {
    if (c.goalId && c.goalStatus && c.goalStatus !== c.initialGoalStatus && !seen.has(c.goalId)) {
      seen.add(c.goalId);
      out.push({ goalId: c.goalId, status: c.goalStatus });
    }
  });
  return out;
}

/** EvolutionCriterionInput[]: absent optional keys, never null; trimmed text. */
export function toCriteriaInput(criteria) {
  return criteria.map((c) => {
    const attempts = parseCount(c.attempts);
    const successes = parseCount(c.successes);
    const note = String(c.note || "").trim();
    return {
      ...(c.goalId ? { goalId: c.goalId } : {}),
      description: String(c.description || "").trim(),
      ...(c.successCriterion ? { successCriterion: c.successCriterion } : {}),
      ...(attempts === undefined ? {} : { attempts }),
      ...(successes === undefined ? {} : { successes }),
      result: c.result,
      ...(note ? { note } : {}),
    };
  });
}

/**
 * Body of POST /session-evolution/. Without a plan only the record goes (criteria: []).
 * goalUpdates only for changed goals. Call validateEvolution first.
 */
export function toCreatePayload(sessionId, context, values) {
  const plan = context && context.plan;
  const criteria = plan ? values.criteria || [] : [];
  const goalUpdates = changedGoalUpdates(criteria);
  const suggestion = String(values.nextSessionSuggestion || "").trim();
  return {
    sessionId,
    ...(plan ? { planId: plan.id } : {}),
    criteria: toCriteriaInput(criteria),
    descriptiveRecord: String(values.descriptiveRecord || "").trim(),
    ...(suggestion ? { nextSessionSuggestion: suggestion } : {}),
    ...(goalUpdates.length > 0 ? { goalUpdates } : {}),
  };
}

/**
 * Body of PUT /session-evolution/:id: the COMPLETE criteria list and the record;
 * nextSessionSuggestion only if non-empty OR the evolution had one ("" clears it);
 * goalUpdates only for changed goals.
 */
export function toUpdatePayload(values, hadSuggestion = false) {
  const criteria = values.criteria || [];
  const goalUpdates = changedGoalUpdates(criteria);
  const suggestion = String(values.nextSessionSuggestion || "").trim();
  return {
    criteria: toCriteriaInput(criteria),
    descriptiveRecord: String(values.descriptiveRecord || "").trim(),
    ...(suggestion || hadSuggestion ? { nextSessionSuggestion: suggestion } : {}),
    ...(goalUpdates.length > 0 ? { goalUpdates } : {}),
  };
}

/** Stable JSON of the user-editable parts, to detect unsaved changes. */
export function formSnapshot(values) {
  return JSON.stringify({
    c: (values.criteria || []).map((c) => [
      c.goalId || "",
      c.description,
      c.result,
      c.attempts,
      c.successes,
      c.note,
      c.goalStatus || "",
    ]),
    r: values.descriptiveRecord,
    s: values.nextSessionSuggestion,
  });
}
