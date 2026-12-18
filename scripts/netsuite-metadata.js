import { metadataCatalog } from "../lib/netsuite.js";
import { getConfig } from "../lib/config.js";

try {
  const config = getConfig();
  if (config.mode !== "live") throw new Error("Set NETSUITE_MODE=live to discover sandbox metadata.");
  const types = process.argv[2] || "customer,lead,opportunity";
  const metadata = await metadataCatalog(types);
  process.stdout.write(`${JSON.stringify(metadata, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`Metadata discovery failed: ${error.message}\n`);
  process.exitCode = 1;
}
