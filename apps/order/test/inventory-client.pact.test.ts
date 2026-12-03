import { Matchers } from "@pact-foundation/pact";
import { expect, test } from "vitest";
import { InsufficientStockError, InventoryClient } from "../src/inventory-client.js";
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

test("reserves stock when Inventory has enough units", async () => {
  const pact = createInventoryPact();
  const reservation = { productId: "sku-123", quantity: 2 };

  await pact
    .addInteraction()
    .given("product sku-123 has enough stock for a reservation")
    .uponReceiving("a request to reserve available stock")
    .withRequest("POST", "/reservations", (request) => {
      request.jsonBody(reservation);
    })
    .willRespondWith(204)
    .executeTest(async (mockServer) => {
      const client = new InventoryClient(mockServer.url);
      await expect(client.reserveStock(reservation.productId, reservation.quantity))
        .resolves.toBeUndefined();
    });
});

test("reports insufficient stock when Inventory returns its error code", async () => {
  const pact = createInventoryPact();
  const reservation = { productId: "sku-123", quantity: 2 };

  await pact
    .addInteraction()
    .given("product sku-123 has insufficient stock for a reservation")
    .uponReceiving("a request to reserve more stock than is available")
    .withRequest("POST", "/reservations", (request) => {
      request.jsonBody(reservation);
    })
    .willRespondWith(409, (response) => {
      response.jsonBody({ code: "INSUFFICIENT_STOCK" });
    })
    .executeTest(async (mockServer) => {
      const client = new InventoryClient(mockServer.url);
      await expect(client.reserveStock(reservation.productId, reservation.quantity))
        .rejects.toBeInstanceOf(InsufficientStockError);
    });
});
