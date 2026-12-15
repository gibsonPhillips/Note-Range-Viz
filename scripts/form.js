const STORAGE_KEY = "d3_instrument_ranges";
const noteMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function parsePitch(raw) {
    const val = raw.trim();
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

let items = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

const form = document.getElementById("instrument-form");
const errorEl = document.getElementById("error-msg");
const listEl = document.getElementById("item-list");
const jsonEl = document.getElementById("json-out");
const countEl = document.getElementById("count");
const colorPicker = document.getElementById("colorPicker");
const colorHex = document.getElementById("colorHex");

colorPicker.addEventListener("input", () => (colorHex.value = colorPicker.value));
colorHex.addEventListener("input", () => {
    if (/^#[0-9a-fA-F]{6}$/.test(colorHex.value)) colorPicker.value = colorHex.value;
});

function render() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    countEl.textContent = items.length;
    jsonEl.textContent = JSON.stringify(items, null, 2);
    listEl.innerHTML = items.map((item, idx) => `
        <li>
          <span>
            <span class="swatch" style="background:${item.color}"></span>
            <strong>${item.name}</strong> —
            Practical: ${item.pracLow}–${item.pracHigh} |
            Extended: ${item.fullLow}–${item.fullHigh}
          </span>
          <button type="button" data-del="${idx}">Remove</button>
        </li>
      `).join("");
}

listEl.addEventListener("click", (e) => {
    const idx = e.target.getAttribute("data-del");
    if (idx !== null) {
        items.splice(Number(idx), 1);
        render();
    }
});

form.addEventListener("submit", (e) => {
    e.preventDefault();
    errorEl.textContent = "";

    const name = document.getElementById("name").value.trim();
    const pLow = parsePitch(document.getElementById("pracLow").value);
    const pHigh = parsePitch(document.getElementById("pracHigh").value);
    const fLowRaw = document.getElementById("fullLow").value.trim();
    const fHighRaw = document.getElementById("fullHigh").value.trim();
    const fLow = fLowRaw ? parsePitch(fLowRaw) : pLow;
    const fHigh = fHighRaw ? parsePitch(fHighRaw) : pHigh;
    const color = /^#[0-9a-fA-F]{6}$/.test(colorHex.value) ? colorHex.value : colorPicker.value;

    if (!name) return (errorEl.textContent = "Please enter an instrument name.");
    if (!pLow || !pHigh) return (errorEl.textContent = "Enter valid notes for the practical range (e.g. E1 and G4).");
    if (pLow.midi > pHigh.midi) return (errorEl.textContent = "Practical low note cannot be higher than practical high note.");
    if (!fLow || !fHigh) return (errorEl.textContent = "Enter valid notes for the extended range.");
    if (fLow.midi > pLow.midi || fHigh.midi < pHigh.midi) {
        return (errorEl.textContent = "Extended range must enclose the practical range.");
    }

    items.push({
        name,
        pracLow: pLow.label,
        pracHigh: pHigh.label,
        fullLow: fLow.label,
        fullHigh: fHigh.label,
        color
    });

    form.reset();
    colorPicker.value = color;
    colorHex.value = color;
    render();
});

document.getElementById("clear-btn").addEventListener("click", () => {
    items = [];
    render();
});

document.getElementById("copy-btn").addEventListener("click", async (e) => {
    await navigator.clipboard.writeText(JSON.stringify(items, null, 2));
    e.target.textContent = "Copied!";
    setTimeout(() => (e.target.textContent = "Copy JSON"), 1200);
});

render();