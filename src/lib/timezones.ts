export function listTimezones(): string[] {
  return Intl.supportedValuesOf("timeZone");
}

export function isValidTimezone(value: string): boolean {
  return listTimezones().includes(value);
}
