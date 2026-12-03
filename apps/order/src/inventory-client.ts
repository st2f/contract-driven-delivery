export interface ProductAvailability {
  availableQuantity: number;
  unitPriceCents: number;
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
}
