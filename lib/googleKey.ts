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
  let label = 'PRIVATE KEY';
  let body = key;
  if (match) {
    [, label, body] = match;
  } else if (/-----BEGIN/.test(key) || /-----END/.test(key)) {
    // Only one marker made it in: drop whatever markers there are and rebuild.
    body = key.replace(/-----(BEGIN|END)[A-Z ]*-----/g, '');
  } else if (!/^[A-Za-z0-9+/=\s]{200,}$/.test(key)) {
    return key; // not something we can repair
  }
  const base64 = body.replace(/[^A-Za-z0-9+/=]/g, '');
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

/** A description of the key's shape for error messages. Reveals nothing secret. */
export function describeGoogleKey(raw = process.env.GOOGLE_PRIVATE_KEY): string {
  if (!raw) return 'GOOGLE_PRIVATE_KEY is not set';
  const t = raw.trim();
  const body = (googlePrivateKey(raw) || '').replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  return [
    `${t.length} characters`,
    `begins with ${JSON.stringify(t.slice(0, 11))}`,
    `BEGIN line: ${/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(t) ? 'yes' : 'no'}`,
    `END line: ${/-----END [A-Z ]*PRIVATE KEY-----/.test(t) ? 'yes' : 'no'}`,
    `escaped \\n: ${t.includes('\\n') ? 'yes' : 'no'}`,
    `line breaks: ${(t.match(/\n/g) || []).length}`,
    `key body: ${body.length} characters (a valid Google key is about 1,600)`,
  ].join(', ');
}
