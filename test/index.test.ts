import {
    HdcpVersionResult,
    canDetectHdcpVersion,
    hdcpVersions,
    getMaxHdcpVersion,
    is4KHdcpSupported,
    is8KHdcpSupported,
    checkHdcpVersion,
    checkAllHdcpVersions,
    isUsableStatus
} from '../src/index';

const mockRequestMediaKeySystemAccess = jest.fn();
const mockGetStatusForPolicy = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();

    if (global.window) {
        global.window.navigator.requestMediaKeySystemAccess = mockRequestMediaKeySystemAccess;
        // @ts-ignore
        global.window.MediaKeys = {};
        // @ts-ignore
        global.window.MediaKeys.prototype = {
            getStatusForPolicy: mockGetStatusForPolicy,
        };
    }
});

describe('HDCP detection', () => {
    const options = { keySystem: 'com.widevine.alpha', version: '2.2' };

    it('checks API availability without requesting DRM access', () => {
        expect(canDetectHdcpVersion()).toBe(true);
        expect(mockRequestMediaKeySystemAccess).not.toHaveBeenCalled();
    });

    it('returns false when MediaKeys is unavailable', () => {
        Reflect.deleteProperty(window, 'MediaKeys');
        expect(canDetectHdcpVersion()).toBe(false);
    });

    it.each(['requestMediaKeySystemAccess', 'getStatusForPolicy'])(
        'rejects both checks when %s is missing',
        async method => {
            const target = method === 'getStatusForPolicy' ? window.MediaKeys.prototype : window.navigator;
            Reflect.deleteProperty(target, method);

            expect(canDetectHdcpVersion()).toBe(false);
            const error = { name: 'NotSupportedError' };
            await expect(checkHdcpVersion(options)).rejects.toMatchObject(error);
            await expect(checkAllHdcpVersions(options)).rejects.toMatchObject(error);
            expect(mockRequestMediaKeySystemAccess).not.toHaveBeenCalled();
        },
    );

    it('propagates failures when requesting key system access', async () => {
        const error = new DOMException('Access denied', 'NotSupportedError');
        mockRequestMediaKeySystemAccess.mockRejectedValueOnce(error).mockRejectedValueOnce(error);
        await expect(checkHdcpVersion(options)).rejects.toBe(error);
        await expect(checkAllHdcpVersions(options)).rejects.toBe(error);
    });

    it('propagates failures when creating media keys', async () => {
        const error = new Error('Failed to create media keys');
        const access = { createMediaKeys: jest.fn().mockRejectedValue(error) };
        mockRequestMediaKeySystemAccess.mockResolvedValueOnce(access).mockResolvedValueOnce(access);
        await expect(checkHdcpVersion(options)).rejects.toBe(error);
        await expect(checkAllHdcpVersions(options)).rejects.toBe(error);
    });
});

describe('isUsableStatus', () => {
    it('should return true for "usable" status', () => {
        expect(isUsableStatus('usable')).toBe(true);
    });

    it('should return false for other statuses', () => {
        expect(isUsableStatus('expired')).toBe(false);
        expect(isUsableStatus('released')).toBe(false);
        expect(isUsableStatus('output-restricted')).toBe(false);
        expect(isUsableStatus('output-downscaled')).toBe(false);
        expect(isUsableStatus('status-pending')).toBe(false);
        expect(isUsableStatus('internal-error')).toBe(false);
    });
});

describe('getMaxHdcpVersion', () => {
    it('should return the highest usable version', () => {
        const versions: HdcpVersionResult[] = [
            { version: '1.0', status: 'usable' },
            { version: '1.1', status: 'expired' },
            { version: '1.2', status: 'usable' },
            { version: '1.3', status: 'output-restricted' },
            { version: '2.0', status: 'usable' },
        ];

        expect(getMaxHdcpVersion(versions)).toBe('2.0');
    });

    it('finds the highest usable version without reordering the input', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.1', status: 'usable' },
            { version: '2.3', status: 'output-restricted' },
            { version: '2.2', status: 'usable' },
            { version: '1.4', status: 'usable' },
        ];
        Object.freeze(versions);

        expect(getMaxHdcpVersion(versions)).toBe('2.2');
        expect(is4KHdcpSupported(versions)).toBe(true);
        expect(is8KHdcpSupported(versions)).toBe(false);
    });

    it('recognizes 8K when the highest usable version comes first', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.3', status: 'usable' },
            { version: '1.4', status: 'usable' },
        ];

        expect(getMaxHdcpVersion(versions)).toBe('2.3');
        expect(is8KHdcpSupported(versions)).toBe(true);
    });

    it('should return empty string when no usable versions', () => {
        const versions: HdcpVersionResult[] = [
            { version: '1.0', status: 'expired' },
            { version: '1.1', status: 'output-restricted' },
            { version: '1.2', status: 'internal-error' },
        ];

        expect(getMaxHdcpVersion(versions)).toBe('');
    });

    it('should return empty string for empty array', () => {
        expect(getMaxHdcpVersion([])).toBe('');
    });
});

