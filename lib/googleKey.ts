/**
 * Turns GOOGLE_PRIVATE_KEY into a clean PEM key, however it was pasted into the hosting panel.
 * Handles: surrounding quotes, literal "\n" sequences, Windows line endings, line breaks turned
 * into spaces, everything on one line, or the whole JSON key file pasted in by mistake.
 */
export function googlePrivateKey(raw = process.env.GOOGLE_PRIVATE_KEY): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();

  // The whole service-account JSON file was pasted: take its private_key field.
  if (key.startsWith('{')) {
    try {
      const parsed = JSON.parse(key) as { private_key?: string };
      if (parsed.private_key) key = parsed.private_key;
    } catch {
      /* not JSON after all */
    }
  }

  key = key.replace(/^['"]+|['"]+$/g, ''); // surrounding quotes
  key = key.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\r/g, ''); // escaped and Windows line breaks

  // Rebuild the PEM from its base64 body so spaces or missing line breaks don't matter.
  const match = key.match(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/);
  if (!match) return key;
  const [, label, body] = match;
  const base64 = body.replace(/[^A-Za-z0-9+/=]/g, '');
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}
