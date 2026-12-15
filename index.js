
// 1. Define instruments using note names (C4 = 60) or MIDI numbers
const instruments = [
    { name: "4-String Bass", fullLow: "E1", fullHigh: "G4", pracLow: "E1", pracHigh: "D4" },
    { name: "5-String Bass", fullLow: "B0", fullHigh: "G4", pracLow: "B0", pracHigh: "D4" },
    { name: "Acoustic Guitar", fullLow: "E2", fullHigh: "E6", pracLow: "E2", pracHigh: "A5" },
    { name: "Tenor Sax (Concert)", fullLow: "A♭2", fullHigh: "E6", pracLow: "B♭2", pracHigh: "C6" }
];

// Convert note names like "C4", "B♭2", "F#3" -> MIDI number
const noteMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function toMidi(note) {
    if (typeof note === "number") return note;
    const m = note.trim().match(/^([A-G])([#♯b♭]?)(-?\d+)$/);
    if (!m) throw new Error(`Invalid note: ${note}`);
    const acc = m[2] === "#" || m[2] === "♯" ? 1 : m[2] === "b" || m[2] === "♭" ? -1 : 0;
    return (Number(m[3]) + 1) * 12 + noteMap[m[1]] + acc;
}

const rows = instruments.map((d) => ({
    ...d,
    full0: toMidi(d.fullLow),
    full1: toMidi(d.fullHigh),
    prac0: toMidi(d.pracLow),
    prac1: toMidi(d.pracHigh)
}));

// 2. Layout & D3 scales
const width = 820;
const rowHeight = 42;
const margin = { top: 20, right: 24, bottom: 32, left: 150 };
const height = margin.top + margin.bottom + rows.length * rowHeight;

const x = d3.scaleLinear()
    .domain([21, 108]) // A0 (21) to C8 (108)
    .range([margin.left, width - margin.right]);

const y = d3.scaleBand()
    .domain(rows.map((d) => d.name))
    .range([margin.top, height - margin.bottom])
    .paddingInner(0.35);

const svg = d3.select("#chart")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("max-width", "100%")
    .style("height", "auto");

// 3. Octave gridlines & labels at C1..C8
const cNotes = [24, 36, 48, 60, 72, 84, 96, 108];
svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(
        d3.axisBottom(x)
            .tickValues(cNotes)
            .tickSize(-(height - margin.top - margin.bottom))
            .tickFormat((midi) => `C${midi / 12 - 1}`)
    );

// 4. Draw instrument rows
const g = svg.selectAll("g.inst")
    .data(rows)
    .join("g")
    .attr("class", "inst")
    .attr("transform", (d) => `translate(0, ${y(d.name)})`);

g.append("text")
    .attr("class", "label")
    .attr("x", margin.left - 12)
    .attr("y", y.bandwidth() / 2 + 4)
    .attr("text-anchor", "end")
    .text((d) => d.name);

// Full range bar
g.append("rect")
    .attr("x", (d) => x(d.full0))
    .attr("width", (d) => Math.max(2, x(d.full1) - x(d.full0)))
    .attr("height", y.bandwidth())
    .attr("rx", 3)
    .attr("fill", "#4a423a")
    .append("title")
    .text((d) => `${d.name} — Full: ${d.fullLow} to ${d.fullHigh}`);

// Practical range bar
g.append("rect")
    .attr("x", (d) => x(d.prac0))
    .attr("width", (d) => Math.max(2, x(d.prac1) - x(d.prac0)))
    .attr("height", y.bandwidth())
    .attr("rx", 3)
    .attr("fill", "#d97706")
    .append("title")
    .text((d) => `${d.name} — Practical: ${d.pracLow} to ${d.pracHigh}`);
