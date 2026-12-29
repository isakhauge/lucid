// Loaded before every test file (bunfig.toml).
//
// For some seconds at a time, GitHub's Windows machines start a program up to 6 seconds slower than before. That has hit another
// test each time, also ones that take half a second, so Bun's limit of 5 seconds failed tests in which nothing was wrong. A test that
// hangs still ends. Elsewhere the 5 seconds stay, so that a test that gets slow is noticed there.
import { setDefaultTimeout } from "bun:test";

if (process.platform === "win32") setDefaultTimeout(30_000);
