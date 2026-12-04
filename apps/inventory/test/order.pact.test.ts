import assert from "node:assert/strict";
import { once } from "node:events";
import { resolve } from "node:path";
import { Verifier } from "@pact-foundation/pact";
import { test } from "vitest";
import { createInventoryServer } from "../src/index.js";

test("Inventory satisfies the Order pact", { timeout: 30_000 }, async () => {
  const pactSource = getPactSource();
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
      ...pactSource,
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

function getPactSource() {
  const orderSha = process.env.PACT_ORDER_SHA;
  if (orderSha === undefined) {
    return {
      pactUrls: [resolve(import.meta.dirname, "../../order/pacts/Order-Inventory.json")],
    };
  }

  assert.match(orderSha, /^[0-9a-f]{40}$/, "PACT_ORDER_SHA must be a full Git commit SHA");
  const brokerUrl = process.env.PACT_BROKER_BASE_URL;
  const providerVersion = process.env.PACT_PROVIDER_SHA;
  const providerVersionBranch = process.env.PACT_PROVIDER_BRANCH;
  assert(brokerUrl, "PACT_BROKER_BASE_URL is required for Broker verification");
  assert(providerVersion, "PACT_PROVIDER_SHA is required for Broker verification");
  assert(providerVersionBranch, "PACT_PROVIDER_BRANCH is required for Broker verification");

  const pactBase = `${brokerUrl.replace(/\/+$/, "")}/pacts/provider/Inventory/consumer/Order`;
  const orderVersionUrl = new URL(`${pactBase}/version/${orderSha}`);
  assert.match(orderVersionUrl.protocol, /^https?:$/, "PACT_BROKER_BASE_URL must use HTTP or HTTPS");
  const webhookUrl = process.env.PACT_WEBHOOK_URL;
  const pactUrl = webhookUrl ? new URL(webhookUrl) : orderVersionUrl;
  const permalinkPrefix = new URL(`${pactBase}/pact-version/`).href;
  assert(
    pactUrl.href === orderVersionUrl.href ||
      (pactUrl.href.startsWith(permalinkPrefix) &&
        /^[0-9a-f]{40}(?:\/metadata\/[a-zA-Z0-9_-]+)?$/.test(pactUrl.href.slice(permalinkPrefix.length))),
    "The webhook URL must identify an Order pact for Inventory on the configured Broker",
  );

  return {
    pactUrls: [pactUrl.href],
    failIfNoPactsFound: true,
    publishVerificationResult: true,
    providerVersion,
    providerVersionBranch,
  };
}
