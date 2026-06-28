import { describe, expect, it } from 'vitest';

import {
    getPostCreateAccountRoute,
    shouldShowTerminalSetupScreen,
} from './postCreateAccountNavigation';

describe('post-create account navigation', () => {
    it('opens terminal setup after creating an account on mobile', () => {
        expect(getPostCreateAccountRoute('ios')).toBe('/terminal/connect');
        expect(getPostCreateAccountRoute('android')).toBe('/terminal/connect');
    });

    it('does not redirect desktop and web account creation into mobile scanner setup', () => {
        expect(getPostCreateAccountRoute('web')).toBeNull();
        expect(getPostCreateAccountRoute('macos')).toBeNull();
        expect(getPostCreateAccountRoute('windows')).toBeNull();
    });

    it('uses the terminal setup screen only where the native scanner can run', () => {
        expect(shouldShowTerminalSetupScreen('ios')).toBe(true);
        expect(shouldShowTerminalSetupScreen('android')).toBe(true);
        expect(shouldShowTerminalSetupScreen('web')).toBe(false);
    });
});
