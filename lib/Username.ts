// lib/username.ts
// Shared by the server actions AND the forms. Keep it free of "use server" so the client can import it.
// Same character rules as the test-maker's student access list, so usernames match there.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

// Names people shouldn't be able to claim. Add your own.
const RESERVED = new Set([
  "admin", "administrator", "root", "support", "help", "staff", "moderator", "system",
  "testcart", "tutor", "teacher", "student", "api", "login", "logout", "register",
  "signup", "signin", "settings", "null", "undefined",
]);

/** Trim, drop a leading "@", lowercase. Always run this before validating, comparing or saving. */
export const normalizeUsername = (v: string): string =>
  (typeof v === "string" ? v : "").trim().replace(/^@/, "").toLowerCase();

/** Returns an error message, or null when the (already normalized) username is acceptable. */
export function validateUsername(u: string): string | null {
  if (typeof u !== "string") return "Username is required";
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return `Username must be ${USERNAME_MIN}–${USERNAME_MAX} characters`;
  if (!USERNAME_RE.test(u)) return "Use only letters, numbers, dot, underscore or dash";
  if (/^[._-]|[._-]$/.test(u)) return "Can't start or end with . _ or -";
  if (/[._-]{2,}/.test(u)) return "No two special characters in a row";
  if (RESERVED.has(u)) return "That username isn't available";
  return null;
}

/** Live-typing filter for the input box: lowercase and drop characters that can never be valid. */
export const filterUsernameInput = (v: string): string => v.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, USERNAME_MAX);