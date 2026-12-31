import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { canDetectHdcpVersion, getMaxHdcpVersion } from 'hdcp';

const require = createRequire(import.meta.url);
const commonjs = require('hdcp');
const versions = [{ version: '2.2', status: 'usable' }];

assert.equal(canDetectHdcpVersion(), false);
assert.equal(commonjs.canDetectHdcpVersion(), false);
assert.equal(getMaxHdcpVersion(versions), '2.2');
assert.equal(commonjs.getMaxHdcpVersion(versions), '2.2');
