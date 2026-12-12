# SOLEHUB — Online Sneaker Store

SOLEHUB is a learning project demonstrating a shopping frontend, a Node.js API, and a real GnuCOBOL program that performs order calculations and stock validation.

## Technology
- HTML, CSS, JavaScript — user interface
- Node.js and Express — REST API
- GnuCOBOL — product validation, stock checks, subtotals, and order total

## How the application works
1. The browser requests the product catalog from `GET /api/products`.
2. The customer adds products and quantities to the cart.
3. The browser sends the order to `POST /api/checkout`.
4. Express starts the compiled COBOL program and passes each product ID and quantity through standard input.
5. COBOL validates each product and quantity, calculates each subtotal and the grand total, then prints a structured response.
6. Express reads the COBOL output and returns the result as JSON to the browser.

**COBOL is responsible for the authoritative checkout calculations.** The frontend's displayed cart estimate is only a preview.

## Run in GitHub Codespaces

Open a terminal at the repository root.

### 1. Install GnuCOBOL and Node.js dependencies

```bash
sudo apt-get update
sudo apt-get install -y gnucobol
cd backend
npm install
cd ..
```

### 2. Compile the COBOL program

```bash
cobc -x -free -o cobol/shopping cobol/shopping.cob
```

### 3. Start the web server

```bash
cd backend
npm start
```

Codespaces should offer to open port **3000**. If it does not, open the Ports tab and open port 3000 in your browser.

## Test the API

In a second terminal, test the product list:

```bash
curl http://localhost:3000/api/products
```

Test a successful order:

```bash
curl -X POST http://localhost:3000/api/checkout \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":1,"quantity":2},{"productId":3,"quantity":1}]}'
```

Test stock validation (product 1 has 8 pairs):

```bash
curl -X POST http://localhost:3000/api/checkout \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":1,"quantity":99}]}'
```

The last request should return an error from COBOL.

## Product IDs and COBOL inventory

| ID | Product | Unit price | Stock |
|---:|---|---:|---:|
| 1 | Velocity Red | ₱6,499.00 | 8 |
| 2 | Cloud Runner | ₱5,299.00 | 5 |
| 3 | Street Classic | ₱4,599.00 | 10 |
| 4 | Court Low | ₱3,899.00 | 6 |

Prices are stored as integer centavos in COBOL to avoid floating-point rounding errors.

## Important project limitation

This is a classroom demonstration. Inventory values are currently stored in the COBOL source and reset to their starting values on every checkout because the COBOL executable is started for each order. A production shop would store inventory and orders in a database and update stock persistently.

## GitHub submission

Commit and push all source files. Make sure the repository visibility is **Public**. Your submission also needs your own completed Microsoft Learn achievement link for the "Code with GitHub Codespaces" training; this project cannot generate that badge for you.
