# Implementation roadmap

This roadmap expands the [project plan](plan.md) into milestones for the Order and Inventory services. The first session ends with a local Pact verification that passes, detects a deliberate compatibility break, and passes again after the fix.

## M1 · Generate the consumer pact locally

1. Set up independent npm projects for `apps/order` and `apps/inventory`, each with its own `package.json`, lockfile, TypeScript configuration and Vitest scripts. Keep HTTP types local to each service.
2. Implement an `InventoryClient` in Order using Node's `fetch`. Inject its base URL so the same client can talk to the Pact mock server in tests and Inventory at runtime.
3. Use Vitest and Pact JS to call `getProduct("sku-123")` against the mock server. Expect `GET /products/sku-123` to return `200` with integer `availableQuantity` and `unitPriceCents` fields. Assert that the client reads both values. Use integer cents throughout Order, Inventory, and their test fixtures, including any replacement price field.
4. Write generated pact JSON to a dedicated directory and add that directory to `.gitignore`. Generate the pacts locally and in CI from the consumer tests.

**Done when** the consumer test passes and produces an Order–Inventory pact from the actual Order client. [Pact JS consumer tests](https://docs.pact.io/implementation_guides/javascript/docs/consumer)

## M2 · Verify the provider locally

1. Implement Inventory's `GET /products/:id` against an in-memory map.
2. Start the real Inventory HTTP server on an ephemeral port in the verification test. Use a provider state handler to seed `sku-123` before the interaction. Point the Pact verifier at the local file from M1 and close the server during test teardown.
3. Verify the baseline, temporarily change `unitPriceCents` to a string, and rerun verification against the same pact file. Restore the integer and rerun verification.

**Done when** the verifier passes, reports a type mismatch at `unitPriceCents` after the change, and passes again after the fix. This is the end of the first session. [Pact JS provider verification](https://docs.pact.io/implementation_guides/javascript/docs/provider)

## Expand the contract scenarios

- Add a missing-product interaction for `GET /products/:id` with a `404` response.
- Implement `POST /reservations` with a successful reservation and a `409` for insufficient stock. Seed fresh inventory for each provider interaction so reservation tests run independently.
- Contract the error status and the error fields Order actually uses. Change a consumed error field and check that verification fails.
- Try adding a response field, removing an unused field, and removing a consumed field. Add an Order requirement for a new field and check that Inventory needs to support it before verification can pass.

**Done when** each experiment produces the compatibility result described in the plan. [Pact matching rules](https://docs.pact.io/getting_started/matching)

## M3–M4 · Publish and verify in CI

- **M3:** Run Pact Broker and PostgreSQL with Docker Compose and persist the Broker database. Give Order its own GitHub Actions workflow to run the consumer tests and publish the pact with the build's Git commit SHA and branch.
- **M4:** Give Inventory its own workflow to retrieve pacts, verify them against Inventory, and publish results with its build's SHA and branch. Start with a manual workflow trigger. Once the round trip works, automate verification when a newly published pact requires it. Verify the pact against the provider commit identified by the trigger.
- Give both workflows access to the same persistent Broker. For a private repository, a dedicated self-hosted runner with access to the Compose network is one option.

**Done when** Order's publication and Inventory's verification result are visible in the Broker under their respective build versions. [Pact Broker versioning](https://docs.pact.io/getting_started/versioning_in_the_pact_broker), [Pact Broker webhooks](https://docs.pact.io/pact_broker/webhooks), [GitHub self-hosted runners](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/add-runners)

### M4 follow-up · Verify feature-branch pacts in provider CI

- Use `consumerVersionSelectors` to verify the latest Order pact on its main branch. Add `deployedOrReleased` once M6 provides deployment records.
- Enable pending pacts with `enablePending` so Inventory CI can publish a failed verification for a pending pact and keep passing when its established contracts still pass. Set `includeWipPactsSince` to discover eligible new pacts outside the configured selectors. Publish Inventory's branch with the verification result so the Broker can calculate pending status.
- Reuse the M8 Order feature-branch pact. Confirm that Inventory CI publishes its failure and stays green, `can-i-deploy` blocks that Order version against the incompatible Inventory version, and a regression against an established pact still fails Inventory CI. [Consumer version selectors](https://docs.pact.io/pact_broker/advanced_topics/consumer_version_selectors), [Pending pacts](https://docs.pact.io/pact_broker/advanced_topics/pending_pacts), [WIP pacts](https://docs.pact.io/pact_broker/advanced_topics/wip_pacts)

## M5–M6 · Gate deployments and record environments

- **M5:** Before creating Broker environments, run `can-i-deploy` with explicit Order and Inventory commit SHAs for each pair. Confirm it allows a verified pair and blocks a pair with a failed verification. Also check the result when verification evidence is missing.
- **M6 · Simulated deployments:** Create `sim-staging` and `sim-production` in the Broker. Seed them with known-good version records and use them for the environment-based gate experiments. In this lab, a simulated deployment updates Broker records only. Label it as simulated in workflow names and logs.
- **Actual deployments:** Reserve `staging` and `production` Broker records for versions that are running in those environments. If actual deployment workflows are added, run `can-i-deploy` for the candidate SHA and target environment before rollout and call `record-deployment` after the rollout completes successfully.

**Done when** the explicit-pair checks run before environment setup, an incompatible candidate leaves the simulated environment's record intact, and a compatible candidate advances it. [Pact deployment checks](https://docs.pact.io/pact_broker/can_i_deploy), [Recording deployments](https://docs.pact.io/pact_broker/recording_deployments_and_releases)

## M7–M9 · Exercise version coexistence and a breaking change

- **M7:** Record different versions in `sim-staging` and `sim-production`. Use the same candidate SHA to demonstrate how the versions recorded in each environment affect the gate.
- **M8:** Publish an Order feature-branch pact that requires a replacement price field. Verify it against the Inventory version recorded in the target environment and confirm the missing field blocks the candidate.
- **M9:** Simulate rolling out Inventory with both price fields, then Order using the replacement. Before removing `unitPriceCents`, check the pact for every consumer version still deployed alongside Inventory across all relevant environments and instances. Keep the old field until all those versions can operate without it, then verify the removal against their pacts. Use simulated records to exercise this check in the lab and actual deployment records for a live rollout.

**Done when** the Broker shows the initial failed verification and a compatible rollout through field removal in both simulated environments, with every consumer version that needed the old field retired before its removal.
