#!/usr/bin/env node
// The `zyxd` command's entry. Everything else is in cli.ts, so tests can import it without running it.
import { main } from "./cli.js";

process.exitCode = await main(process.argv.slice(2));
