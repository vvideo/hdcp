// https://w3c.github.io/encrypted-media/#dom-mediakeys-getstatusforpolicy

export interface CheckHdcpOptions {
    keySystem: string;
    configurations?: MediaKeySystemConfiguration[];
}

export interface CheckHdcpVersionOptions extends CheckHdcpOptions {
    version: string;
}

export type HdcpVersionResult =
    | { version: string; status: MediaKeyStatus; error?: never }
    | { version: string; status?: never; error: unknown };

export const hdcpVersions = [
    '1.0',
    '1.1',
    '1.2',
    '1.3',
    '1.4',
    '2.0',
    '2.1',
    '2.2', // 4K
    '2.3', // 8K
];

const defaultConfigurations = [{
    videoCapabilities: [{
        contentType: 'video/mp4; codecs="avc1.42E01E"',
    }],
}];

export const HDCP_MIN_VERSION_WITH_4K = '2.2';
export const HDCP_MIN_VERSION_WITH_8K = '2.3';

export function canDetectHdcpVersion(): boolean {
    return Boolean(
        typeof window !== 'undefined' &&
        window.navigator &&
        typeof window.navigator.requestMediaKeySystemAccess === 'function' &&
        window.MediaKeys &&
        window.MediaKeys.prototype &&
        typeof window.MediaKeys.prototype.getStatusForPolicy === 'function'
    );
}

export function isUsableStatus(status: MediaKeyStatus | undefined) {
    return status === 'usable';
}

export function getMaxHdcpVersion(versions: HdcpVersionResult[]): string {
    let maxVersion = '';
    let maxValue = 0;

    versions.forEach(({ version, status }) => {
        const value = parseFloat(version);
        if (isUsableStatus(status) && value > maxValue) {
            maxVersion = version;
            maxValue = value;
        }
    });

    return maxVersion;
}

export function is4KHdcpSupported(version: string | HdcpVersionResult[]): boolean {
    const maxVersion = Array.isArray(version) ? getMaxHdcpVersion(version) : version;

    return maxVersion ?
        parseFloat(maxVersion) >= parseFloat(HDCP_MIN_VERSION_WITH_4K) :
        false;
}

export function is8KHdcpSupported(version: string | HdcpVersionResult[]): boolean {
    const maxVersion = Array.isArray(version) ? getMaxHdcpVersion(version) : version;

    return maxVersion ?
        parseFloat(maxVersion) >= parseFloat(HDCP_MIN_VERSION_WITH_8K) :
        false;
}

function createMediaKeys({
    keySystem,
    configurations = defaultConfigurations,
}: CheckHdcpOptions): Promise<MediaKeys> {
    if (!canDetectHdcpVersion()) {
        const error = new Error('HDCP version detection is not supported');
        error.name = 'NotSupportedError';
        return Promise.reject(error);
    }

    return window.navigator.requestMediaKeySystemAccess(keySystem, configurations)
        .then(access => access.createMediaKeys());
}

export function checkHdcpVersion(options: CheckHdcpVersionOptions): Promise<MediaKeyStatus> {
    const { version } = options;
    if (typeof version !== 'string' || !version.trim()) {
        return Promise.reject(new TypeError('HDCP version must be a non-empty string'));
    }

    return createMediaKeys(options)
        .then(mediaKeys => mediaKeys.getStatusForPolicy({ minHdcpVersion: version }));
}

export function checkAllHdcpVersions(options: CheckHdcpOptions): Promise<HdcpVersionResult[]> {
    return createMediaKeys(options)
        .then(mediaKeys => {
            const promises: Promise<HdcpVersionResult>[] = hdcpVersions.map(version => Promise.resolve()
                .then(() => mediaKeys.getStatusForPolicy({ minHdcpVersion: version }))
                .then(status => ({ version, status }))
                .catch(error => ({ version, error }))
            );

            return Promise.all(promises);
        })
        .then(results => {
            if (results.length && results.every(result => 'error' in result)) {
                return Promise.reject(results[0].error);
            }

            return results;
        });
}
