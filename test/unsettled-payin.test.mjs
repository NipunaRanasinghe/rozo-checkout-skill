/**
 * Money that arrived without settling the order (2026-12-16, order 68ac4f84:
 * an underpaid on-chain BTC order read as expired_unfunded). Facts come from
 * the intents GET: amountMismatch and paymentHold, on expired orders too.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { classifyStatus } from '../scripts/src/lib/guards.mjs';

const expired = {
  status: 'payment_expired',
  expiresAt: '2026-12-15T22:23:54Z',
  source: { chainId: '9000', tokenSymbol: 'BTC', amount: '0.00035501', amountReceived: null, txHash: null },
};
const under = { direction: 'underpay', expectedAmount: '0.00035501', receivedAmount: '0.00032875', currency: 'BTC' };

test('an expired underpaid order is money received, not expired_unfunded', () => {
  const v = classifyStatus({ payment: { ...expired, amountMismatch: under } });
  assert.equal(v.state, 'underpaid');
  assert.equal(v.moneyDetected, true);
  assert.equal(v.escalate, true);
  assert.match(v.detail, /0\.00032875 of 0\.00035501 BTC.*within 24 hours.*Do not pay again and do not create a new order/s);
});

test('overpaid, late and held orders are never retried', () => {
  for (const extra of [
    { amountMismatch: { ...under, direction: 'overpay', receivedAmount: '0.0004' } },
    { paymentHold: { kind: 'late_payin' } },
    { paymentHold: { kind: 'mixed_tokens' } },
  ]) {
    const v = classifyStatus({ payment: { ...expired, ...extra } });
    assert.equal(v.state, 'stuck_after_payment');
    assert.equal(v.moneyDetected, true);
    assert.match(v.detail, /Do not pay again/);
  }
});

test('a bill that is already paid stays settled, and an unfunded order stays expired_unfunded', () => {
  assert.equal(classifyStatus({ payment: { ...expired, amountMismatch: under }, coinbase: { settled: true } }).state, 'settled');
  assert.equal(classifyStatus({ payment: expired }).state, 'expired_unfunded');
});
