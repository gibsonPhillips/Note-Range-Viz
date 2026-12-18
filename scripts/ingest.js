import { renderChart } from "./render-viz.js";

const STORAGE_KEY = "d3_instrument_ranges";
const DEFAULT_COLOR = "#d97706";
const noteMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function parsePitch(raw) {
    const val = String(raw ?? "").trim();
    if (!val) return null;
    if (/^\d+$/.test(val)) {
        const midi = Number(val);
        return midi >= 0 && midi <= 127 ? { label: val, midi } : null;
    }
    const m = val.match(/^([A-Ga-g])([#♯b♭]?)(-?\d+)$/);
    if (!m) return null;
    const letter = m[1].toUpperCase();
    const acc = m[2] === "#" || m[2] === "♯" ? 1 : m[2] === "b" || m[2] === "♭" ? -1 : 0;
    const octave = Number(m[3]);
    const midi = (octave + 1) * 12 + noteMap[letter] + acc;
    if (midi < 0 || midi > 127) return null;
    const prettyAcc = acc === 1 ? "♯" : acc === -1 ? "♭" : "";
    return { label: `${letter}${prettyAcc}${octave}`, midi };
}

function normalizeColor(raw) {
    const val = String(raw ?? "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(val) ? val : DEFAULT_COLOR;
}

function buildRecord({ name, pracLow, pracHigh, fullLow, fullHigh, color }) {
    const cleanName = String(name ?? "").trim();
    const pLow = parsePitch(pracLow);
    const pHigh = parsePitch(pracHigh);
    const fLowRaw = String(fullLow ?? "").trim();
    const fHighRaw = String(fullHigh ?? "").trim();
    const fLow = fLowRaw ? parsePitch(fLowRaw) : pLow;
    const fHigh = fHighRaw ? parsePitch(fHighRaw) : pHigh;

    if (!cleanName) return { error: "Please enter an instrument name." };
    if (!pLow || !pHigh) return { error: `Invalid practical range for "${cleanName}".` };
    if (pLow.midi > pHigh.midi) {
        return { error: `Practical low note cannot be higher than practical high note for "${cleanName}".` };
    }
    if (!fLow || !fHigh) return { error: `Invalid extended range for "${cleanName}".` };
    if (fLow.midi > pLow.midi || fHigh.midi < pHigh.midi) {
        return { error: `Extended range must enclose practical range for "${cleanName}".` };
    }

    return {
        record: {
            name: cleanName,
            pracLow: pLow.label,
            pracHigh: pHigh.label,
            fullLow: fLow.label,
            fullHigh: fHigh.label,
            color: normalizeColor(color)
        }
    };
}

// Minimal RFC-4180 style CSV parser supporting quoted fields
function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                field += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ",") {
            row.push(field);
            field = "";
        } else if (ch === "\n") {
            row.push(field.replace(/\r$/, ""));
            rows.push(row);
            row = [];
            field = "";
        } else {
            field += ch;
        }
    }
    if (field.length > 0 || row.length > 0) {
        row.push(field.replace(/\r$/, ""));
        rows.push(row);
    }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function csvToInstruments(csvText) {
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
        return { records: [], skipped: 0, error: "CSV needs a header row and at least one instrument row." };
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s_-]+/g, ""));
    const col = (...aliases) => {
        for (const a of aliases) {
            const idx = headers.indexOf(a);
            if (idx !== -1) return idx;
        }
        return -1;
    };

    const iName = col("name", "instrument", "instrumentname");
    const iPracLow = col("praclow", "practicallow", "pracklow", "low", "noterangelow", "lowlimit");
    const iPracHigh = col("prachigh", "practicalhigh", "prackhigh", "high", "noterangehigh", "highlimit");
    const iFullLow = col("fulllow", "extendedlow", "extlow", "maxlow", "lowextension");
    const iFullHigh = col("fullhigh", "extendedhigh", "exthigh", "maxhigh", "highextension");
    const iColor = col("color", "colour", "hex");

    if (iName === -1 || iPracLow === -1 || iPracHigh === -1) {
        console.log(iName, iPracLow, iPracHigh, headers);
        return {
            records: [],
            skipped: 0,
            error: "CSV must include name, pracLow (or practical_low), and pracHigh (or practical_high) columns."
        };
    }

    const records = [];
    let skipped = 0;

    for (let r = 1; r < rows.length; r++) {
        const cells = rows[r];
        const { record } = buildRecord({
            name: cells[iName],
            pracLow: cells[iPracLow],
            pracHigh: cells[iPracHigh],
            fullLow: iFullLow !== -1 ? cells[iFullLow] : "",
            fullHigh: iFullHigh !== -1 ? cells[iFullHigh] : "",
            color: iColor !== -1 ? cells[iColor] : DEFAULT_COLOR
        });
        if (record) records.push(record);
        else skipped++;
    }

    return { records, skipped, error: null };
}

let items = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

const form = document.getElementById("instrument-form");
const statusEl = document.getElementById("status-msg");
const listEl = document.getElementById("item-list");
const jsonEl = document.getElementById("json-out");
const countEl = document.getElementById("count");
const colorPicker = document.getElementById("colorPicker");
const colorHex = document.getElementById("colorHex");
const importBtn = document.getElementById("import-csv-btn");
const fileInput = document.getElementById("csv-file-input");

function setStatus(msg, type = "") {
    statusEl.textContent = msg;
    statusEl.className = `status ${type}`.trim();
}

