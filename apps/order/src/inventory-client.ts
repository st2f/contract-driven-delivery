export interface ProductAvailability {
  availableQuantity: number;
  unitPriceCents: number;
}

export class InsufficientStockError extends Error {
  constructor() {
    super("Inventory has insufficient stock (HTTP 409)");
    this.name = "InsufficientStockError";
  }
}

export class InventoryClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async getProduct(id: string): Promise<ProductAvailability> {
    const url = new URL(`/products/${encodeURIComponent(id)}`, this.baseUrl);
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Inventory product lookup failed with HTTP ${response.status}`);
    }

    const product: unknown = await response.json();

    if (
      typeof product !== "object" ||
      product === null ||
      !("availableQuantity" in product) ||
      !("unitPriceCents" in product)
    ) {
      throw new Error("Inventory product response is missing availability or price");
    }

    const { availableQuantity, unitPriceCents } = product;

    if (
      typeof availableQuantity !== "number" ||
      !Number.isSafeInteger(availableQuantity) ||
      typeof unitPriceCents !== "number" ||
      !Number.isSafeInteger(unitPriceCents)
    ) {
      throw new Error("Inventory product availability and price must be integers");
    }

    return { availableQuantity, unitPriceCents };
  }

  async reserveStock(productId: string, quantity: number): Promise<void> {
    const url = new URL("/reservations", this.baseUrl);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity }),
    });

    if (response.status === 409) {
      const error: unknown = await response.json().catch(() => undefined);
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "INSUFFICIENT_STOCK"
      ) {
        throw new InsufficientStockError();
      }
    }

    if (!response.ok) {
      throw new Error(`Inventory stock reservation failed with HTTP ${response.status}`);
    }
  }
}
