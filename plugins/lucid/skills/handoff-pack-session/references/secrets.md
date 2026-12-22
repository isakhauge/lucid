<!-- generated-from: shared/references/secrets.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Secrets and personal data

A secret is anything that opens something: a password, a key, a token, a certificate, a connection string. Personal data is anything that points to a person, such as a name with an address, an email or a phone number. This rule holds for every file, commit, pull request, issue and reply.

1. Look before you write, save, post or show: in text you wrote, and in output, logs and diffs that you quote.
2. Put `<REDACTED>` in the place of a secret. Name a person by role.
3. Name a secret by what it opens, such as "the staging key", and never by its value, not even in part, also when you warn about it.
4. When you find a secret where others can read it, such as in git's history, tell the user that it must be replaced. Removing the text does not make it safe again.
5. When in doubt, leave it out, and tell the user what you left out.
