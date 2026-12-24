"use strict";

const items = [
  { id: "almuerzo-pollo", category: "Almuerzos", name: "Almuerzo de pollo", description: "Sopa, pollo con arroz y ensalada, y refresco.", price: 1400, tint: "#fee0c4" },
  { id: "almuerzo-vegetariano", category: "Almuerzos", name: "Almuerzo vegetariano", description: "Sopa de verduras, lentejas con arroz y refresco.", price: 1300, tint: "#d9f5e7" },
  { id: "desayuno-cafe", category: "Desayunos", name: "Desayuno con café", description: "Café pasado y pan con huevo.", price: 800, tint: "#fde4cc" },
  { id: "desayuno-quinua", category: "Desayunos", name: "Desayuno con quinua", description: "Bebida de quinua y pan con queso.", price: 850, tint: "#fff0bb" },
  { id: "broaster", category: "Comidas preparadas", name: "Pollo broaster", description: "Un cuarto de pollo con papas y ensalada.", price: 1900, tint: "#ffe1c7" },
  { id: "milimetrado", category: "Materiales académicos", name: "Block milimetrado A4", description: "50 hojas para gráficos y dibujo técnico.", price: 750, tint: "#d6e8fe" },
  { id: "arcilla", category: "Materiales académicos", name: "Arcilla para maquetas", description: "300 g de arcilla para modelar.", price: 450, tint: "#ffd8de" },
  { id: "adaptador", category: "Tecnología", name: "Adaptador OTG USB-C", description: "Para conectar una memoria USB-A a un equipo compatible.", price: 1500, tint: "#e4dcff" },
  { id: "memoria", category: "Tecnología", name: "Memoria USB de 64 GB", description: "Para guardar y trasladar archivos de clase.", price: 2990, tint: "#d9f5e7" },
  { id: "cuaderno", category: "Útiles", name: "Cuaderno A4", description: "Rayado, 80 hojas.", price: 500, tint: "#fee0c4" },
  { id: "lapicero", category: "Útiles", name: "Lapicero azul", description: "Punta fina, 1 unidad.", price: 100, tint: "#d6e8fe" },
  { id: "galletas", category: "Snacks y bebidas", name: "Galletas de soda", description: "Paquete individual.", price: 100, tint: "#fff0bb" },
  { id: "agua", category: "Snacks y bebidas", name: "Agua sin gas", description: "Botella de 625 ml.", price: 200, tint: "#cee9fb" },
  { id: "sandwich", category: "Comidas preparadas", name: "Sándwich de queso", description: "Una porción individual.", price: 500, tint: "#ffd8de" },
  { id: "cable", category: "Tecnología", name: "Cable USB-C a USB-C", description: "Cable de carga, 1 metro.", price: 1290, tint: "#e4dcff" },
  { id: "kit", category: "Emergencias y combos", name: "Kit de emergencia", description: "Lapicero, lápiz y borrador.", price: 300, tint: "#ffe1c7" },
  { id: "examen", category: "Emergencias y combos", name: "Combo exámenes", description: "Cuaderno A4, 2 lapiceros y agua.", price: 850, tint: "#d9f5e7" },
  { id: "inicio", category: "Emergencias y combos", name: "Combo inicio de semestre", description: "Cuaderno A4 y lapicero.", price: 550, tint: "#e7ddfc" }
];

const deliveryFee = 200;
const printRates = { bn: 10, color: 50 };
const folderRates = { none: 0, manila: 50, plastic: 150 };
const stapleRate = 20;
const stapleLimit = 20;
const spiralRates = [{ limit: 50, price: 300 }, { limit: 100, price: 400 }, { limit: 200, price: 500 }];
const statuses = ["Confirmado", "En preparación", "En camino", "Entregado"];
const orderKey = "uniexpress-order-v1";
const $ = (selector) => document.querySelector(selector);
const money = (cents) => `S/ ${(cents / 100).toFixed(2)}`;
const normalize = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const cart = new Map();

