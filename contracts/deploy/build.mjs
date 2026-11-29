// Builds deploy/index.html: a local page that deploys Invoq from a browser wallet,
// so the private key never leaves the wallet.
//   forge build && node deploy/build.mjs && npx serve deploy  (or any static server)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const artifact = JSON.parse(readFileSync(join(here, "..", "out", "Invoq.sol", "Invoq.json"), "utf8"));
const bytecode = artifact.bytecode.object;
if (!/^0x[0-9a-f]+$/i.test(bytecode) || bytecode.length < 1000) throw new Error("Run `forge build` first.");

const html = readFileSync(join(here, "template.html"), "utf8").replace("__BYTECODE__", bytecode);
writeFileSync(join(here, "index.html"), html);
console.log(`deploy/index.html written (${(bytecode.length - 2) / 2} bytes of bytecode)`);
