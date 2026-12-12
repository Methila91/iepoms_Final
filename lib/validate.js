// Input validation for the API (server-side; the browser's checks are only for convenience).
//
// Usage:  const data = validate(body, { title: "required|max:150", email: "nullable|email" }, { title: "Order title" });
// Returns the cleaned values (trimmed text, "" turned into null for nullable fields) or throws
// ValidationError (HTTP 422) with a message per field.
import { ValidationError } from "@/lib/errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function label(field, labels) {
  if (labels && labels[field]) return labels[field];
  const text = field.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Single values only: a list or object where text is expected is refused (422), never a crash. */
export function scalar(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined; // wrong shape
}

export function validate(input, rules, labels) {
  const errors = {};
  const out = {};
  for (const [field, ruleText] of Object.entries(rules)) {
    const raw = scalar(input?.[field]);
    const name = label(field, labels);
    const add = (msg) => { (errors[field] = errors[field] || []).push(msg); };
    if (raw === undefined) {
      add(`${name} has an invalid format.`);
      continue;
    }
    const value = raw.trim();
    const list = ruleText.split("|");
    const nullable = list.includes("nullable");
    if (value === "") {
      if (list.includes("required")) add(`${name} is required.`);
      out[field] = nullable ? null : "";
      continue;
    }
    for (const rule of list) {
      const [key, arg] = rule.split(":");
      switch (key) {
        case "max":
          if ([...value].length > Number(arg)) add(`${name} must not exceed ${arg} characters.`);
          break;
        case "min":
          if ([...value].length < Number(arg)) add(`${name} must be at least ${arg} characters.`);
          break;
        case "email":
          if (!EMAIL.test(value)) add(`${name} must be a valid email address.`);
          break;
        case "in":
          if (!arg.split(",").includes(value)) add(`${name} has an invalid value.`);
          break;
        case "integer":
          if (!/^-?\d+$/.test(value)) add(`${name} must be a whole number.`);
          break;
        case "numeric":
          if (!/^-?\d+(\.\d+)?$/.test(value)) add(`${name} must be a number.`);
          break;
        case "min_value":
          if (Number(value) < Number(arg)) add(`${name} must be at least ${arg}.`);
          break;
        case "max_value":
          if (Number(value) > Number(arg)) add(`${name} must not be more than ${arg}.`);
          break;
        case "image": // a picture link: https://… or an uploaded picture (/api/media/123)
          if (!/^https:\/\/[^\s]+\.[^\s]+/.test(value) && !/^\/api\/media\/\d+$/.test(value)) add(`${name} must be a link starting with https:// or an uploaded picture`);
          break;
        case "https":
          if (!/^https:\/\/[^\s]+\.[^\s]+/.test(value)) add(`${name} must be a link starting with https://`);
          break;
        case "datetime":
          if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) add(`${name} must be a date and time.`);
          break;
        case "confirmed":
          if (scalar(input?.[arg]) !== raw) add(`${name} confirmation does not match.`);
          break;
        default:
          break; // required / nullable handled above
      }
    }
    out[field] = value;
  }
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}

/** A list field (order lines, file links): must be a list of objects with single values. */
export function rows(value, field) {
  if (value === undefined || value === null || value === "") return [];
  if (!Array.isArray(value)) throw new ValidationError({ [field]: ["This list has an invalid format."] });
  return value.map((row, i) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new ValidationError({ [field]: [`Line ${i + 1} has an invalid format.`] });
    }
    const clean = {};
    for (const [k, v] of Object.entries(row)) {
      const s = scalar(v);
      if (s === undefined) throw new ValidationError({ [field]: [`Line ${i + 1} has an invalid value.`] });
      clean[k] = s;
    }
    return clean;
  });
}

/**
 * "YYYY-MM-DDTHH:MM" typed in the business time zone (Asia/Dhaka, UTC+6, no daylight saving)
 * → a JavaScript Date (stored as UTC).
 */
export function localToUtc(local) {
  if (!local) return null;
  const offset = "+06:00"; // Bangladesh Standard Time
  const d = new Date(`${local}:00${offset}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "YYYY-MM-DD" (a day in Bangladesh time) → [start, end) as UTC Dates. */
export function dayRange(from, to) {
  const valid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const start = valid(from) ? new Date(`${from}T00:00:00+06:00`) : null;
  const end = valid(to) ? new Date(new Date(`${to}T00:00:00+06:00`).getTime() + 86400000) : null;
  return [start, end];
}