let category = "Todo";
let localPdf = null;
let pdfUrl = "";
let pageLimitExceeded = false;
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
      <div class="card-art" style="--tint:${item.tint}" aria-hidden="true"></div>
      <div class="card-content">
        <small>${item.category}</small><h3>${item.name}</h3><p>${item.description}</p>
        <div class="card-bottom"><strong>${money(item.price)}</strong><button type="button" class="add" aria-label="Agregar ${item.name}">+</button></div>
      </div>`;
    const art = card.querySelector(".card-art");
    art.style.backgroundImage = `url("assets/${item.id}.webp")`;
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
  const binding = $("#binding").value;
  const folder = $("#folder").value;
  const stapleAllowed = pages <= stapleLimit;
  const spiral = spiralRates.find((rate) => pages <= rate.limit);
  const valid = Boolean(localPdf) && Number.isInteger(pages) && pages >= 1 && pages <= 200 &&
    $("#copies").validity.valid && (binding !== "staple" || stapleAllowed);
  const bindingPrice = binding === "staple" ? stapleRate : binding === "spiral" ? spiral?.price : 0;
  const base = printRates[mode] * pages * copies;
  const finishes = (bindingPrice + folderRates[folder]) * copies;
  $("#print-base").textContent = valid ? money(base) : "—";
  $("#print-finishes").textContent = valid ? money(finishes) : "—";
  $("#print-price").textContent = valid ? money(base + finishes) : "—";
  $("#add-print").disabled = !valid;
  $("#binding option[value='spiral']").textContent = spiral
    ? `Anillado · ${money(spiral.price)}`
    : "Anillado según hojas";
  if (pageLimitExceeded) $("#pages").setCustomValidity("Máximo 200 hojas por ejemplar.");
  else $("#pages").setCustomValidity("");
  return { pages, copies, mode, binding, folder, price: base + finishes, valid, stapleAllowed };
}

function clearPdf() {
  localPdf = null;
  pageLimitExceeded = false;
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = "";
  $("#preview").hidden = true;
  $("#pages").value = "";
  $("#pages").readOnly = true;
}

$("#pdf").addEventListener("change", async () => {
  const input = $("#pdf");
  const pagesInput = $("#pages");
  const note = $("#print-note");
  const file = input.files[0];
  clearPdf();
  printQuote();
  note.textContent = "";
  if (!file) return;

  function reject(message) {
    input.value = "";
    note.textContent = message;
  }

  if (file.size > 20 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) {
    reject("Selecciona un archivo PDF de hasta 20 MB.");
    return;
  }

  note.textContent = "Leyendo el PDF en este navegador…";
  try {
    const bytes = await file.arrayBuffer();
    if (input.files[0] !== file) return;
    const header = new TextDecoder().decode(bytes.slice(0, 1024));
    if (!header.includes("%PDF-")) {
      reject("El archivo no tiene un encabezado PDF válido.");
      return;
    }

    let detectedPages;
    if (window.PDFLib) {
      try {
        const pdf = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
        detectedPages = pdf.getPageCount();
      } catch (error) {
        // The pinned browser build reports encrypted documents as a plain Error.
        if (!String(error.message).startsWith("Input document to `PDFDocument.load` is encrypted.")) throw error;
      }
    }
    if (input.files[0] !== file) return;
    if (detectedPages === 0) {
      reject("El PDF no contiene hojas para imprimir.");
      return;
    }

    localPdf = file;
    $("#preview").hidden = false;
    if (detectedPages !== undefined) {
      pageLimitExceeded = detectedPages > 200;
      pagesInput.value = detectedPages;
      note.textContent = pageLimitExceeded
        ? `El PDF tiene ${detectedPages} páginas. Divide el archivo en trabajos de hasta 200 hojas.`
        : `${detectedPages} ${detectedPages === 1 ? "página detectada" : "páginas detectadas"}.`;
    } else {
      pagesInput.readOnly = false;
      note.textContent = "No pudimos contar las páginas automáticamente. Comprueba el PDF en el visor e indica cuántas tiene.";
    }
    printQuote();
  } catch {
    if (input.files[0] === file) reject("No se pudo leer el PDF. Comprueba que el archivo abra y vuelve a seleccionarlo.");
  }
});

$("#preview").addEventListener("click", () => {
  if (!localPdf) return;
  if (!pdfUrl) pdfUrl = URL.createObjectURL(localPdf);
  window.open(pdfUrl, "_blank", "noopener,noreferrer");
});

const printForm = $("#print-form");
printForm.addEventListener("input", (event) => {
  if (event.target === $("#pdf")) return;
  const quote = printQuote();
  if (quote.binding === "staple" && Number.isFinite(quote.pages) && !quote.stapleAllowed) {
    $("#print-note").textContent = "El engrapado admite hasta 20 hojas por ejemplar. Elige otro acabado.";
  } else if (localPdf && !pageLimitExceeded && $("#pages").readOnly) {
    $("#print-note").textContent = `${quote.pages} ${quote.pages === 1 ? "página detectada" : "páginas detectadas"}.`;
  } else if (localPdf && !$("#pages").readOnly) {
    $("#print-note").textContent = "Revisa en el visor el número de páginas ingresado.";
  }
});

printForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const quote = printQuote();
  if (!quote.valid) return;
  const modeLabel = quote.mode === "bn" ? "blanco y negro" : "color";
  const finishLabels = [];
  if (quote.binding === "staple") finishLabels.push("engrapado");
  if (quote.binding === "spiral") finishLabels.push("anillado");
  if (quote.folder !== "none") finishLabels.push(`fólder ${quote.folder === "manila" ? "manila" : "plástico"}`);
  changeQuantity({
    id: `print-${++printId}`, name: "Impresión A4",
    description: [`${quote.pages} hojas × ${quote.copies} ejemplar(es)`, modeLabel, ...finishLabels].join(", "),
    price: quote.price, print: true
  });
  printForm.reset();
  clearPdf();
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
printQuote();
