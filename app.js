"use strict";

const items = [
  { id: "cuaderno", category: "Útiles", name: "Cuaderno A4", description: "Rayado, 80 hojas.", price: 500, icon: "📓", tint: "#fee0c4" },
  { id: "lapicero", category: "Útiles", name: "Lapicero azul", description: "Punta fina, 1 unidad.", price: 100, icon: "🖊️", tint: "#d6e8fe" },
  { id: "galletas", category: "Snacks y bebidas", name: "Galletas de soda", description: "Paquete individual.", price: 100, icon: "🍪", tint: "#fff0bb" },
  { id: "agua", category: "Snacks y bebidas", name: "Agua sin gas", description: "Botella de 625 ml.", price: 200, icon: "💧", tint: "#cee9fb" },
  { id: "sandwich", category: "Alimentos", name: "Sándwich de queso", description: "Una porción individual.", price: 500, icon: "🥪", tint: "#ffd8de" },
  { id: "cable", category: "Tecnología", name: "Cable USB-C a USB-C", description: "Cable de carga, 1 metro.", price: 1290, icon: "🔌", tint: "#e4dcff" },
  { id: "kit", category: "Kits y combos", name: "Kit de emergencia", description: "Lapicero, lápiz y borrador.", price: 300, icon: "✏️", tint: "#ffe1c7" },
  { id: "examen", category: "Kits y combos", name: "Combo exámenes", description: "Cuaderno A4, 2 lapiceros y agua.", price: 850, icon: "📚", tint: "#d9f5e7" },
  { id: "inicio", category: "Kits y combos", name: "Combo inicio de semestre", description: "Cuaderno A4 y lapicero.", price: 550, icon: "📝", tint: "#e7ddfc" }
];

const deliveryFee = 200;
const printRates = { bn: 30, color: 80 };
const statuses = ["Confirmado", "En preparación", "En camino", "Entregado"];
const orderKey = "uniexpress-order-v1";
const $ = (selector) => document.querySelector(selector);
const money = (cents) => `S/ ${(cents / 100).toFixed(2)}`;
const normalize = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const cart = new Map();

let category = "Todo";
let localPdf = null;
let pdfUrl = "";
let noticeTimer;
let printId = 0;
let order = readOrder();

function readOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(orderKey));
    if (saved && typeof saved.id === "string" && typeof saved.point === "string" &&
        Number.isSafeInteger(saved.total) && Number.isInteger(saved.stage) &&
        saved.stage >= 0 && saved.stage < statuses.length) return saved;
  } catch {
    // The demo remains usable if the browser blocks storage.
  }
  return null;
}

function saveOrder() {
  try {
    localStorage.setItem(orderKey, JSON.stringify(order));
  } catch {
    // Current orders can still be tracked until the page is closed.
  }
}

function announce(message) {
  $("#notice").textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("#notice").textContent = ""; }, 2900);
}

function renderCategories() {
  const categories = ["Todo", ...new Set(items.map((item) => item.category))];
  $("#categories").replaceChildren(...categories.map((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = value;
    button.setAttribute("aria-pressed", String(value === category));
    button.addEventListener("click", () => {
      category = value;
      $("#categories").querySelectorAll("button").forEach((control) => {
        control.setAttribute("aria-pressed", String(control === button));
      });
      renderProducts();
    });
    return button;
  }));
}

