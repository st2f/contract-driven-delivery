import { createServer } from "node:http";

interface ProductAvailability {
  availableQuantity: number;
  unitPriceCents: number;
}

export function createInventoryServer(
  products: ReadonlyMap<string, ProductAvailability>,
) {
  return createServer((request, response) => {
    const path = request.url?.split("?", 1)[0] ?? "";
    const encodedId = /^\/products\/([^/]+)$/.exec(path)?.[1];

    if (!encodedId) {
      response.writeHead(404).end();
      return;
    }

    if (request.method !== "GET") {
      response.writeHead(405, { Allow: "GET" }).end();
      return;
    }

    let id: string;
    try {
      id = decodeURIComponent(encodedId);
    } catch {
      response.writeHead(400).end();
      return;
    }

    const product = products.get(id);
    if (!product) {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(product));
  });
}

if (import.meta.main) {
  const products = new Map([
    ["sku-123", { availableQuantity: 3, unitPriceCents: 1599 }],
  ]);
  const host = "127.0.0.1";
  const port = 3000;

  createInventoryServer(products).listen(port, host, () => {
    console.log(`Inventory listening at http://${host}:${port}`);
  });
}
