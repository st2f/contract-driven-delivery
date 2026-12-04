[![Consumer test](https://github.com/st2f/contract-driven-delivery/actions/workflows/consumer-test.yml/badge.svg)](https://github.com/st2f/contract-driven-delivery/actions/workflows/consumer-test.yml) [![Verify Inventory against the Pact Broker](https://github.com/st2f/contract-driven-delivery/actions/workflows/provider-broker-verification.yml/badge.svg)](https://github.com/st2f/contract-driven-delivery/actions/workflows/provider-broker-verification.yml) [![Order/Inventory Pact Status](https://pact.type-in.eu/pacts/provider/Inventory/consumer/Order/latest/badge.svg)](https://pact.type-in.eu)

# Contract-Driven Delivery

Exploring consumer-driven contract testing with Pact, Node.js, TypeScript, and Vitest.

The project demonstrates how independently evolving services can maintain API compatibility through automated contract verification, CI/CD integration, and compatibility-based deployment gates.

Two services, Order and Inventory, provide a minimal business context for experimenting with Pact Broker, service versioning, breaking changes, and coordinated API evolution.

## Contents

[Quick start](#quick-start) · [Consumer](#consumer) · [Provider](#provider) · [Compatibility experiments](#compatibility-experiments) · [Pact Broker](#pact-broker) · [Broker webhook](#broker-webhook)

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

The server is stopped in a `finally` block, regardless of the verification result.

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

## Pact Broker

The Broker decouples contract generation from provider verification. Order and Inventory can evolve independently without sharing files or coordinating builds.

### 1. Start the Broker

Start the Pact Broker with PostgreSQL. For a hosted Broker, see the [Pact Broker installation guide](docs/pact-broker-installation.md).

```bash
docker compose up -d --wait
```

### 2. Generate and publish the contract

```bash
npm --prefix apps/order test
PACT_BROKER_BASE_URL=http://127.0.0.1:9292 npm --prefix apps/order run pact:publish -- \
  --consumer-app-version "$(git rev-parse HEAD)" \
  --branch "$(git branch --show-current)"
```

Each publication associates the contract with:

- Consumer: Order.
- Provider: Inventory.
- Version: Git commit SHA.
- Branch: Git branch name.

The Broker maintains contract history across consumer versions and branches.

### 3. Retrieve the contract

Contracts can be inspected through the Broker UI or retrieved through its API.

```bash
curl -fsS "http://127.0.0.1:9292/pacts/provider/Inventory/consumer/Order/version/$(git rev-parse HEAD)"
```

### 4. Automate publication

The [consumer workflow](./.github/workflows/consumer-test.yml) publishes contracts after successful tests on pushes to main and only when `PACT_BROKER_BASE_URL` is set.

GitHub Actions configuration:

| Name                   | Type     | Purpose                 |
| ---------------------- | -------- | ----------------------- |
| `PACT_BROKER_BASE_URL` | Variable | Broker endpoint         |
| `PACT_BROKER_USERNAME` | Secret   | Optional authentication |
| `PACT_BROKER_PASSWORD` | Secret   | Optional authentication |

The Broker must be reachable from the GitHub-hosted runner.

## Broker webhook

The webhook is an HTTP POST from Pact Broker to GitHub Actions. It tells GitHub which Order contract to verify and exactly which Inventory commit to run it against.

### 1. Register the provider version

Run the [Inventory verification workflow](.github/workflows/provider-broker-verification.yml) manually to publish an initial verification result and register the Inventory version with the Broker.

### 2. Configure the webhook

Configure a Broker webhook for the `contract_requiring_verification_published` event to trigger the Inventory workflow through GitHub's workflow dispatch API.

Authentication requires a fine-grained GitHub token with **Actions: Read and write** permission on the target repository.

### 3. Verify the contract

The webhook provides the workflow with:

- Pact URL.
- Consumer version (Order commit SHA).
- Provider version (Inventory commit SHA).
- Provider branch.

The workflow checks out the specified Inventory version, verifies the contract and publishes the verification result to the Broker.

This ensures that verification results represent compatibility between specific application versions, rather than whichever versions happen to be latest when CI runs.

References: [Pact Broker webhooks](https://docs.pact.io/pact_broker/webhooks) · [GitHub workflow dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
