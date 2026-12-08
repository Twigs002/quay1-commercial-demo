/**
 * YouTube video ID helpers. Brokers paste either a bare 11 character ID or a
 * full YouTube URL copied from the address bar. We accept both and store only
 * the canonical 11 character ID.
 *
 * A YouTube ID is exactly 11 characters from [A-Za-z0-9_-]. We never call the
 * YouTube API: this is pure string parsing.
 */

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Pull the 11 character ID out of whatever the broker pasted. Returns null if
 * nothing valid is found, so callers can show a validation message.
 */
export function parseYouTubeId(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (!raw) return null;

  // Already a bare ID.
  if (ID_RE.test(raw)) return raw;

  // Try to read it as a URL: youtu.be/<id>, watch?v=<id>, /embed/<id>,
  // /shorts/<id>, /live/<id>.
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      if (ID_RE.test(id)) return id;
    }

    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = url.searchParams.get("v");
      if (v && ID_RE.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      const marker = parts.findIndex((p) =>
        ["embed", "shorts", "live", "v"].includes(p),
      );
      if (marker >= 0 && parts[marker + 1] && ID_RE.test(parts[marker + 1])) {
        return parts[marker + 1];
      }
    }
  } catch {
    // not a URL, fall through
  }

  // Last resort: find an 11 char token inside a longer paste.
  const match = raw.match(/[A-Za-z0-9_-]{11}/);
  if (match && ID_RE.test(match[0])) return match[0];

  return null;
}

/** True when the input is, or contains, a valid YouTube ID. */
export function isValidYouTubeId(input: string | null | undefined): boolean {
  return parseYouTubeId(input) !== null;
}

/** Standard watch URL for a stored ID. */
export function youTubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}
