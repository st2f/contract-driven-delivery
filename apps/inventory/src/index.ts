import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { json } from "node:stream/consumers";

interface ProductAvailability {
  availableQuantity: number;
  unitPriceCents: number;
}

export function createInventoryServer(
  products: Map<string, ProductAvailability>,
) {
  return createServer(async (request, response) => {
    const path = request.url?.split("?", 1)[0] ?? "";
    if (path === "/reservations") {
      if (request.method !== "POST") {
        response.writeHead(405, { Allow: "POST" }).end();
        return;
      }

      await reserveStock(request, response, products);
      return;
    }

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

async function reserveStock(
  request: IncomingMessage,
  response: ServerResponse,
  products: Map<string, ProductAvailability>,
) {
  let reservation: unknown;
  try {
    reservation = await json(request);
  } catch {
    response.writeHead(400).end();
    return;
  }

  if (
    typeof reservation !== "object" ||
    reservation === null ||
    !("productId" in reservation) ||
    !("quantity" in reservation)
  ) {
    response.writeHead(400).end();
    return;
  }

  const { productId, quantity } = reservation;
  if (
    typeof productId !== "string" ||
    productId.length === 0 ||
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    response.writeHead(400).end();
    return;
  }

  const product = products.get(productId);
  if (!product) {
    response.writeHead(404).end();
    return;
  }

  if (quantity > product.availableQuantity) {
    response.writeHead(409, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ code: "INSUFFICIENT_STOCK" }));
    return;
  }

  products.set(productId, { ...product, availableQuantity: product.availableQuantity - quantity });
  response.writeHead(204).end();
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
