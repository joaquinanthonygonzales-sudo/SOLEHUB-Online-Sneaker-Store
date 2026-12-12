const API_BASE = "";
const money = cents => new Intl.NumberFormat("en-PH", {
  style: "currency", currency: "PHP"
}).format(cents / 100);

let products = [];
let cart = {};

const grid = document.getElementById("product-grid");
const cartItems = document.getElementById("cart-items");
const cartCount = document.getElementById("cart-count");
const subtotalEl = document.getElementById("subtotal");
const totalEl = document.getElementById("total");
const checkoutButton = document.getElementById("checkout-button");
const resultEl = document.getElementById("checkout-result");

async function loadProducts() {
  try {
    const response = await fetch(`${API_BASE}/api/products`);
    if (!response.ok) throw new Error("Could not load products.");
    products = await response.json();
    renderProducts();
    renderCart();
  } catch (error) {
    grid.innerHTML = `<p class="error">${error.message} Make sure the server is running.</p>`;
  }
}

function renderProducts() {
  grid.innerHTML = products.map(product => `
    <article class="product-card">
      <div class="product-image">
        <span class="stock-tag">${product.stock} IN STOCK</span>
        <img src="${product.image}" alt="${product.name}" loading="lazy">
      </div>
      <div class="product-info">
        <h3>${product.name}</h3>
        <div class="product-meta"><span>${product.category}</span><span class="product-price">${money(product.priceCents)}</span></div>
        <button class="add-button" data-add="${product.id}" ${product.stock < 1 ? "disabled" : ""}>Add to bag +</button>
      </div>
    </article>
  `).join("");
  grid.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => changeQuantity(Number(button.dataset.add), 1));
  });
}

function changeQuantity(id, change) {
  const product = products.find(item => item.id === id);
  if (!product) return;
  const next = (cart[id] || 0) + change;
  if (next <= 0) delete cart[id];
  else if (next <= product.stock) cart[id] = next;
  else showMessage(`Only ${product.stock} ${product.name} pair(s) are available.`, "error");
  renderCart();
}

function renderCart() {
  const entries = Object.entries(cart);
  const count = entries.reduce((sum, [, qty]) => sum + qty, 0);
  cartCount.textContent = count;
  checkoutButton.disabled = count === 0;

  if (!entries.length) {
    cartItems.innerHTML = '<p class="empty-cart">Your bag is waiting for a fresh pair.</p>';
    subtotalEl.textContent = money(0);
    totalEl.textContent = money(0);
    return;
  }

  let subtotal = 0;
  cartItems.innerHTML = entries.map(([id, qty]) => {
    const product = products.find(item => item.id === Number(id));
    const line = product.priceCents * qty;
    subtotal += line;
    return `
      <div class="cart-row">
        <img src="${product.image}" alt="${product.name}">
        <div>
          <h4>${product.name}</h4>
          <p>${money(product.priceCents)} each</p>
          <div class="quantity-control">
            <button data-change="${id}" data-delta="-1" aria-label="Decrease quantity">−</button>
            <span>${qty}</span>
            <button data-change="${id}" data-delta="1" aria-label="Increase quantity">+</button>
            <button class="remove-button" data-remove="${id}">Remove</button>
          </div>
        </div>
        <span class="line-price">${money(line)}</span>
      </div>`;
  }).join("");

  subtotalEl.textContent = money(subtotal);
  totalEl.textContent = money(subtotal);
  cartItems.querySelectorAll("[data-change]").forEach(button => {
    button.addEventListener("click", () => changeQuantity(Number(button.dataset.change), Number(button.dataset.delta)));
  });
  cartItems.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
      delete cart[button.dataset.remove];
      renderCart();
    });
  });
}

function showMessage(message, type) {
  resultEl.className = type;
  resultEl.textContent = message;
}

checkoutButton.addEventListener("click", async () => {
  const items = Object.entries(cart).map(([id, quantity]) => ({
    productId: Number(id), quantity
  }));
  if (!items.length) return;

  checkoutButton.disabled = true;
  checkoutButton.textContent = "Processing…";
  showMessage("Sending your order to the API and COBOL backend…", "");

  try {
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items })
    });
    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "Order could not be processed.");

    const lines = data.items.map(item =>
      `${item.name}: ${item.quantity} × ${money(item.unitPriceCents)} = ${money(item.subtotalCents)}`
    );
    showMessage(
      `Order processed by COBOL! ${lines.join(" | ")}. Total: ${money(data.totalCents)}. Order ID: ${data.orderId}`,
      "success"
    );
    cart = {};
    renderCart();
  } catch (error) {
    showMessage(error.message, "error");
  } finally {
    checkoutButton.textContent = "Place order ↗";
    checkoutButton.disabled = Object.keys(cart).length === 0;
  }
});

loadProducts();
