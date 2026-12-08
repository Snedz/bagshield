// Pure hedge-quote math, shared by the web app and the CLI. No network calls here.
export const MINTS = {
  SOL: 'So11111111111111111111111111111111111111112',
  ETH: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs',
  BTC: '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh',
};
export const MAINT = 0.002; // assumed maintenance margin fraction of size

export function quote({ amount, pct, days, lev, price, pool }) {
  const openFee = +pool.openFeePercent / 100;
  const borrowHr = +pool.shortBorrowRatePercent / 100;
  const maxPif = +pool.maxPriceImpactFeePercent / 100;
  const avail = +pool.shortAvailableLiquidity;
  const bag = amount * price;
  const size = bag * pct / 100;
  const collateral = size / lev;
  const fees = size * openFee * 2;
  const pif = size * Math.min(maxPif, maxPif * size / Math.max(avail, 1));
  const borrow = size * borrowHr * 24 * days;
  const premium = fees + pif + borrow;
  const perMonth = premium / days * 30;
  // short liquidates when collateral - costs - loss <= MAINT*size ; loss = size*(P/entry-1)
  const liq = price * (1 + (collateral - premium - MAINT * size) / size);
  const scen = [-0.4, -0.2, -0.1, 0, 0.1, 0.2].map(m => {
    const p = price * (1 + m);
    const unhedged = amount * p;
    const shortPnl = p >= liq ? -collateral : size * (1 - p / price);
    const hedged = unhedged + shortPnl - premium;
    return { move: m, price: p, unhedged, hedged, saved: hedged - unhedged };
  });
  return { bag, size, collateral, fees, pif, borrow, premium, perMonth, premiumPctMonth: perMonth / size * 100, liq, scen,
           util: +pool.shortUtilizationPercent, avail, contracts: size / price };
}

export function memoText(asset, inp, q, price, snapHash) {
  return `BagShield v1 | hedge ${inp.pct}% of ${inp.amount} ${asset} @ $${price.toFixed(2)} for ${inp.days}d | ` +
    `short ${q.contracts.toFixed(4)} ${asset} ($${q.size.toFixed(0)}) ${inp.lev}x coll $${q.collateral.toFixed(0)} | ` +
    `premium $${q.premium.toFixed(2)} liq $${q.liq.toFixed(2)} | venue JupiterPerps | snap sha256:${snapHash.slice(0, 32)}`;
}
