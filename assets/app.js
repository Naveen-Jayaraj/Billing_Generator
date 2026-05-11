import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
  limit,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const form = document.getElementById("receiptForm");
const receiptNo = document.getElementById("receiptNo");
const dateInput = document.getElementById("date");
const billedTo = document.getElementById("billedTo");
const address = document.getElementById("address");
const purpose = document.getElementById("purpose");
const amount = document.getElementById("amount");
const statusEl = document.getElementById("status");

const previewReceipt = document.getElementById("previewReceipt");
const previewDate = document.getElementById("previewDate");
const previewBilled = document.getElementById("previewBilled");
const previewAddress = document.getElementById("previewAddress");
const previewPurpose = document.getElementById("previewPurpose");
const previewAmount = document.getElementById("previewAmount");

const generateBtn = document.getElementById("generateReceipt");
const clearBtn = document.getElementById("clearBtn");
const previewToggle = document.getElementById("previewToggle");
const previewCard = document.getElementById("previewCard");

const TEMPLATE_URL = "assets/Bill.pdf";
const FONT_URL = "assets/opensans.ttf";

let db = null;
if (isFirebaseConfigured) {
  const firebaseApp = initializeApp(firebaseConfig);
  db = getFirestore(firebaseApp);
} else {
  console.warn("Firebase config missing. PDFs will download, but nothing will be saved.");
}

const FIELD_POSITIONS = {
  receipt_no: { x: 140.0, y: 280.7, maxWidth: 240.0, align: "left" },
  date: { x: 442.0, y: 280.7, maxWidth: 140.0, align: "left" },
  billed_to: { x: 130.0, y: 260.8, maxWidth: 400.0, align: "left" },
  address: { x: 130.0, y: 240.6, maxWidth: 400.0, align: "left" },
  purpose: { x: 130.0, y: 220.3, maxWidth: 400.0, align: "left" },
  amount: { x: 520.0, y: 190.0, maxWidth: 110.0, align: "right" },
};

const DEFAULT_FONT_SIZE = 12;
const MIN_FONT_SIZE = 8;

const setStatus = (msg, isError = false) => {
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#b9381a" : "#425255";
};

const pad2 = (value) => value.toString().padStart(2, "0");

const todayString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
};

const formatDisplayDate = (isoDate) => {
  if (!isoDate || !isoDate.includes("-")) return "--/--/----";
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return "--/--/----";
  return `${day}/${month}/${year}`;
};

const randomReceipt = () => Math.floor(100000 + Math.random() * 900000).toString();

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

const updatePreview = () => {
  previewReceipt.textContent = receiptNo.value.trim() || "Auto";
  previewDate.textContent = formatDisplayDate(dateInput.value.trim());
  previewBilled.textContent = billedTo.value.trim() || "--";
  previewAddress.textContent = address.value.trim() || "--";
  previewPurpose.textContent = purpose.value.trim() || "--";
  previewAmount.textContent = formatAmount(amount.value.trim());

};

const ensureDate = () => {
  if (!dateInput.value.trim()) {
    dateInput.value = todayString();
  }
};

const clearForm = () => {
  form.reset();
  receiptNo.value = "";
  dateInput.value = todayString();
  setStatus("Cleared.");
  updatePreview();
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

const ensurePdfName = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.toLowerCase().endsWith(".pdf") ? trimmed : `${trimmed}.pdf`;
};

const parseAmountNumber = (value) => {
  const cleaned = value.replace(/[^0-9.\-]/g, "");
  if (!cleaned) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
};

