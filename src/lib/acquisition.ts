// Keep the source list bounded. Only known campaign tags can enter reporting.
export const channels = [
  "openstock",
  "x",
  "linkedin",
  "github",
  "discord",
  "reddit",
  "bluesky",
  "partner",
] as const;
export function campaignSource(value: string | null) {
  return channels.find((channel) => channel === value?.toLowerCase());
}
export function rememberCampaign(visit: URLSearchParams) {
  const source = campaignSource(visit.get("utm_source"));
  try {
    const stored = campaignSource(sessionStorage.getItem("dispatch:source"));
    if (stored) return stored;
    const first = sessionStorage.getItem("dispatch:openstock") === "1" ? "openstock" : source;
    if (first) sessionStorage.setItem("dispatch:source", first);
    return first;
  } catch {
    return source;
  }
}
