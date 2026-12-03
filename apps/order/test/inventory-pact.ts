import { resolve } from "node:path";
import { Pact, SpecificationVersion } from "@pact-foundation/pact";

export function createInventoryPact(): Pact {
  return new Pact({
    consumer: "Order",
    provider: "Inventory",
    dir: resolve(import.meta.dirname, "../pacts"),
    logLevel: "warn",
    spec: SpecificationVersion.SPECIFICATION_VERSION_V4,
  });
}
