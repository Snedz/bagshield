// CLI: fetch live Jupiter Perps data, print a hedge quote, and (if KEYPAIR points to a funded DEVNET keypair) write the plan memo on devnet.
// usage: node scripts/plan.mjs SOL 25 50 7 3      env: KEYPAIR=/path/devnet.json (optional, never commit it)
import { createHash } from 'crypto';
import fs from 'fs';
import { MINTS, quote, memoText } from '../quote.js';
const [asset = 'SOL', amount = 25, pct = 50, days = 7, lev = 3] = process.argv.slice(2);
const API = 'https://perps-api.jup.ag/v1', mint = MINTS[asset];
const [stats, pool] = await Promise.all([`market-stats`, `pool-info`].map(p => fetch(`${API}/${p}?mint=${mint}`).then(r => r.json())));
const snap = { asset, fetchedAt: new Date().toISOString(), source: API, stats, pool };
const inp = { amount: +amount, pct: +pct, days: +days, lev: +lev };
const q = quote({ ...inp, price: +stats.price, pool });
const memo = memoText(asset, inp, q, +stats.price, createHash('sha256').update(JSON.stringify(snap)).digest('hex'));
console.log(JSON.stringify({ snap, quote: { ...q, scen: q.scen } }, null, 2));
console.log('\nMEMO:', memo);
if (process.env.KEYPAIR) {
  const web3 = await import('@solana/web3.js');
  const kp = web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.KEYPAIR))));
  const conn = new web3.Connection('https://api.devnet.solana.com', 'confirmed');
  const tx = new web3.Transaction().add(new web3.TransactionInstruction({ keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], programId: new web3.PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'), data: Buffer.from(memo) }));
  const sig = await web3.sendAndConfirmTransaction(conn, tx, [kp]);
  console.log(`DEVNET TX: https://explorer.solana.com/tx/${sig}?cluster=devnet`);
}
