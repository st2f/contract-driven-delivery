# Contract-Driven Delivery

Exploring consumer-driven contract testing with Pact, Node.js, TypeScript, and Vitest.

The project demonstrates how independently evolving services can maintain API compatibility through automated contract verification, CI/CD integration, and compatibility-based deployment gates.

Two services, Order and Inventory, provide a minimal business context for experimenting with Pact Broker, service versioning, breaking changes, and coordinated API evolution.

```sh
npm --prefix apps/order ci
npm --prefix apps/order run typecheck
npm --prefix apps/order test

npm --prefix apps/inventory ci
npm --prefix apps/inventory run typecheck
npm --prefix apps/inventory start
```

While Inventory is running, try this in another terminal.

```sh
curl -fsS http://127.0.0.1:3000/products/sku-123
```

## Consumer

The consumer test does three things:

### 1. Defines the expected interaction

```ts
.given("product sku-123 is in stock")
.uponReceiving("a request for product sku-123")
.withRequest("GET", "/products/sku-123")
.willRespondWith(200, ...)
```

This declares what Order expects from Inventory.

### 2. Tests the actual consumer

```ts
.executeTest(async (mockServer) => {
  const client = new InventoryClient(mockServer.url);
  expect(await client.getProduct("sku-123")).toEqual(product);
});
```

Pact starts a mock HTTP server. This verifies that:

- Consumer sends the expected HTTP request.
- Consumer correctly handles the expected response.
- The declared interaction actually occurs.

### 3. Generates the contract

After successful execution, Pact writes the contract to `apps/order/pacts/Order-Inventory.json`. This contract becomes the input for provider verification.

## Producer

to do
