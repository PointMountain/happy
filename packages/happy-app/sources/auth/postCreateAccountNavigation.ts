export const POST_CREATE_ACCOUNT_TERMINAL_ROUTE = '/terminal/connect' as const;

export function shouldShowTerminalSetupScreen(platform: string): boolean {
    return platform === 'ios' || platform === 'android';
}

export function getPostCreateAccountRoute(platform: string): typeof POST_CREATE_ACCOUNT_TERMINAL_ROUTE | null {
    return shouldShowTerminalSetupScreen(platform) ? POST_CREATE_ACCOUNT_TERMINAL_ROUTE : null;
}
