/** The environment of a process whose home folder is `home`, with none of the Harness's own variables. */
export function homeEnv(home: string, extra: Record<string, string> = {}): Record<string, string | undefined> {
  const own = /^(LUCID|SKILLS)_HARNESS_/;
  return { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !own.test(k))), HOME: home, USERPROFILE: home, ...extra };
}
