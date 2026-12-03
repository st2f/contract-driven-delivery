import assert from "node:assert/strict";
import { once } from "node:events";
import { expect, test } from "vitest";
import { createInventoryServer } from "../src/index.js";

test("competing reservations do not oversell stock", async ({ onTestFinished }) => {
  const products = new Map([
    ["sku-123", { availableQuantity: 3, unitPriceCents: 1599 }],
  ]);
  const host = "127.0.0.1";
  const server = createInventoryServer(products).listen(0, host);
  onTestFinished(() => server[Symbol.asyncDispose]());
  await once(server, "listening");

  const address = server.address();
  assert(address && typeof address !== "string");
  const baseUrl = `http://${host}:${address.port}`;
  const request = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "sku-123", quantity: 2 }),
  };

  const responses = await Promise.all([
    fetch(`${baseUrl}/reservations`, request),
    fetch(`${baseUrl}/reservations`, request),
  ]);
  expect(responses.map(({ status }) => status).sort()).toEqual([204, 409]);

  const product = await fetch(`${baseUrl}/products/sku-123`);
  expect(await product.json()).toMatchObject({ availableQuantity: 1, unitPriceCents: 1599 });
});