describe('is4KHdcpSupported', () => {
    it('should return true when version array contains 4K supported version', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.2', status: 'usable' },
            { version: '2.3', status: 'usable' },
        ];

        expect(is4KHdcpSupported(versions)).toBe(true);
    });

    it('should return true when string version is 4K supported', () => {
        expect(is4KHdcpSupported('2.2')).toBe(true);
        expect(is4KHdcpSupported('2.3')).toBe(true);
    });

    it('should return false when version array does not contain 4K supported version', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.0', status: 'usable' },
            { version: '2.1', status: 'usable' },
        ];

        expect(is4KHdcpSupported(versions)).toBe(false);
    });

    it('should return false when string version is not 4K supported', () => {
        expect(is4KHdcpSupported('2.1')).toBe(false);
        expect(is4KHdcpSupported('')).toBe(false);
    });

    it('should return false when no usable versions', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.2', status: 'expired' },
        ];

        expect(is4KHdcpSupported(versions)).toBe(false);
    });
});

describe('is8KHdcpSupported', () => {
    it('should return true when version array contains 8K supported version', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.3', status: 'usable' },
        ];

        expect(is8KHdcpSupported(versions)).toBe(true);
    });

    it('should return true when string version is 8K supported', () => {
        expect(is8KHdcpSupported('2.3')).toBe(true);
    });

    it('should return false when version array does not contain 8K supported version', () => {
        const versions: HdcpVersionResult[] = [
            { version: '2.2', status: 'usable' },
        ];

        expect(is8KHdcpSupported(versions)).toBe(false);
    });

    it('should return false when string version is not 8K supported', () => {
        expect(is8KHdcpSupported('2.2')).toBe(false);
        expect(is8KHdcpSupported('')).toBe(false);
    });
});

describe('key system configurations', () => {
    const keySystem = 'com.widevine.alpha';
    const defaults = [{ videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }];
    const custom: MediaKeySystemConfiguration[] = [
        { videoCapabilities: [{ contentType: 'video/webm; codecs="vp9"' }] },
        { videoCapabilities: [{ contentType: 'video/mp4; codecs="av01.0.05M.08"' }] },
    ];

    beforeEach(() => {
        mockRequestMediaKeySystemAccess.mockResolvedValue({
            createMediaKeys: async () => ({ getStatusForPolicy: async () => 'usable' }),
        });
    });

    it('passes custom configurations in order for a single version', async () => {
        await checkHdcpVersion({ keySystem, version: '2.2', configurations: custom });
        await checkHdcpVersion({ keySystem, version: '2.2' });

        expect(mockRequestMediaKeySystemAccess).toHaveBeenNthCalledWith(1, keySystem, custom);
        expect(mockRequestMediaKeySystemAccess).toHaveBeenNthCalledWith(2, keySystem, defaults);
    });

    it('passes custom configurations in order for all versions', async () => {
        await checkAllHdcpVersions({ keySystem, configurations: custom });
        await checkAllHdcpVersions({ keySystem });

        expect(mockRequestMediaKeySystemAccess).toHaveBeenNthCalledWith(1, keySystem, custom);
        expect(mockRequestMediaKeySystemAccess).toHaveBeenNthCalledWith(2, keySystem, defaults);
    });
});

describe('checkHdcpVersion', () => {
    beforeEach(() => {
        mockRequestMediaKeySystemAccess.mockClear();
        mockGetStatusForPolicy.mockClear();
    });

    it.each(['', '   '])('rejects a blank version %j before requesting DRM access', async version => {
        await expect(checkHdcpVersion({ keySystem: 'com.widevine.alpha', version }))
            .rejects.toBeInstanceOf(TypeError);
        expect(mockRequestMediaKeySystemAccess).not.toHaveBeenCalled();
    });

    it('should return MediaKeyStatus when successful', async () => {
        const mockMediaKeys = {
            getStatusForPolicy: jest.fn().mockResolvedValue('usable'),
        };
        const mockMediaKeySystemAccess = {
            createMediaKeys: jest.fn().mockResolvedValue(mockMediaKeys),
        };

        mockRequestMediaKeySystemAccess.mockResolvedValue(mockMediaKeySystemAccess);

        const result = await checkHdcpVersion({ keySystem: 'com.widevine.alpha', version: '2.2' });

        expect(result).toBe('usable');
        expect(mockRequestMediaKeySystemAccess).toHaveBeenCalledWith(
            'com.widevine.alpha',
            expect.any(Array)
        );
        expect(mockMediaKeys.getStatusForPolicy).toHaveBeenCalledWith({
            minHdcpVersion: '2.2',
        });
    });
});

