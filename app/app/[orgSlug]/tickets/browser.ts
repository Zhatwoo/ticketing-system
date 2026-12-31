/** Changes the address without asking the server for the page again; useSearchParams follows. */
export function setQuery(query: string, how: "push" | "replace" = "push") {
  const url = query ? `?${query}` : window.location.pathname;
  if (how === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

// Storage can be blocked or full. Then drafts simply last until the page is closed.
export function readSession(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
export function writeSession(key: string, value: string) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {}
}
