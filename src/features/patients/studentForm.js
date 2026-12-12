// Patient form helpers shared by CreateStudentModal and EditStudent (pure, no React).
// Contract: gap-e1-3 §2.2, gap-e5 §9. Mobile reference: PatientFormScreen.tsx.
import { onlyDigits } from "../../api/students";

export const TOPIC_SUGGESTIONS = [
  "Linguagem",
  "Consciência fonológica",
  "Leitura e escrita",
  "Atenção",
  "Comportamento adaptativo",
];

export const GENDER_OPTIONS = [
  { value: "male", label: "Masculino" },
  { value: "female", label: "Feminino" },
];

export const EMPTY_VALUES = {
  name: "",
  age: "",
  gender: "",
  zipcode: "",
  road: "",
  housenumber: "",
  phonenumber: "",
  topics: [],
  guardianName: "",
  guardianPhone: "",
  guardianRelationship: "",
};

export { onlyDigits };

/** (DD) DDDDD-DDDD while typing (mobile maskPhone). */
export function maskPhone(value) {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const GUARDIAN_KEYS = ["guardianName", "guardianPhone", "guardianRelationship"];

function trimmed(v) {
  return String(v == null ? "" : v).trim();
}

/** Form values from a saved Student (strings, masked phones). */
export function valuesFromStudent(student) {
  const s = student || {};
  return {
    name: s.name || "",
    age: s.age != null && s.age !== "" ? String(s.age) : "",
    gender: s.gender || "",
    zipcode: s.zipcode || "",
    road: s.road || "",
    housenumber: s.housenumber || "",
    phonenumber: maskPhone(s.phonenumber),
    topics: Array.isArray(s.learningTopics) ? s.learningTopics.filter(Boolean) : [],
    guardianName: s.guardianName || "",
    guardianPhone: maskPhone(s.guardianPhone),
    guardianRelationship: s.guardianRelationship || "",
  };
}

export function hasGuardian(source) {
  if (!source) return false;
  return GUARDIAN_KEYS.some((k) => trimmed(source[k]) !== "");
}

export function normalizeTopic(t) {
  return trimmed(t).replace(/\s+/g, " ");
}

export function sameTopics(a, b) {
  const x = (a || []).map((t) => normalizeTopic(t).toLowerCase()).sort();
  const y = (b || []).map((t) => normalizeTopic(t).toLowerCase()).sort();
  return x.length === y.length && x.every((t, i) => t === y[i]);
}

/**
 * Validate the form. Returns { [field]: message } keyed by API field name
 * (name, age, gender, zipcode, road, housenumber, phonenumber, learningTopics,
 * guardianName, guardianPhone, guardianRelationship).
 * `original` (edit mode): a field that is invalid but untouched is not reported, because it is
 * never sent (the backend would not complain either).
 */
export function validateStudentForm(values, original) {
  const errors = {};
  const orig = original ? valuesFromStudent(original) : null;
  const untouched = (key) =>
    orig && trimmed(values[key]) === trimmed(orig[key]);

  const name = trimmed(values.name);
  if (!untouched("name")) {
    if (!name) errors.name = "Informe o nome";
    else if (name.length > 100) errors.name = "O nome deve ter até 100 caracteres";
  }

  if (!untouched("age")) {
    const raw = trimmed(values.age);
    const n = Number(raw);
    if (!raw) errors.age = "Informe a idade";
    else if (!Number.isInteger(n)) errors.age = "Informe uma idade válida";
    else if (n < 1 || n > 50) errors.age = "A idade deve ser entre 1 e 50";
  }

  if (!(orig && values.gender === orig.gender)) {
    if (values.gender !== "male" && values.gender !== "female") {
      errors.gender = "Selecione o gênero";
    }
  }

  if (!untouched("zipcode")) {
    const z = trimmed(values.zipcode);
    if (z.length < 5 || z.length > 10) errors.zipcode = "O CEP deve ter entre 5 e 10 caracteres";
  }
  if (!untouched("road")) {
    const r = trimmed(values.road);
    if (!r || r.length > 100) errors.road = "Informe a rua";
  }
  if (!untouched("housenumber")) {
    const h = trimmed(values.housenumber);
    if (!h || h.length > 10) errors.housenumber = "Informe o número";
  }
  if (!untouched("phonenumber")) {
    const p = onlyDigits(values.phonenumber);
    if (p.length < 7 || p.length > 15) errors.phonenumber = "Informe um telefone válido";
  }

  if (!values.topics || values.topics.length === 0) {
    errors.learningTopics = "Adicione pelo menos um objetivo";
  }

  if (trimmed(values.guardianName).length > 100) {
    errors.guardianName = "O nome deve ter até 100 caracteres";
  }
  const gp = onlyDigits(values.guardianPhone);
  if (gp && (gp.length < 7 || gp.length > 15)) {
    errors.guardianPhone = "Informe um telefone válido";
  }
  if (trimmed(values.guardianRelationship).length > 50) {
    errors.guardianRelationship = "O parentesco deve ter até 50 caracteres";
  }
  return errors;
}

/**
 * Only the fields that changed, ready for updateStudent(id, changes).
 * - strings compared trimmed; age as number; phones as digits (the same 11-digit view the mask shows)
 * - guardian field that had a value and is now empty -> null (the API client sends "null");
 *   empty and still empty -> omitted
 * - learningTopics: full array when the set differs
 * - photo: File when chosen
 */
export function buildStudentDiff(original, values, photo) {
  const o = original || {};
  const changes = {};

  const text = (key, apiKey = key) => {
    if (trimmed(values[key]) !== trimmed(o[apiKey])) changes[apiKey] = trimmed(values[key]);
  };
  text("name");
  text("gender");
  text("zipcode");
  text("road");
  text("housenumber");

  if (trimmed(values.age) !== "" && Number(values.age) !== Number(o.age)) {
    changes.age = Number(values.age);
  }

  const phoneNow = onlyDigits(values.phonenumber);
  if (phoneNow !== onlyDigits(maskPhone(o.phonenumber))) changes.phonenumber = phoneNow;

  if (!sameTopics(values.topics, o.learningTopics)) {
    changes.learningTopics = (values.topics || []).map(normalizeTopic);
  }

  const guardianNow = {
    guardianName: trimmed(values.guardianName),
    guardianPhone: onlyDigits(values.guardianPhone),
    guardianRelationship: trimmed(values.guardianRelationship),
  };
  const guardianThen = {
    guardianName: trimmed(o.guardianName),
    guardianPhone: onlyDigits(maskPhone(o.guardianPhone)),
    guardianRelationship: trimmed(o.guardianRelationship),
  };
  GUARDIAN_KEYS.forEach((k) => {
    if (guardianNow[k] === guardianThen[k]) return;
    changes[k] = guardianNow[k] === "" ? null : guardianNow[k];
  });

  if (photo) changes.photo = photo;
  return changes;
}

/** Payload for createStudent(input). */
export function buildCreateInput(values, photo) {
  return {
    name: trimmed(values.name),
    age: Number(values.age),
    gender: values.gender,
    zipcode: trimmed(values.zipcode),
    road: trimmed(values.road),
    housenumber: trimmed(values.housenumber),
    phonenumber: onlyDigits(values.phonenumber),
    learningTopics: (values.topics || []).map(normalizeTopic),
    guardianName: trimmed(values.guardianName),
    guardianPhone: onlyDigits(values.guardianPhone),
    guardianRelationship: trimmed(values.guardianRelationship),
    photo: photo || undefined,
  };
}

/** DOM id of the input that holds `field` (learningTopics -> the "Outro objetivo" input). */
export function fieldDomId(prefix, field) {
  return `${prefix}-${field === "learningTopics" ? "topic" : field}`;
}

const FIELD_ORDER = [
  "name",
  "age",
  "gender",
  "zipcode",
  "road",
  "housenumber",
  "phonenumber",
  "learningTopics",
  "guardianName",
  "guardianPhone",
  "guardianRelationship",
];

/** Focus the first invalid field (in form order). */
export function focusFirstError(prefix, errors) {
  const first = FIELD_ORDER.find((f) => errors[f]);
  if (!first) return;
  const el = document.getElementById(fieldDomId(prefix, first));
  if (el) el.focus();
}

/** Map server field errors (keyed by API field) onto form fields; unknown ones return as `rest`. */
export function splitServerErrors(fieldErrors) {
  const known = {};
  let hasUnknown = false;
  Object.entries(fieldErrors || {}).forEach(([field, msg]) => {
    const key = String(field).split(".")[0].split("[")[0];
    if (FIELD_ORDER.includes(key)) known[key] = msg;
    else hasUnknown = true;
  });
  return { known, hasUnknown };
}
