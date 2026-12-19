/** Reads an environment variable, treating blank or whitespace-only values as unset. */
export function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Non-negative integer from the environment, or the fallback if unset/invalid. */
export function envInt(name: string, fallback: number): number {
  const value = envValue(name);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}
