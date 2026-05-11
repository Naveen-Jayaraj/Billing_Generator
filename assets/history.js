import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  getDoc,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearch");
const sortSelect = document.getElementById("sortSelect");
const sortDirectionBtn = document.getElementById("sortDirectionBtn");
const sortToggle = document.getElementById("sortToggle");
const sortPanel = document.getElementById("sortPanel");
const historyBody = document.getElementById("historyBody");
const historyStatus = document.getElementById("historyStatus");
const historyCount = document.getElementById("historyCount");
const emptyState = document.getElementById("emptyState");
const sortableHeaders = Array.from(document.querySelectorAll("th.sortable"));

const TEMPLATE_URL = "assets/Bill.pdf";
const FONT_URL = "assets/opensans.ttf";

const FIELD_POSITIONS = {
  receipt_no: { x: 140.0, y: 280.7, maxWidth: 240.0, align: "left" },
  date: { x: 442.0, y: 280.7, maxWidth: 140.0, align: "left" },
  billed_to: { x: 130.0, y: 260.8, maxWidth: 400.0, align: "left" },
  address: { x: 130.0, y: 240.6, maxWidth: 400.0, align: "left" },
  purpose: { x: 130.0, y: 220.3, maxWidth: 400.0, align: "left" },
  amount: { x: 520.0, y: 190.0, maxWidth: 110.0, align: "right" },
};

const setStatus = (message, isError = false) => {
  historyStatus.textContent = message;
  historyStatus.style.color = isError ? "#b9381a" : "#425255";
};

const DEFAULT_FONT_SIZE = 12;
const MIN_FONT_SIZE = 8;

let db = null;
if (isFirebaseConfigured) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
} else {
  setStatus("Firebase config missing. Update assets/firebase-config.js", true);
}

let receipts = [];
let filteredReceipts = [];
let sortKey = "createdAt";
let sortDirection = "desc";

const pad2 = (value) => value.toString().padStart(2, "0");

const formatDisplayDate = (dateValue) => {
  if (!dateValue) return "--/--/----";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "--/--/----";
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
};

const formatIndian = (numStr) => {
  const cleaned = numStr.replace(/[^0-9.\-]/g, "");
  if (!cleaned) return "";

  let sign = "";
  let value = cleaned;
  if (value.startsWith("-")) {
    sign = "-";
    value = value.slice(1);
  }

  let [intPart, decPart] = value.split(".");
  if (!intPart) return "";
  if (intPart.length <= 3) {
    return sign + intPart + (decPart ? `.${decPart}` : "");
  }
  const last3 = intPart.slice(-3);
  let rest = intPart.slice(0, -3);
  const parts = [];
  while (rest.length > 0) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  return sign + parts.join(",") + "," + last3 + (decPart ? `.${decPart}` : "");
};

const formatAmount = (numStr) => {
  const formatted = formatIndian(numStr);
  if (!formatted) return "Rs. 0/-";
  return `Rs. ${formatted}/-`;
};

const toDateValue = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  return null;
};

const parseAmountNumber = (value) => {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = value.toString().replace(/[^0-9.\-]/g, "");
  if (!cleaned) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
};

const updateCount = (count) => {
  historyCount.textContent = `${count} item${count === 1 ? "" : "s"}`;
};

