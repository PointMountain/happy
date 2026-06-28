import { describe, expect, it } from 'vitest';
import { buildLocalIosCommand, normalizeCliExtraArgs, resolveExpoPort } from './localIos';

describe('resolveExpoPort', () => {
    it('uses Expo default port when EXPO_PORT is absent', () => {
        expect(resolveExpoPort({})).toBe('8081');
    });

    it('uses EXPO_PORT when provided', () => {
        expect(resolveExpoPort({ EXPO_PORT: '19001' })).toBe('19001');
    });

    it('rejects invalid EXPO_PORT values', () => {
        expect(() => resolveExpoPort({ EXPO_PORT: 'nope' })).toThrow('EXPO_PORT must be a valid TCP port');
        expect(() => resolveExpoPort({ EXPO_PORT: '70000' })).toThrow('EXPO_PORT must be a valid TCP port');
    });
});

describe('buildLocalIosCommand', () => {
    it('builds the native run command with the configured port', () => {
        expect(buildLocalIosCommand({
            mode: 'run',
            env: { EXPO_PORT: '19001' },
        })).toEqual({
            command: 'expo',
            args: ['run:ios', '--port', '19001'],
        });
    });

    it('builds the dev-client Metro command with the configured port', () => {
        expect(buildLocalIosCommand({
            mode: 'metro',
            env: { EXPO_PORT: '19001' },
        })).toEqual({
            command: 'expo',
            args: ['start', '--dev-client', '--ios', '--port', '19001'],
        });
    });

    it('preserves extra Expo arguments after generated defaults', () => {
        expect(buildLocalIosCommand({
            mode: 'run',
            env: {},
            extraArgs: ['--device', 'iPhone 16 Pro'],
        })).toEqual({
            command: 'expo',
            args: ['run:ios', '--port', '8081', '--device', 'iPhone 16 Pro'],
        });
    });
});

describe('normalizeCliExtraArgs', () => {
    it('removes the pnpm argument separator when present', () => {
        expect(normalizeCliExtraArgs(['--', '--device', 'iPhone 16 Pro'])).toEqual(['--device', 'iPhone 16 Pro']);
    });

    it('removes nested pnpm argument separators', () => {
        expect(normalizeCliExtraArgs(['--', '--', '--device', 'iPhone 16 Pro'])).toEqual(['--device', 'iPhone 16 Pro']);
    });

    it('leaves direct extra args unchanged', () => {
        expect(normalizeCliExtraArgs(['--device', 'iPhone 16 Pro'])).toEqual(['--device', 'iPhone 16 Pro']);
    });
});
