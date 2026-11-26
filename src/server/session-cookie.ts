/** Shared by proxy.ts and session.ts. No server-only imports so the proxy can use it. */
export const GUEST_COOKIE = "eduschedule_guest";
/** About 400 days, the longest lifetime current browsers honour. */
export const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
