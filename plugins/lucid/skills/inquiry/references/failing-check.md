# The failing check

One command that tells, in seconds, whether the bug is there. With it, finding the cause is a search. Without it, every theory is a guess.

## What makes it good

- **Exact**: it goes _red_ on the symptom the user described, not on another failure nearby.
- **Stable**: it gives the same answer on every run. Fix the time, the random seed, the files and the network where they matter.
- **Fast**: seconds. Skip the setup that the symptom does not need.
- **Unattended**: the agent can run it without a person.

## Ways to build one

Try them in this order, and take the first that reaches the bug:

1. A test at the place where the bug shows, run from a temporary file or inline.
2. A request to a running server, such as `curl`, with a check on the response.
3. The program's own command with a fixed input, compared with the output it should give.
4. A headless browser that does the steps and checks the page, the console or the network.
5. A recorded request, event or payload, played back through the code.
6. A small script that calls only the part under suspicion.
7. Many generated inputs, when the output is wrong only sometimes.
8. The same input through two versions or two settings, with their outputs compared. With such a check, [git](../../git/SKILL.md) can find the commit that broke it.

## A bug that comes and goes

Raise how often it fails until you can work with it: repeat the trigger many times, run it in parallel, add load, or widen the timing gap with a delay. State the rate, such as "fails 31 of 50 runs", and judge each hypothesis by how the rate changes.

## A slow program

Measure before you read. Record a baseline with a timer, a profiler or a query plan, and state it as a number with its unit. The check fails when the number is above the limit the user expects. Then halve the work or the history until the slow part is found. Logging often changes the timing, so prefer a profiler.

## No check is possible

Stop and say so. List what you tried, and ask the user for one of these:

- access to a place where the bug happens;
- a recording of it, such as a log, a network trace or a crash dump, with its secrets removed;
- agreement to add temporary logging where it happens.

Go on to hypotheses only with evidence that can prove one of them wrong.
