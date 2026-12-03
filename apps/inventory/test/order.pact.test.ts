import assert from "node:assert/strict";
import { once } from "node:events";
import { resolve } from "node:path";
import { Verifier } from "@pact-foundation/pact";
import { test } from "vitest";
import { createInventoryServer } from "../src/index.js";

test("Inventory satisfies the Order pact", async () => {
  const product = { availableQuantity: 7, unitPriceCents: 2499 };
  const products = new Map<string, typeof product>();
  const host = "127.0.0.1";
  const server = createInventoryServer(products).listen(0, host);

  await once(server, "listening");

  try {
    const address = server.address();
    assert(address && typeof address !== "string");

    await new Verifier({
      providerBaseUrl: `http://${host}:${address.port}`,
      pactUrls: [resolve(import.meta.dirname, "../../order/pacts/Order-Inventory.json")],
      logLevel: "warn",
      stateHandlers: {
        "product sku-123 is in stock": async () => {
          products.set("sku-123", product);
        },
        "product sku-123 does not exist": async () => {
          products.delete("sku-123");
        },
        "product sku-123 has enough stock for a reservation": async () => {
          products.set("sku-123", { ...product, availableQuantity: 3 });
        },
        "product sku-123 has insufficient stock for a reservation": async () => {
          products.set("sku-123", { ...product, availableQuantity: 1 });
        },
      },
    }).verifyProvider();
  } finally {
    await server[Symbol.asyncDispose]();
  }
});
