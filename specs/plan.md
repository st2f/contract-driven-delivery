# contract-driven-delivery

Descriptive, portfolio-friendly, and leaves room for experimentation beyond REST later.

## 1. Minimal architecture

- Consumer: Order service (Node.js/TypeScript)
- Provider: Inventory service (Node.js/TypeScript)
- Pact Broker: Docker Compose + PostgreSQL
- CI/CD: GitHub Actions
- Test runner: Vitest

Start with two independent applications in one repository, with independent CI workflows and versioning. You can split them into separate repositories later.

## 2. API contract

Keep the business logic minimal.

Endpoint Purpose

- GET /products/:id Retrieve product availability and price
- POST /reservations Reserve stock

## 3. Interesting test scenarios

- Scenario Expected compatibility
- Provider adds a response field Compatible
- Provider removes a consumed field Incompatible
- Provider changes a field type Incompatible
- Provider removes an unused field Compatible
- Consumer requires a new field Incompatible until provider supports it
- Product does not exist Expected 404
- Insufficient stock Expected 409
- Provider changes error response structure Incompatible if consumed

Use provider states to establish available stock, missing products and insufficient stock.

## 4. CI/CD experiments

This is where the project becomes particularly interesting from a Quality Engineering and DevOps perspective.

Milestone Experiment

- M1 Consumer generates contract locally
- M2 Provider verifies contract locally
- M3 Consumer CI publishes contract to Broker
- M4 Provider CI retrieves and verifies contracts
- M5 can-i-deploy blocks incompatible releases
- M6 Record deployments to staging and production
- M7 Multiple consumer and provider versions coexist
- M8 Feature branch introduces a breaking change
- M9 Coordinate a breaking change without downtime

## 5. First session

Only aim for:

- One consumer
- One provider
- One GET endpoint
- One successful contract verification
- One intentional breaking change detected

No database for the applications, no authentication, no DDD, no cloud infrastructure.

The subject of the lab is compatibility management, not application development.

Reference: [⁠Pact JS documentation](https://docs.pact.io/implementation_guides/javascript/docs/consumer)
