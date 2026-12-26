# How the paid Evals run

If the user says yes, run `bun run harness eval <name> --paid` and read the Verdict. If the Verdict is `confirmed`, find the fix that caused the drop, change it, and run the paid Evals again. An edit that you keep for its score needs a fresh run, after a new estimate and a new yes, and only that run counts: the best of a few runs is often luck. Log every attempt with its edit, its judged mean and its Verdict, also the ones you dropped.
