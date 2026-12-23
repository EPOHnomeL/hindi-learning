// Reading the command line, for every script here. Pure and apart from _env.ts,
// which loads .env files the moment it is imported, so these rules can be tested.
// `argv` is process.argv unless a test passes its own.

// The value after `name` ("--lang"), or undefined when the flag is absent, comes
// last, or is followed by another flag.
export function flag(name: string, argv: string[] = process.argv): string | undefined {
  const i = argv.indexOf(name);
  const value = i >= 0 ? argv[i + 1] : undefined;
  return value && !value.startsWith("--") ? value : undefined;
}

// The arguments left once `--prod`, and each of `valueFlags` with its value, are
// taken out. Taken out by position, so a positional that happens to read the same
// as a flag's value survives. Any other `--word` is left in, for the script's own
// usage check to trip over.
export function positionals(valueFlags: string[] = [], argv: string[] = process.argv): string[] {
  const out: string[] = [];
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--prod") continue;
    if (!valueFlags.includes(arg)) out.push(arg);
    else if (argv[i + 1] !== undefined && !argv[i + 1]!.startsWith("--")) i++;
  }
  return out;
}
