/** Accept only same-origin relative paths for post-auth redirects. */
export function safeReturnTo(value: string | null | undefined, origin: string, fallback = "/home") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) return fallback;
  if (!origin) return value;
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin || target.username || target.password) return fallback;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch { return fallback; }
}
