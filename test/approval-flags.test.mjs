import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCliArgs } from '../scripts/src/lib/cli-args.mjs';
import { parseX402Args } from '../scripts/src/lib/x402-args.mjs';
import { parseArgs } from '../scripts/src/lib/output.mjs';

test('checkout CLI preserves explicit denials and rejects ambiguous approvals', () => {
  const args = ['pay', 'pl_SIMULATED', '--with', 'usdc-base'];
  const denied = parseCliArgs([...args, '--send', 'false', '--yes=false']);
  assert.equal(denied.send, false);
  assert.equal(denied.yes, false);
  for (const flags of [['--send=off'], ['--yes', '0'], ['--send', 'typo']]) {
    assert.throws(() => parseCliArgs([...args, ...flags]), { code: 'BAD_VALUE' });
  }
});

test('x402 explicit denial preserves preview even with an allowed spend ceiling', () => {
  const args = ['x402', 'pay', 'https://example.test', '--max-usd', '1'];
  assert.equal(parseX402Args([...args, '--preauthorized', 'false']).dryRun, true);
  assert.equal(parseX402Args([...args, '--preauthorized=false']).dryRun, true);
  assert.throws(() => parseX402Args([...args, '--preauthorized', 'typo']), { code: 'BAD_VALUE' });
});

test('standalone send and confirm switches preserve negative values and simulation', () => {
  assert.equal(parseArgs(['--send', 'false']).send, false);
  assert.equal(parseArgs(['--confirm=false']).confirm, false);
  const simulation = parseArgs(['--send', '--dry-run=true']);
  assert.equal(simulation.send, true);
  assert.equal(simulation['dry-run'], true);
  assert.throws(() => parseArgs(['--send=off']), { code: 'BAD_VALUE' });
  assert.throws(() => parseArgs(['--url', 'fixture', '--confirm', 'typo']), { code: 'BAD_VALUE' });
});

test('approval needs reviewed terms and ambiguous flags fail closed', () => {
  const pay = ['pay', 'pl_01ABC', '--with', 'usdc-base'];
  const plan = 'plan_' + 'a'.repeat(43);
  for (const args of [['--yes'], ['-y'], ['--yes', '--confirm-plan', 'bad'], ['--yes=false', '-y', '--confirm-plan', plan], ['--send=false', '--send']]) {
    assert.throws(() => parseCliArgs([...pay, ...args]), { code: 'BAD_VALUE' });
  }
  assert.equal(parseCliArgs([...pay, '--yes', '--confirm-plan', plan]).confirmPlan, plan);
  assert.throws(() => parseArgs(['--confirm']), { code: 'BAD_VALUE' });
  assert.throws(() => parseArgs(['--confirm=false', '--confirm', '--confirm-plan', plan]), { code: 'BAD_VALUE' });
});
