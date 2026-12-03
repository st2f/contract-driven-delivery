# Contract-Driven Delivery

Exploring consumer-driven contract testing with Pact, Node.js, TypeScript, and Vitest.

The project demonstrates how independently evolving services can maintain API compatibility through automated contract verification, CI/CD integration, and compatibility-based deployment gates.

Two services, Order and Inventory, provide a minimal business context for experimenting with Pact Broker, service versioning, breaking changes, and coordinated API evolution.

## Quick start

```sh
npm --prefix apps/order ci
npm --prefix apps/order run typecheck
npm --prefix apps/order test

npm --prefix apps/inventory ci
npm --prefix apps/inventory run typecheck
npm --prefix apps/inventory start
npm --prefix apps/inventory test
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

## Provider

Generate the pact with Order's test, then verify it against Inventory.

```sh
npm --prefix apps/order test
npm --prefix apps/inventory test
```

The provider test does three things:

### 1. Starts the actual provider

```ts
const server = createInventoryServer(products).listen(0, host);
```

Inventory runs on an ephemeral port with an in-memory product store.

### 2. Defines the provider state

```ts
stateHandlers: {
  "product sku-123 is in stock": async () => {
    products.set("sku-123", product);
  },
},
```

Pact invokes the state handler before verifying the corresponding interaction, ensuring the required test data exists.

### 3. Verifies the contract

```ts
await new Verifier({
  providerBaseUrl: `http://${host}:${address.port}`,
  pactUrls: [
    resolve(import.meta.dirname, "../../order/pacts/Order-Inventory.json"),
  ],
  // ...
}).verifyProvider();
```

Pact replays the consumer’s expected request against the actual Inventory server and verifies that:

- The response status matches.
- The expected headers match.
- The response body satisfies the contract’s matching rules.

The test fails if the provider does not satisfy the contract.

The server is stopped in a finally block, regardless of the verification result.

## Compatibility experiments

These are the observed results from local Pact verification. The provider-only experiments reused the same pact for the baseline and the changed response. The revised Order client generated a new pact when it started requiring `currency`.

| Change under test | Verification result |
| --- | --- |
| Inventory adds `currency` to the product response | Pass |
| Inventory removes `currency` while Order ignores it | Pass |
| Inventory removes the consumed `unitPriceCents` field | Fail on the missing field |
| Inventory returns `unitPriceCents` as a string | Fail on the integer matcher |
| Inventory renames `INSUFFICIENT_STOCK` in the `409` response | Fail on the error code |
| Order requires `currency` | Fail against the old Inventory and pass once Inventory returns it |
