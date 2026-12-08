# 🛡️ BagShield

**Insure your Solana bag in one screen.** BagShield prices a downside hedge on Jupiter Perps in plain dollars, like an insurance quote, then saves the plan you chose as a verifiable receipt on Solana devnet.

Built for the Solana Foundation *Perps and Prediction Markets* hackathon (Dec 1–8, 2026). Everything in this repo was written during the hackathon.

![screenshot](screenshot.png)

## The problem
Millions of people hold SOL, ETH and BTC in Solana wallets. When they're worried about a drawdown, their options are "sell" (taxable, and they lose upside) or "open a perp short", which means leverage, collateral, borrow rates, price-impact fees and a liquidation price. Most holders never hedge because a perp screen doesn't answer the only question they have: **"what does it cost to protect half my bag for a week?"**

## What BagShield does
1. **Your bag**: pick an asset, how much you hold, what percent to protect, for how many days, and collateral leverage.
2. **Your quote, live**: BagShield pulls live Jupiter Perpetuals data (price, hourly short borrow rate, open/close fee, price-impact cap, pool utilization and available short liquidity) and computes:
   - the exact short to open and the USDC collateral needed,
   - total premium (fees + price impact + borrow for the period) and premium per month,
   - the hedge's estimated liquidation price,
   - a scenario table: your bag unhedged vs shielded at −40% … +20%.
3. **Save the plan on Solana**: one click signs a **devnet memo transaction** with the plan and a SHA-256 of the exact data snapshot the quote used. No funds move; it's a timestamped, verifiable record of the decision.

## Why Solana
Jupiter Perps is the deepest perp venue on Solana and its pool-based model (JLP) gives a single, transparent borrow rate and fee schedule that can be turned into an insurance-style price. Wallet-native signing (Solflare, Phantom) makes the receipt a one-click step, and sub-cent fees make per-decision receipts practical.

## Run it
It's a static site with no build step and no keys.
```bash
python3 -m http.server 8080      # then open http://localhost:8080
```
CLI (same math, live data, optional devnet receipt from a throwaway DEVNET keypair you fund at faucet.solana.com):
```bash
npm install
node scripts/plan.mjs SOL 25 50 7 3
KEYPAIR=/path/to/devnet-keypair.json node scripts/plan.mjs SOL 25 50 7 3   # never commit the keypair
```

## How the quote is computed (`quote.js`)
- `size = amount × price × protect%`, `collateral = size / leverage`
- `fees = size × openFee × 2` (open + close)
- `priceImpact ≈ size × maxPriceImpactFee × size / shortAvailableLiquidity` (linear estimate, capped)
- `borrow = size × shortBorrowRate%/hr × 24 × days` (live rate held flat)
- `liq ≈ entry × (1 + (collateral − premium − 0.2%·size) / size)`
These are estimates, clearly labelled in the UI. Always confirm in the Jupiter Perps UI before trading.

## Data sources
- `https://perps-api.jup.ag/v1/market-stats` and `/v1/pool-info` (Jupiter Perpetuals, Solana mainnet, read-only, public)
- Solana devnet RPC for memo receipts (Memo program `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)

## Next
One-click "open this hedge" via Jupiter Perps instructions, auto-roll before expiry, alerts when the hedge nears liquidation, and a Solflare in-wallet card ("Protect 50% of your SOL for $7/month").

Not financial advice. Devnet receipts only. MIT licensed.
