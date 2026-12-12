const express = require("express");
const path = require("path");
const { spawn } = require("child_process");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const COBOL_PROGRAM = path.join(__dirname, "..", "cobol", "shopping");

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "..", "frontend")));

const products = [
  {
    id: 1, name: "Velocity Red", category: "Running",
    priceCents: 649900, stock: 8,
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: 2, name: "Cloud Runner", category: "Everyday",
    priceCents: 529900, stock: 5,
    image: "https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: 3, name: "Street Classic", category: "Lifestyle",
    priceCents: 459900, stock: 10,
    image: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: 4, name: "Court Low", category: "Court",
    priceCents: 389900, stock: 6,
    image: "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=800&q=80"
  }
];

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "SOLEHUB API", cobolProgram: "GnuCOBOL" });
});

app.get("/api/products", (_req, res) => {
  res.json(products);
});

function runCobol(items) {
  return new Promise((resolve, reject) => {
    const process = spawn(COBOL_PROGRAM, [], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";

    process.stdout.setEncoding("utf8");
    process.stderr.setEncoding("utf8");
    process.stdout.on("data", chunk => stdout += chunk);
    process.stderr.on("data", chunk => stderr += chunk);
    process.on("error", error => {
      reject(new Error(`Could not start COBOL program. Compile it first. Details: ${error.message}`));
    });
    process.on("close", code => {
      if (code !== 0) return reject(new Error(stderr || `COBOL exited with code ${code}`));
      resolve(stdout.trim().split(/\r?\n/).filter(Boolean));
    });

    // This plain-text protocol is deliberately simple for COBOL to read:
    // one "productId quantity" line per item, followed by END.
    const input = items.map(item => `${item.productId} ${item.quantity}`).join("\n") + "\nEND\n";
    process.stdin.end(input);
  });
}

app.post("/api/checkout", async (req, res) => {
  try {
    const items = req.body && req.body.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
      return res.status(400).json({ error: "Submit between 1 and 20 order items." });
    }

    // Basic API shape validation. COBOL performs the business validation too.
    for (const item of items) {
      if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity)) {
        return res.status(400).json({ error: "Product IDs and quantities must be whole numbers." });
      }
    }

    const outputLines = await runCobol(items);
    const errorLine = outputLines.find(line => line.startsWith("ERROR|"));
    if (errorLine) return res.status(400).json({ error: errorLine.split("|").slice(1).join("|") });

    const itemLines = outputLines.filter(line => line.startsWith("ITEM|"));
    const totalLine = outputLines.find(line => line.startsWith("TOTAL|"));
    if (!totalLine || itemLines.length !== items.length) {
      throw new Error("Unexpected response from COBOL order processor.");
    }

    const calculatedItems = itemLines.map(line => {
      const [, id, quantity, unitPriceCents, subtotalCents, remainingStock] = line.split("|");
      const product = products.find(p => p.id === Number(id));
      if (!product) throw new Error("COBOL returned an unknown product.");
      return {
        productId: Number(id),
        name: product.name,
        quantity: Number(quantity),
        unitPriceCents: Number(unitPriceCents),
        subtotalCents: Number(subtotalCents),
        remainingStock: Number(remainingStock)
      };
    });

    res.json({
      success: true,
      orderId: crypto.randomUUID(),
      items: calculatedItems,
      totalCents: Number(totalLine.split("|")[1]),
      calculatedBy: "GnuCOBOL"
    });
  } catch (error) {
    console.error("Checkout error:", error);
    res.status(500).json({ error: error.message || "Internal server error." });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`SOLEHUB is running at http://localhost:${PORT}`);
});