const escapeHtml = (value) => {
  if (value == null) return "";
  return value
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

const buildSearchIndex = (row) =>
  [
    row.receiptNo,
    row.billedTo,
    row.address,
    row.purpose,
    row.amountRaw,
    row.amountFormatted,
    row.dateDisplay,
    row.createdDisplay,
  ]
    .join(" ")
    .toLowerCase();

const getSortValue = (row, key) => {
  if (key === "date") return row.dateValue?.getTime?.() || 0;
  if (key === "amount") return row.amountValue ?? 0;
  if (key === "createdAt") return row.createdAt?.getTime?.() || 0;
  return (row[key] || "").toString().toLowerCase();
};

const applyFilters = () => {
  const term = searchInput.value.trim().toLowerCase();
  filteredReceipts = term ? receipts.filter((row) => row.searchIndex.includes(term)) : [...receipts];

  filteredReceipts.sort((a, b) => {
    const aVal = getSortValue(a, sortKey);
    const bVal = getSortValue(b, sortKey);
    if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
    if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  renderTable();
};

const updateSortControls = () => {
  if (sortSelect) {
    sortSelect.value = sortKey;
  }
  if (sortDirectionBtn) {
    sortDirectionBtn.textContent = sortDirection === "asc" ? "Ascending" : "Descending";
  }
};

const renderTable = () => {
  historyBody.innerHTML = "";

  if (!filteredReceipts.length) {
    emptyState.classList.remove("hidden");
    updateCount(0);
    return;
  }

  emptyState.classList.add("hidden");
  filteredReceipts.forEach((row) => {
    const tr = document.createElement("tr");
    tr.className = "history-row";
    tr.dataset.id = row.id;
    tr.innerHTML = `
      <td data-label="Receipt No">${escapeHtml(row.receiptNo || "--")}</td>
      <td data-label="Date Given">${escapeHtml(row.dateDisplay)}</td>
      <td data-label="Date Created">${escapeHtml(row.createdDisplay)}</td>
      <td data-label="Billed To">${escapeHtml(row.billedTo || "--")}</td>
      <td data-label="Amount">${escapeHtml(row.amountFormatted)}</td>
    `;
    historyBody.appendChild(tr);

    const detailsRow = document.createElement("tr");
    detailsRow.className = "details-row hidden";
    detailsRow.dataset.id = row.id;
    detailsRow.innerHTML = `
      <td colspan="5">
        <div class="details-grid">
          <div>
            <span class="detail-label">Address</span>
            <span class="detail-value">${escapeHtml(row.address || "--")}</span>
          </div>
          <div>
            <span class="detail-label">Purpose</span>
            <span class="detail-value">${escapeHtml(row.purpose || "--")}</span>
          </div>
        </div>
        <div class="details-actions">
          <button class="secondary download-btn" data-action="download" data-id="${row.id}">
            Download
          </button>
          <button class="ghost delete-btn" data-action="delete" data-id="${row.id}" style="color: #b9381a;">
            Delete
          </button>
        </div>
      </td>
    `;
    historyBody.appendChild(detailsRow);
  });

  updateCount(filteredReceipts.length);
};

const updateSortIndicators = () => {
  sortableHeaders.forEach((header) => {
    header.classList.remove("is-sorted");
    header.dataset.direction = "";
    header.textContent = header.textContent.replace(/[\s▲▼]+$/, "");
  });

  const active = sortableHeaders.find((header) => header.dataset.key === sortKey);
  if (active) {
    const arrow = sortDirection === "asc" ? "▲" : "▼";
    active.textContent = `${active.textContent} ${arrow}`;
    active.classList.add("is-sorted");
    active.dataset.direction = sortDirection;
  }
};

const fetchReceipts = async () => {
  if (!db) {
    setStatus("Firestore is not configured.", true);
    return;
  }

  setStatus("Loading receipts...");

  try {
    const snapshot = await getDocs(collection(db, "receipts"));
    receipts = snapshot.docs.map((doc) => {
      const data = doc.data();
      const dateValue = toDateValue(data.date);
      const createdAt = toDateValue(data.createdAt);
      const amountValue = parseAmountNumber(data.amount ?? data.amountRaw);
      const amountFormatted = data.amountFormatted || formatAmount((data.amountRaw ?? amountValue ?? "").toString());
      const row = {
        id: doc.id,
        receiptNo: data.receiptNo || "",
        billedTo: data.billedTo || "",
        address: data.address || "",
        purpose: data.purpose || "",
        dateValue,
        dateDisplay: formatDisplayDate(dateValue),
        amountValue,
        amountRaw: data.amountRaw || "",
        amountFormatted,
        createdAt,
      };
      row.createdDisplay = formatDisplayDate(createdAt);
      row.searchIndex = buildSearchIndex(row);
      return row;
    });

    setStatus(`Loaded ${receipts.length} receipt${receipts.length === 1 ? "" : "s"}.`);
    applyFilters();
  } catch (err) {
    console.error("Firestore Fetch Error:", err);
    const isPermission = err.message?.toLowerCase().includes("permission");
    const msg = isPermission 
      ? "Permission Denied. Please check your Firestore Security Rules in the Firebase Console." 
      : `Failed to load receipts: ${err.message || "Unknown error"}`;
    setStatus(msg, true);
    // Even if it fails, clear loading state
    applyFilters(); 
  }
};

const fetchOrThrow = async (url, label) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${label} not found: ${url}`);
  }
  return res.arrayBuffer();
};

const drawFittedText = (page, text, font, opts) => {
  if (!text) return;
  let size = DEFAULT_FONT_SIZE;
  while (size > MIN_FONT_SIZE && font.widthOfTextAtSize(text, size) > opts.maxWidth) {
    size -= 0.5;
  }
  let x = opts.x;
  if (opts.align === "right") {
    x = opts.x - font.widthOfTextAtSize(text, size);
  } else if (opts.align === "center") {
    x = opts.x - font.widthOfTextAtSize(text, size) / 2;
  }
  page.drawText(text, { x, y: opts.y, size, font });
};

const buildPdf = async (data) => {
  const { PDFDocument, StandardFonts } = window.PDFLib;

  const templateBytes = await fetchOrThrow(TEMPLATE_URL, "Template PDF");
  let fontBytes = null;
  try {
    fontBytes = await fetchOrThrow(FONT_URL, "Font file");
  } catch (err) {
    fontBytes = null;
  }

  const pdfDoc = await PDFDocument.load(templateBytes);
  let font;
  if (window.fontkit) {
    pdfDoc.registerFontkit(window.fontkit);
    try {
      if (fontBytes) {
        font = await pdfDoc.embedFont(fontBytes);
      } else {
        font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      }
    } catch (err) {
      font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }
  } else {
    font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  }

  const page = pdfDoc.getPage(0);
  drawFittedText(page, data.receipt_no, font, FIELD_POSITIONS.receipt_no);
  drawFittedText(page, data.date, font, FIELD_POSITIONS.date);
  drawFittedText(page, data.billed_to, font, FIELD_POSITIONS.billed_to);
  drawFittedText(page, data.address, font, FIELD_POSITIONS.address);
  drawFittedText(page, data.purpose, font, FIELD_POSITIONS.purpose);
  drawFittedText(page, formatAmount(data.amount), font, FIELD_POSITIONS.amount);

  return pdfDoc.save();
};

const triggerDownload = (bytes, name) => {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const deleteReceipt = async (id) => {
  const btn = document.querySelector(`[data-action="delete"][data-id="${id}"]`);
  if (!btn) return;

  // Simple "Click twice" confirmation logic
  if (!btn.dataset.confirmed) {
    btn.dataset.confirmed = "true";
    btn.textContent = "Confirm Delete?";
    btn.style.backgroundColor = "#b9381a";
    btn.style.color = "white";
    setTimeout(() => {
      btn.dataset.confirmed = "";
      btn.textContent = "Delete";
      btn.style.backgroundColor = "";
      btn.style.color = "#b9381a";
    }, 3000);
    return;
  }

  console.log("Starting deletion for:", id);
  setStatus("Deleting...");
  try {
    const docRef = doc(db, "receipts", id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      throw new Error("Receipt not found in database.");
    }

    const data = docSnap.data();

    // 1. Move to deleted collection
    console.log("Moving to archive...");
    setStatus("Archiving...");
    await addDoc(collection(db, "deleted"), {
      ...data,
      deletedAt: serverTimestamp(),
      deletedFrom: "receipts",
    });

    // 2. Delete from original collection
    console.log("Deleting original...");
    setStatus("Removing original...");
    await deleteDoc(docRef);

    // 3. Update local state
    receipts = receipts.filter((item) => item.id !== id);
    console.log("Deletion complete.");
    setStatus("Deleted & Archived successfully.");
    applyFilters();
  } catch (err) {
    console.error("Delete Error:", err);
    setStatus(`Failed to delete: ${err.message}`, true);
  }
};

const downloadReceipt = async (row) => {
  setStatus(`Generating ${row.receiptNo || "receipt"}...`);
  try {
    const payload = {
      receipt_no: row.receiptNo,
      date: row.dateDisplay,
      billed_to: row.billedTo,
      address: row.address,
      purpose: row.purpose,
      amount: row.amountRaw || (row.amountValue != null ? row.amountValue.toString() : ""),
    };
    const bytes = await buildPdf(payload);
    const name = `filled_receipt_${row.receiptNo || row.id}.pdf`;
    triggerDownload(bytes, name);
    setStatus("Downloaded.");
  } catch (err) {
    const hint =
      window.location.protocol === "file:"
        ? " (Open with a local server or GitHub Pages; file:// blocks fetch.)"
        : "";
    setStatus(`Failed to download PDF: ${err?.message || "Unknown error"}${hint}`, true);
  }
};

historyBody.addEventListener("click", (event) => {
  const downloadButton = event.target.closest("[data-action='download']");
  if (downloadButton) {
    const row = receipts.find((item) => item.id === downloadButton.dataset.id);
    if (!row) return;
    downloadReceipt(row);
    return;
  }

  const deleteButton = event.target.closest("[data-action='delete']");
  if (deleteButton) {
    deleteReceipt(deleteButton.dataset.id);
    return;
  }

  const mainRow = event.target.closest("tr.history-row");
  if (!mainRow) return;
  const id = mainRow.dataset.id;
  const detailsRow = historyBody.querySelector(`tr.details-row[data-id="${id}"]`);
  if (!detailsRow) return;

  const isOpen = detailsRow.classList.contains("is-open");
  historyBody.querySelectorAll("tr.details-row").forEach((rowEl) => {
    rowEl.classList.remove("is-open");
    rowEl.classList.add("hidden");
  });
  historyBody.querySelectorAll("tr.history-row").forEach((rowEl) => rowEl.classList.remove("is-open"));

  if (!isOpen) {
    detailsRow.classList.remove("hidden");
    detailsRow.classList.add("is-open");
    mainRow.classList.add("is-open");
  }
});

sortableHeaders.forEach((header) => {
  header.addEventListener("click", () => {
    const key = header.dataset.key;
    if (!key) return;
    if (sortKey === key) {
      sortDirection = sortDirection === "asc" ? "desc" : "asc";
    } else {
      sortKey = key;
      sortDirection = key === "date" || key === "amount" || key === "createdAt" ? "desc" : "asc";
    }
    updateSortIndicators();
    updateSortControls();
    applyFilters();
  });
});

if (sortSelect) {
  sortSelect.addEventListener("change", () => {
    sortKey = sortSelect.value;
    sortDirection = sortKey === "date" || sortKey === "amount" || sortKey === "createdAt" ? "desc" : "asc";
    updateSortIndicators();
    updateSortControls();
    applyFilters();
  });
}

if (sortDirectionBtn) {
  sortDirectionBtn.addEventListener("click", () => {
    sortDirection = sortDirection === "asc" ? "desc" : "asc";
    updateSortIndicators();
    updateSortControls();
    applyFilters();
  });
}

if (sortToggle && sortPanel) {
  sortToggle.addEventListener("click", () => {
    const isOpen = sortPanel.classList.toggle("is-open");
    sortToggle.textContent = isOpen ? "Hide Sort" : "Sort";
  });
}

searchInput.addEventListener("input", applyFilters);

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  applyFilters();
});

updateSortIndicators();
updateSortControls();
fetchReceipts();
