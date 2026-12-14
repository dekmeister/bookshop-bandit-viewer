/** On unless the build setting says otherwise. Shared with vite.config.ts, for the CSP. */
export function lookupEnabled(value: string | undefined): boolean {
  return !/^(off|false|0|no)$/i.test((value ?? '').trim());
}
