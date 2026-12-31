# HDCP
[![NPM version](https://img.shields.io/npm/v/hdcp.svg?style=flat)](https://www.npmjs.com/package/hdcp)
[![NPM downloads](https://img.shields.io/npm/dm/hdcp.svg?style=flat)](https://www.npmjs.com/package/hdcp)
[![install size](https://packagephobia.com/badge?p=hdcp)](https://packagephobia.com/result?p=hdcp)

Check which HDCP versions a browser reports as usable for a DRM key system.

[Demo](https://vvideo.github.io/hdcp/index.html) · [Browser support](https://developer.mozilla.org/en-US/docs/Web/API/MediaKeys/getStatusForPolicy#browser_compatibility)

## Install

```sh
npm install hdcp
```

Use [HTTPS or localhost](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts).
The browser must support the requested key system and media configuration.

## Check all versions

```js
import {
    canDetectHdcpVersion,
    checkAllHdcpVersions,
    getMaxHdcpVersion,
    is4KHdcpSupported,
    is8KHdcpSupported,
} from 'hdcp';

if (canDetectHdcpVersion()) {
    checkAllHdcpVersions({ keySystem: 'com.widevine.alpha' })
        .then(results => {
            console.log('Highest usable HDCP version', getMaxHdcpVersion(results) || 'None confirmed');
            console.log('Meets the 4K HDCP threshold', is4KHdcpSupported(results));
            console.log('Meets the 8K HDCP threshold', is8KHdcpSupported(results));

            results.forEach(result => {
                if ('error' in result) {
                    console.warn(result.version, result.error);
                } else {
                    console.log(result.version, result.status);
                }
            });
        })
        .catch(error => console.error('HDCP check failed', error));
} else {
    console.log('HDCP detection is unavailable');
}
```

## Check one version

```js
import { checkHdcpVersion } from 'hdcp';

checkHdcpVersion({ keySystem: 'com.widevine.alpha', version: '2.2' })
    .then(status => console.log('HDCP 2.2', status))
    .catch(error => console.error('HDCP check failed', error));
```

## API

| Function | Result |
| --- | --- |
| `canDetectHdcpVersion()` | Checks for the required browser methods without requesting DRM access. Returns `false` during server-side rendering. |
| `checkHdcpVersion({ keySystem, version, configurations? })` | Resolves to the browser’s `MediaKeyStatus`. A missing or blank version rejects with `TypeError`. |
| `checkAllHdcpVersions({ keySystem, configurations? })` | Resolves to an array of `HdcpVersionResult` in `hdcpVersions` order. |
| `isUsableStatus(status)` | Returns `true` only for `'usable'`. |
| `getMaxHdcpVersion(results)` | Returns the highest usable version regardless of input order, or `''` if none is usable. |
| `is4KHdcpSupported(versionOrResults)` | Checks for HDCP 2.2 or higher. |
| `is8KHdcpSupported(versionOrResults)` | Checks for HDCP 2.3 or higher. |

The package exports the list of versions as `hdcpVersions` and the thresholds as
`HDCP_MIN_VERSION_WITH_4K` and `HDCP_MIN_VERSION_WITH_8K`.
When given query results, each helper returns `false` if no successful query
confirms its threshold. A `true` result does not guarantee that the device
can play video at the corresponding resolution.

### Errors

Both checks reject with `NotSupportedError` when the required browser APIs are missing.
They also reject if the browser cannot grant key system access or create media keys.

`checkAllHdcpVersions()` preserves successful results if a query fails.
Each result contains either `{ version, status }` with the browser status or
`{ version, error }` with the original error. If every query fails, the promise
rejects with the error for the first version in the list.

### Custom key system configurations

Both checks use H.264 in MP4 by default. To override this, pass an array of
`MediaKeySystemConfiguration` objects. The library forwards the array to
`navigator.requestMediaKeySystemAccess()` in the supplied order.

```js
import { checkHdcpVersion } from 'hdcp';

const options = {
    keySystem: 'com.widevine.alpha',
    configurations: [{
        videoCapabilities: [{ contentType: 'video/webm; codecs="vp9"' }],
    }],
};

checkHdcpVersion({ ...options, version: '2.2' })
    .then(status => console.log(status))
    .catch(error => console.error(error));
```

### TypeScript

The package exports `CheckHdcpOptions`, `CheckHdcpVersionOptions` and
`HdcpVersionResult`. The declarations use the DOM types `MediaKeyStatus` and
`MediaKeySystemConfiguration`. If you set `compilerOptions.lib` explicitly,
include `"DOM"` alongside your existing libraries, including in SSR projects.

## Migrating from v3

| v3 | v4 |
| --- | --- |
| `checkHdcpVersion(keySystem, version)` | `checkHdcpVersion({ keySystem, version })` |
| `checkAllHdcpVersions(keySystem)` | `checkAllHdcpVersions({ keySystem })` |
| `CheckHdcpVersion` | `HdcpVersionResult` |

For partial failures, check `'error' in result` before using `result.status`.
A catch handler on the overall promise only handles setup failures or failure
of every query.

## Links
- [Wikipedia: HDCP](https://en.wikipedia.org/wiki/High-bandwidth_Digital_Content_Protection)
- [HDCP Specifications](https://www.digital-cp.com/hdcp-specifications)
- [Encrypted Media: HDCP Policy Check](https://w3c.github.io/encrypted-media/#dom-mediakeys-getstatusforpolicy)
