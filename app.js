import { MINTS, quote, memoText } from './quote.js';
const API = 'https://perps-api.jup.ag/v1';
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const $ = id => document.getElementById(id);
const usd = (x, d = 2) => (x < 0 ? '-$' : '$') + Math.abs(x).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
let snap = null;

async function load() {
  const asset = $('asset').value, mint = MINTS[asset];
  const [stats, pool] = await Promise.all([
    fetch(`${API}/market-stats?mint=${mint}`).then(r => r.json()),
    fetch(`${API}/pool-info?mint=${mint}`).then(r => r.json()),
  ]);
  snap = { asset, fetchedAt: new Date().toISOString(), source: API, stats, pool };
  $('live').textContent = `● live ${new Date().toLocaleTimeString()}`;
  $('raw').textContent = JSON.stringify(snap, null, 2);
  render();
}
async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

async function render() {
  if (!snap) return;
  const inp = { amount: +$('amount').value, pct: +$('pct').value, days: +$('days').value, lev: +$('lev').value };
  $('pctv').textContent = inp.pct + '%';
  const price = +snap.stats.price, q = quote({ ...inp, price, pool: snap.pool }), a = snap.asset;
  $('q_prot').textContent = usd(q.size, 0);
  $('q_prem').textContent = usd(q.premium);
  $('q_pm').textContent = `${usd(q.perMonth)} (${q.premiumPctMonth.toFixed(2)}%)`;
  $('q_pos').textContent = `Short ${q.contracts.toFixed(4)} ${a} (${usd(q.size, 0)}) at ${usd(price)}`;
  $('q_coll').textContent = usd(q.collateral);
  $('q_fee').textContent = `${usd(q.fees)} (${(+snap.pool.openFeePercent).toFixed(2)}% each way)`;
  $('q_pif').textContent = usd(q.pif);
  $('q_bor').textContent = `${usd(q.borrow)} (${snap.pool.shortBorrowRatePercent}%/hr)`;
  $('q_liq').textContent = `${usd(q.liq)} (+${((q.liq / price - 1) * 100).toFixed(1)}%)`;
  $('q_util').textContent = `${q.util.toFixed(1)}% / ${usd(q.avail, 0)}`;
  $('scen').querySelector('tbody').innerHTML = q.scen.map(s =>
    `<tr><td>${s.move > 0 ? '+' : ''}${(s.move * 100).toFixed(0)}%</td><td>${usd(s.price)}</td><td>${usd(s.unhedged, 0)}</td><td>${usd(s.hedged, 0)}</td><td class="${s.saved >= 0 ? 'pos' : 'neg'}">${usd(s.saved, 0)}</td></tr>`).join('');
  const h = await sha256(JSON.stringify(snap));
  $('memo').textContent = memoText(a, inp, q, price, h);
}

async function sign() {
  const out = $('txout'); out.textContent = '';
  const provider = window.solflare?.isSolflare ? window.solflare : (window.phantom?.solana || window.solana);
  if (!provider) { out.innerHTML = 'No Solana wallet found. Install Solflare or Phantom, switch it to devnet, then retry.'; return; }
  try {
    $('sign').disabled = true;
    const web3 = await import('https://esm.sh/@solana/web3.js@1.98.0');
    await provider.connect();
    const pk = new web3.PublicKey(provider.publicKey.toString());
    const conn = new web3.Connection('https://api.devnet.solana.com', 'confirmed');
    const tx = new web3.Transaction().add(new web3.TransactionInstruction({ keys: [{ pubkey: pk, isSigner: true, isWritable: false }], programId: new web3.PublicKey(MEMO), data: new TextEncoder().encode($('memo').textContent) }));
    tx.feePayer = pk; tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
    const signed = await provider.signTransaction(tx);
    const sig = await conn.sendRawTransaction(signed.serialize());
    await conn.confirmTransaction(sig, 'confirmed');
    out.innerHTML = `Saved on devnet: <a target="_blank" href="https://explorer.solana.com/tx/${sig}?cluster=devnet">${sig.slice(0, 20)}…</a>`;
  } catch (e) { out.textContent = 'Error: ' + (e.message || e) + ' (your wallet needs a little devnet SOL from faucet.solana.com)'; }
  finally { $('sign').disabled = false; }
}
['amount', 'pct', 'days', 'lev'].forEach(id => $(id).addEventListener('input', render));
$('asset').addEventListener('change', load);
$('sign').addEventListener('click', sign);
const qs = new URLSearchParams(location.search);
['asset', 'amount', 'pct', 'days', 'lev'].forEach(k => { if (qs.has(k)) $(k).value = qs.get(k); });
load(); setInterval(load, 15000);