const parseLocalDate = (isoDate) => {
  if (!isoDate || !isoDate.includes("-")) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const receiptNumberExists = async (value) => {
  if (!db) return false;
  try {
    const q = query(collection(db, "receipts"), where("receiptNo", "==", value), limit(1));
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (err) {
    console.error("Firestore Error (receiptNumberExists):", err);
    // If we can't check, we return null to signify "unknown"
    return null;
  }
};

const generateUniqueReceiptNo = async (maxAttempts = 12) => {
  if (!db) return randomReceipt();
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = randomReceipt();
    const exists = await receiptNumberExists(candidate);
    
    // If exists is true, it exists, try another.
    // If exists is false, it's unique!
    // If exists is null, Firestore is failing, return the random one anyway with a warning.
    if (exists === null) {
      console.warn("Could not verify uniqueness due to database error. Using random number.");
      return candidate;
    }
    if (!exists) return candidate;
  }
  throw new Error("Could not generate a unique receipt number. Try again.");
};

const saveReceiptToFirestore = async (payload) => {
  if (!db) {
    throw new Error("Firestore is not configured.");
  }
  const dateValue = parseLocalDate(dateInput.value.trim());
  const amountNumber = parseAmountNumber(payload.amount);
  return addDoc(collection(db, "receipts"), {
    receiptNo: payload.receipt_no,
    date: dateValue ?? null,
    billedTo: payload.billed_to,
    address: payload.address,
    purpose: payload.purpose,
    amount: amountNumber ?? null,
    amountRaw: payload.amount,
    amountFormatted: formatAmount(payload.amount),
    createdAt: serverTimestamp(),
  });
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

const fetchOrThrow = async (url, label) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${label} not found: ${url}`);
  }
  return res.arrayBuffer();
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  ensureDate();

  if (!billedTo.value.trim() || !address.value.trim() || !purpose.value.trim() || !amount.value.trim()) {
    setStatus("Please fill all required fields.", true);
    return;
  }

  let receiptWasAutoGenerated = false;
  if (!receiptNo.value.trim()) {
    setStatus("Generating receipt number...");
    try {
      receiptNo.value = await generateUniqueReceiptNo();
      updatePreview();
      receiptWasAutoGenerated = true;
    } catch (err) {
      setStatus(err?.message || "Could not generate receipt number.", true);
      return;
    }
  }

  if (isFirebaseConfigured && !receiptWasAutoGenerated) {
    setStatus("Checking receipt number...");
    try {
      const exists = await receiptNumberExists(receiptNo.value.trim());
      if (exists) {
        setStatus("Receipt number already exists. Please choose another.", true);
        return;
      }
    } catch (err) {
      setStatus(err?.message || "Could not verify receipt number.", true);
      return;
    }
  }

  const payload = {
    receipt_no: receiptNo.value.trim(),
    date: formatDisplayDate(dateInput.value.trim()),
    billed_to: billedTo.value.trim(),
    address: address.value.trim(),
    purpose: purpose.value.trim(),
    amount: amount.value.trim(),
  };

  const name = `Payment_Receipt_${payload.receipt_no}.pdf`;

  setStatus("Generating PDF...");

  try {
    const bytes = await buildPdf(payload);
    
    if (!isFirebaseConfigured) {
      triggerDownload(bytes, name);
      setStatus("Downloaded. Add Firebase config to enable saving.", true);
      return;
    }

    // Try to save, but download even if save fails
    setStatus("Saving to database...");
    try {
      await saveReceiptToFirestore(payload);
      triggerDownload(bytes, name);
      setStatus("Saved & Downloaded.");
    } catch (saveErr) {
      console.error("Firestore Save Error:", saveErr);
      triggerDownload(bytes, name);
      const isPermission = saveErr.message?.toLowerCase().includes("permission");
      const msg = isPermission 
        ? "Permission Denied. Check Firestore Rules." 
        : "Database Error. PDF downloaded anyway.";
      setStatus(`Downloaded. (${msg})`, true);
    }
  } catch (err) {
    const hint =
      window.location.protocol === "file:"
        ? " (Open with a local server or GitHub Pages; file:// blocks fetch.)"
        : "";
    setStatus(`Failed to generate PDF: ${err.message || "Unknown error"}${hint}`, true);
  }
});

[receiptNo, dateInput, billedTo, address, purpose, amount].forEach((el) => {
  el.addEventListener("input", updatePreview);
});

generateBtn.addEventListener("click", async () => {
  setStatus("Generating receipt number...");
  try {
    receiptNo.value = await generateUniqueReceiptNo();
    updatePreview();
    setStatus("Generated receipt number.");
  } catch (err) {
    setStatus(err?.message || "Could not generate receipt number.", true);
  }
});

clearBtn.addEventListener("click", clearForm);

previewToggle.addEventListener("click", () => {
  const isOpen = previewCard.classList.toggle("is-open");
  previewToggle.textContent = isOpen ? "Hide Preview" : "Preview";
});

const autoInit = async () => {
  ensureDate();
  if (!receiptNo.value.trim()) {
    try {
      receiptNo.value = await generateUniqueReceiptNo();
    } catch (err) {
      receiptNo.value = randomReceipt();
    }
  }
  updatePreview();
};

autoInit();
