import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIsolation } from '../../scripts/phase4g-isolation.mjs';
const databaseName = 'edupath_phase4g_0123456789abcdef';
const config = { kind: 'EDUPATH_SYNTHETIC_DEMO_V1', databaseName, databaseUrl: 'mysql://localhost:3306/' + databaseName };
test('isolation guard accepts only separate strictly named local MySQL targets', () => {
  assert.equal(validateIsolation(config, 'mysql://localhost:3306/edupath').pathname, '/' + databaseName);
  for (const changes of [{ kind: 'OTHER' }, { databaseName: 'edupath' },
    { databaseUrl: 'mysql://localhost:3306/edupath' }, { databaseUrl: 'mysql://external.invalid/' + databaseName },
    { databaseUrl: 'postgres://localhost/' + databaseName }, { databaseName: 'edupath_phase4g_`;DROP' }]) {
    assert.throws(() => validateIsolation({ ...config, ...changes }, 'mysql://localhost/edupath'));
  }
  assert.throws(() => validateIsolation(config, config.databaseUrl));
});