colorPicker.addEventListener("input", () => (colorHex.value = colorPicker.value));
colorHex.addEventListener("input", () => {
    if (/^#[0-9a-fA-F]{6}$/.test(colorHex.value)) colorPicker.value = colorHex.value;
});


let editingIdx = null;

function render() {
    renderChart({
        containerSelector: "#chart",
        items,
        parsePitch,
        defaultColor: DEFAULT_COLOR
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    countEl.textContent = items.length;
    jsonEl.textContent = JSON.stringify(items, null, 2);

    listEl.innerHTML = items.map((item, idx) => {
        if (editingIdx === idx) {
            return `
        <li class="editing" data-edit-row="${idx}">
          <div class="edit-grid">
            <input class="full" type="text" data-field="name" value="${item.name.replace(/"/g, "&quot;")}" aria-label="Instrument name" />
            <input type="text" data-field="pracLow" value="${item.pracLow}" placeholder="Practical low" aria-label="Practical low" />
            <input type="text" data-field="pracHigh" value="${item.pracHigh}" placeholder="Practical high" aria-label="Practical high" />
            <input type="text" data-field="fullLow" value="${item.fullLow}" placeholder="Extended low" aria-label="Extended low" />
            <input type="text" data-field="fullHigh" value="${item.fullHigh}" placeholder="Extended high" aria-label="Extended high" />
            <div class="color-row full">
              <input type="color" data-field="colorPicker" value="${item.color}" style="width:48px; flex-shrink:0;" aria-label="Color picker" />
              <input type="text" data-field="color" value="${item.color}" maxlength="7" aria-label="Hex color" />
            </div>
          </div>
          <div class="row-actions">
            <button type="button" class="primary" data-save="${idx}">Save</button>
            <button type="button" data-cancel="${idx}">Cancel</button>
          </div>
        </li>
      `;
        }

        return `
      <li>
        <span>
          <span class="swatch" style="background:${item.color}"></span>
          <strong>${item.name}</strong> —
          Practical: ${item.pracLow}–${item.pracHigh} |
          Extended: ${item.fullLow}–${item.fullHigh}
        </span>
        <div class="row-actions">
          <button type="button" data-edit="${idx}">Edit</button>
          <button type="button" data-del="${idx}">Remove</button>
        </div>
      </li>
    `;
    }).join("");
}

listEl.addEventListener("input", (e) => {
    const row = e.target.closest("[data-edit-row]");
    if (!row) return;
    const field = e.target.getAttribute("data-field");
    if (field === "colorPicker") {
        row.querySelector('[data-field="color"]').value = e.target.value;
    } else if (field === "color" && /^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
        row.querySelector('[data-field="colorPicker"]').value = e.target.value;
    }
});

listEl.addEventListener("click", (e) => {
    const delIdx = e.target.getAttribute("data-del");
    const editIdx = e.target.getAttribute("data-edit");
    const saveIdx = e.target.getAttribute("data-save");
    const cancelIdx = e.target.getAttribute("data-cancel");

    if (delIdx !== null) {
        const idx = Number(delIdx);
        items.splice(idx, 1);
        if (editingIdx === idx) editingIdx = null;
        else if (editingIdx !== null && idx < editingIdx) editingIdx--;
        render();
    } else if (editIdx !== null) {
        editingIdx = Number(editIdx);
        setStatus("");
        render();
    } else if (cancelIdx !== null) {
        editingIdx = null;
        setStatus("");
        render();
    } else if (saveIdx !== null) {
        const idx = Number(saveIdx);
        const row = e.target.closest("[data-edit-row]");
        const { record, error } = buildRecord({
            name: row.querySelector('[data-field="name"]').value,
            pracLow: row.querySelector('[data-field="pracLow"]').value,
            pracHigh: row.querySelector('[data-field="pracHigh"]').value,
            fullLow: row.querySelector('[data-field="fullLow"]').value,
            fullHigh: row.querySelector('[data-field="fullHigh"]').value,
            color: row.querySelector('[data-field="color"]').value
        });

        if (error) return setStatus(error, "error");
        items[idx] = record;
        editingIdx = null;
        setStatus(`Updated ${record.name}.`, "ok");
        render();
    }
});


form.addEventListener("submit", (e) => {
    e.preventDefault();
    setStatus("");

    const color = /^#[0-9a-fA-F]{6}$/.test(colorHex.value) ? colorHex.value : colorPicker.value;
    const { record, error } = buildRecord({
        name: document.getElementById("name").value,
        pracLow: document.getElementById("pracLow").value,
        pracHigh: document.getElementById("pracHigh").value,
        fullLow: document.getElementById("fullLow").value,
        fullHigh: document.getElementById("fullHigh").value,
        color
    });

    if (error) return setStatus(error, "error");

    items.push(record);
    form.reset();
    colorPicker.value = color;
    colorHex.value = color;
    setStatus(`Added ${record.name}.`, "ok");
    render();
});

importBtn.addEventListener("click", () => {
    setStatus("");
    fileInput.value = "";
    fileInput.click();
});

fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    const text = await file.text();
    const { records, skipped, error } = csvToInstruments(text);
    if (error) return setStatus(error, "error");
    if (records.length === 0) {
        return setStatus("No valid instrument rows found in the CSV file.", "error");
    }

    items.push(...records);
    render();
    const skipNote = skipped > 0 ? ` (${skipped} invalid row${skipped === 1 ? "" : "s"} skipped)` : "";
    setStatus(`Imported ${records.length} instrument${records.length === 1 ? "" : "s"} from CSV${skipNote}.`, "ok");
});

document.getElementById("clear-btn").addEventListener("click", () => {
    items = [];
    setStatus("Cleared instrument list.");
    render();
});

document.getElementById("copy-btn").addEventListener("click", async (e) => {
    await navigator.clipboard.writeText(JSON.stringify(items, null, 2));
    e.target.textContent = "Copied!";
    setTimeout(() => (e.target.textContent = "Copy JSON"), 1200);
});

render();
