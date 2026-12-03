import { Matchers } from "@pact-foundation/pact";
import { expect, test } from "vitest";
import { InventoryClient } from "../src/inventory-client.js";
import { createInventoryPact } from "./inventory-pact.js";

test("reads product availability and price from Inventory", async () => {
  const product = { availableQuantity: 3, unitPriceCents: 1599 };
  const pact = createInventoryPact();

  await pact
    .addInteraction()
    .given("product sku-123 is in stock")
    .uponReceiving("a request for product sku-123")
    .withRequest("GET", "/products/sku-123")
    .willRespondWith(200, (response) => {
      response.jsonBody({
        availableQuantity: Matchers.integer(product.availableQuantity),
        unitPriceCents: Matchers.integer(product.unitPriceCents),
      });
    })
    .executeTest(async (mockServer) => {
      const client = new InventoryClient(mockServer.url);
      expect(await client.getProduct("sku-123")).toEqual(product);
    });
});

test("reports a 404 when Inventory cannot find the product", async () => {
  const pact = createInventoryPact();

  await pact
    .addInteraction()
    .given("product sku-123 does not exist")
    .uponReceiving("a request for missing product sku-123")
    .withRequest("GET", "/products/sku-123")
    .willRespondWith(404)
    .executeTest(async (mockServer) => {
      const client = new InventoryClient(mockServer.url);
      await expect(client.getProduct("sku-123")).rejects.toThrow("HTTP 404");
    });
});