describe('checkAllHdcpVersions', () => {
    function mockPolicies(getStatusForPolicy: (policy: MediaKeysPolicy) => Promise<MediaKeyStatus>) {
        mockRequestMediaKeySystemAccess.mockResolvedValue({
            createMediaKeys: async () => ({ getStatusForPolicy }),
        });
    }

    it('keeps other versions in order when individual queries throw or reject', async () => {
        const invalidPolicy = new TypeError('Invalid policy');
        const unsupported = new DOMException('Unsupported version', 'NotSupportedError');
        mockPolicies(({ minHdcpVersion }) => {
            if (minHdcpVersion === '1.4') throw invalidPolicy;
            if (minHdcpVersion === '2.3') return Promise.reject(unsupported);
            return Promise.resolve('usable');
        });

        const result = await checkAllHdcpVersions({ keySystem: 'com.widevine.alpha' });

        expect(result.map(item => item.version)).toEqual(hdcpVersions);
        expect(result[3]).toEqual({ version: '1.3', status: 'usable' });
        expect(result[4]).toStrictEqual({ version: '1.4', error: invalidPolicy });
        expect(result[7]).toEqual({ version: '2.2', status: 'usable' });
        expect(result[8]).toStrictEqual({ version: '2.3', error: unsupported });
        expect(result[8].error).toBe(unsupported);
        expect(getMaxHdcpVersion(result)).toBe('2.2');
        expect(is4KHdcpSupported(result)).toBe(true);
        expect(is8KHdcpSupported(result)).toBe(false);
    });

    it('distinguishes a returned internal-error status from a failed query', async () => {
        const error = new Error('Policy check failed');
        mockPolicies(({ minHdcpVersion }) => minHdcpVersion === '2.2'
            ? Promise.resolve('internal-error')
            : Promise.reject(error));

        const result = await checkAllHdcpVersions({ keySystem: 'com.widevine.alpha' });

        expect(result[7]).toStrictEqual({ version: '2.2', status: 'internal-error' });
        expect(result[8]).toStrictEqual({ version: '2.3', error });
        expect(getMaxHdcpVersion(result)).toBe('');
    });

    it('rejects with the error for the first version even if another query fails sooner', async () => {
        const firstError = new Error('First policy failed');
        mockPolicies(async ({ minHdcpVersion }) => {
            if (minHdcpVersion !== '1.0') throw new Error('Another policy failed');
            await Promise.resolve();
            throw firstError;
        });

        await expect(checkAllHdcpVersions({ keySystem: 'com.widevine.alpha' })).rejects.toBe(firstError);
    });

    it('should return all HDCP versions with their statuses', async () => {
        const mockMediaKeys = {
            getStatusForPolicy: jest.fn()
                .mockResolvedValueOnce('usable')
                .mockResolvedValueOnce('expired')
                .mockResolvedValueOnce('usable')
                .mockResolvedValueOnce('output-restricted')
                .mockResolvedValueOnce('usable')
                .mockResolvedValueOnce('expired')
                .mockResolvedValueOnce('usable')
                .mockResolvedValueOnce('output-restricted')
                .mockResolvedValueOnce('usable'),
        };
        const mockMediaKeySystemAccess = {
            createMediaKeys: jest.fn().mockResolvedValue(mockMediaKeys),
        };

        mockRequestMediaKeySystemAccess.mockResolvedValue(mockMediaKeySystemAccess);

        const result = await checkAllHdcpVersions({ keySystem: 'com.widevine.alpha' });

        expect(result).toHaveLength(hdcpVersions.length);
        expect(result[0]).toEqual({ version: '1.0', status: 'usable' });
        expect(mockMediaKeys.getStatusForPolicy).toHaveBeenCalledTimes(hdcpVersions.length);

        hdcpVersions.forEach(version => {
            expect(mockMediaKeys.getStatusForPolicy).toHaveBeenCalledWith({
                minHdcpVersion: version,
            });
        });
    });
});
