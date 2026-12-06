// Prints the LEADS_SALT and LEADS_VERIFIER for a new /leads-management password.
// Usage: node scripts/hash-leads-password.mjs 'new password'
import { createHash, randomBytes, scryptSync } from 'crypto';

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/hash-leads-password.mjs 'new password'");
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const token = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 1 }).toString('hex');
const verifier = createHash('sha256').update(token).digest('hex');
console.log(`LEADS_SALT=${salt}\nLEADS_VERIFIER=${verifier}`);