function renderProducts() {
  const query = normalize($("#search").value.trim());
  const visible = items.filter((item) => (category === "Todo" || item.category === category) &&
    normalize(`${item.name} ${item.description} ${item.category}`).includes(query));
  $("#result-count").textContent = visible.length
    ? `${visible.length} ${visible.length === 1 ? "producto" : "productos"}`
    : "Sin resultados. Prueba con otra palabra o categoría.";
  $("#products").replaceChildren(...visible.map((item) => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-art" style="--tint:${item.tint}" aria-hidden="true"><span>${item.icon}</span></div>
      <div class="card-content">
        <small>${item.category}</small><h3>${item.name}</h3><p>${item.description}</p>
        <div class="card-bottom"><strong>${money(item.price)}</strong><button type="button" class="add" aria-label="Agregar ${item.name}">+</button></div>
      </div>`;
    const art = card.querySelector(".card-art");
    art.style.backgroundImage = `url("assets/${item.id}.webp")`;
    art.classList.add("has-image");
    card.querySelector("button").addEventListener("click", () => {
      if (changeQuantity(item)) announce(`${item.name} agregado al carrito.`);
    });
    return card;
  }));
}

function changeQuantity(item, delta = 1) {
  const quantity = (cart.get(item.id)?.quantity || 0) + delta;
  if (quantity > 99) {
    announce("Puedes agregar hasta 99 unidades por producto.");
    return false;
  }
  if (quantity <= 0) cart.delete(item.id);
  else cart.set(item.id, { ...item, quantity });
  renderCart();
  return true;
}

function cartTotals() {
  const subtotal = [...cart.values()].reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = cart.size ? deliveryFee : 0;
  return { subtotal, delivery, total: subtotal + delivery };
}

function renderCart() {
  const summary = cartTotals();
  const lines = [...cart.values()];
  $("#count").textContent = lines.reduce((sum, item) => sum + item.quantity, 0);
  for (const key of Object.keys(summary)) $(`#${key}`).textContent = money(summary[key]);
  $("#confirm").disabled = !lines.length;
  $("#point").disabled = !lines.length;

  if (!lines.length) {
    $("#cart-items").textContent = "Tu carrito está vacío.";
    return;
  }

  const buttons = (item, action, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.control = `${item.id}-${action}`;
    if (action === "remove") button.className = "text-button";
    button.setAttribute("aria-label", `${{ remove: "Quitar", plus: "Aumentar", minus: "Reducir" }[action]} ${item.name}`);
    button.addEventListener("click", () => {
      const next = button.dataset.control;
      changeQuantity(item, { remove: -item.quantity, plus: 1, minus: -1 }[action]);
      const replacement = [...$("#cart-items").querySelectorAll("button")].find((control) => control.dataset.control === next);
      (replacement || $("#cart .close")).focus();
    });
    return button;
  };

  $("#cart-items").replaceChildren(...lines.map((item) => {
    const line = document.createElement("div");
    line.className = "line-item";
    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.className = "muted";
    description.textContent = item.description;
    const quantity = document.createElement("div");
    quantity.className = "quantity";
    if (!item.print) quantity.append(buttons(item, "minus", "−"), String(item.quantity), buttons(item, "plus", "+"));
    quantity.append(buttons(item, "remove", "Quitar"));
    details.append(title, description, quantity);
    const amount = document.createElement("strong");
    amount.textContent = money(item.price * item.quantity);
    line.append(details, amount);
    return line;
  }));
}

function printQuote() {
  const pages = $("#pages").valueAsNumber;
  const copies = $("#copies").valueAsNumber;
  const mode = $("#mode").value;
  const valid = $("#pages").validity.valid && $("#copies").validity.valid && pages * copies <= 60;
  const price = printRates[mode] * pages * copies;
  $("#print-price").textContent = valid ? money(price) : "—";
  return { pages, copies, mode, price, valid };
}

$("#pdf").addEventListener("change", async () => {
  const input = $("#pdf");
  const file = input.files[0];
  localPdf = null;
  input.setCustomValidity("");
  $("#preview").hidden = true;
  $("#print-note").textContent = "";
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = "";
  if (!file) return;

  let valid = false;
  try {
    if (file.size <= 20 * 1024 * 1024 && /\.pdf$/i.test(file.name)) {
      const header = await file.slice(0, 5).text();
      valid = header === "%PDF-";
    }
  } catch {
    valid = false;
  }
  if (input.files[0] !== file) return;
  if (!valid) {
    input.value = "";
    $("#print-note").textContent = "Selecciona un PDF válido de hasta 20 MB.";
    return;
  }
  localPdf = file;
  $("#preview").hidden = false;
  $("#print-note").textContent = "PDF seleccionado. Confirma el número de páginas antes de agregarlo.";
});

$("#preview").addEventListener("click", () => {
  if (!localPdf) return;
  if (!pdfUrl) pdfUrl = URL.createObjectURL(localPdf);
  window.open(pdfUrl, "_blank", "noopener,noreferrer");
});

$("#print-form").addEventListener("input", printQuote);
$("#print-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const quote = printQuote();
  if (!localPdf || !quote.valid) {
    $("#print-note").textContent = localPdf ? "El máximo es de 60 caras por trabajo." : "Selecciona un archivo PDF válido.";
    return;
  }
  const mode = quote.mode === "bn" ? "blanco y negro" : "color";
  changeQuantity({
    id: `print-${++printId}`, name: "Impresión A4",
    description: `${quote.pages} pág. × ${quote.copies} copia(s), ${mode}`,
    price: quote.price, print: true
  });
  $("#print-form").reset();
  localPdf = null;
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = "";
  $("#preview").hidden = true;
  $("#print-note").textContent = "Impresión agregada al carrito.";
  printQuote();
});

function renderOrder() {
  if (!order) return;
  const details = $("#order-details");
  const intro = document.createElement("p");
  intro.textContent = `Pedido ${order.id} · ${money(order.total)}`;
  const point = document.createElement("p");
  point.className = "muted";
  point.textContent = order.point;
  const progress = document.createElement("ol");
  progress.className = "progress";
  progress.setAttribute("aria-live", "polite");
  const stages = statuses.map((status, index) => {
    const stage = document.createElement("li");
    stage.textContent = status;
    if (index === order.stage) stage.setAttribute("aria-current", "step");
    return stage;
  });
  progress.append(...stages);
  details.replaceChildren(intro, point, progress);
  $("#advance").disabled = order.stage === statuses.length - 1;
  $("#advance").textContent = $("#advance").disabled ? "Simulación terminada" : "Simular siguiente estado";
  $("#open-order").hidden = false;
}

$("#search").addEventListener("input", renderProducts);
$("#open-cart").addEventListener("click", () => $("#cart").showModal());
$("#open-order").addEventListener("click", () => $("#order").showModal());
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => $(`#${button.dataset.close}`).close());
});

$("#checkout").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!cart.size || !$("#point").value) return;
  order = {
    id: `UE-${Date.now().toString(36).slice(-7).toUpperCase()}`,
    point: $("#point").value,
    total: cartTotals().total,
    stage: 0
  };
  saveOrder();
  cart.clear();
  $("#checkout").reset();
  renderCart();
  renderOrder();
  $("#cart").close();
  $("#order").showModal();
});

$("#advance").addEventListener("click", () => {
  if (order.stage >= statuses.length - 1) return;
  order.stage += 1;
  saveOrder();
  renderOrder();
  if ($("#advance").disabled) $("#order .close").focus();
});

renderCategories();
renderProducts();
renderCart();
renderOrder();
