import { spawnSync } from 'node:child_process';

export type LocalIosMode = 'run' | 'metro';

type Env = Record<string, string | undefined>;

export interface LocalIosCommand {
    command: 'expo';
    args: string[];
}

export function resolveExpoPort(env: Env = process.env): string {
    const rawPort = env.EXPO_PORT?.trim();
    if (!rawPort) {
        return '8081';
    }

    const port = Number(rawPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`EXPO_PORT must be a valid TCP port, got "${rawPort}"`);
    }

    return String(port);
}

export function buildLocalIosCommand(input: {
    mode: LocalIosMode;
    env?: Env;
    extraArgs?: string[];
}): LocalIosCommand {
    const port = resolveExpoPort(input.env);
    const extraArgs = input.extraArgs ?? [];

    if (input.mode === 'metro') {
        return {
            command: 'expo',
            args: ['start', '--dev-client', '--ios', '--port', port, ...extraArgs],
        };
    }

    return {
        command: 'expo',
        args: ['run:ios', '--port', port, ...extraArgs],
    };
}

export function normalizeCliExtraArgs(args: string[]): string[] {
    let firstExpoArgIndex = 0;
    while (args[firstExpoArgIndex] === '--') {
        firstExpoArgIndex += 1;
    }
    return args.slice(firstExpoArgIndex);
}

function printUsage(): void {
    console.error(`Usage: tsx sources/scripts/localIos.ts <run|metro> [expo args...]

Modes:
  run    Build/install the development app on an iOS simulator.
  metro  Start Metro and open the installed development client.
`);
}

function main(argv: string[]): number {
    const [mode, ...rawExtraArgs] = argv;
    const extraArgs = normalizeCliExtraArgs(rawExtraArgs);
    if (mode === '--help' || mode === '-h') {
        printUsage();
        return 0;
    }

    if (mode !== 'run' && mode !== 'metro') {
        printUsage();
        return 1;
    }

    const command = buildLocalIosCommand({ mode, extraArgs });
    const result = spawnSync(command.command, command.args, {
        stdio: 'inherit',
        env: process.env,
    });
    if (result.error) {
        console.error(result.error.message);
    }

    return result.status ?? 1;
}

if (process.argv[1]?.endsWith('localIos.ts') || process.argv[1]?.endsWith('localIos.js')) {
    process.exit(main(process.argv.slice(2)));
}
