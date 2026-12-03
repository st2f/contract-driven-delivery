# Contract-driven delivery

A Pact lab with two independent TypeScript services, Order and Inventory. See the [roadmap](specs/roadmap.md) for the implementation milestones.

Requires Node.js 24 and npm. Run these commands from the repository root. Replace `apps/order` with `apps/inventory` for Inventory.

```sh
npm --prefix apps/order ci
npm --prefix apps/order run typecheck
npm --prefix apps/order test

npm --prefix apps/inventory ci
npm --prefix apps/inventory run typecheck
npm --prefix apps/inventory test
```

Both projects are scaffolded. Vitest will report that no test files were found until the first tests are added.
