export function renderChart({ containerSelector, items, parsePitch, defaultColor = "#d97706" }) {
  const d3 = window.d3;
  const container = d3.select(containerSelector);
  container.selectAll("*").remove();
  if (!d3 || !items?.length) return;

  const rows = items.map((d) => ({
    ...d,
    full0: parsePitch(d.fullLow).midi,
    full1: parsePitch(d.fullHigh).midi,
    prac0: parsePitch(d.pracLow).midi,
    prac1: parsePitch(d.pracHigh).midi
  }));

  const width = 600;
  const rowHeight = 36;
  const margin = { top: 16, right: 16, bottom: 28, left: 130 };
  const height = margin.top + margin.bottom + rows.length * rowHeight;

  const minMidi = Math.floor(d3.min(rows, (d) => d.full0) / 12) * 12;
  const maxMidi = Math.ceil(d3.max(rows, (d) => d.full1) / 12) * 12;

  const x = d3.scaleLinear()
    .domain([Math.min(21, minMidi), Math.max(108, maxMidi)])
    .range([margin.left, width - margin.right]);

  const y = d3.scaleBand()
    .domain(rows.map((_, i) => i))
    .range([margin.top, height - margin.bottom])
    .paddingInner(0.35);

  const svg = container.append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("width", "100%")
    .style("height", "auto");

  const cNotes = [];
  for (let m = 24; m <= 108; m += 12) cNotes.push(m);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
        .tickValues(cNotes)
        .tickSize(-(height - margin.top - margin.bottom))
        .tickFormat((midi) => `C${midi / 12 - 1}`)
    )
    .call((g) => g.select(".domain").remove())
    .call((g) => g.selectAll("line").attr("stroke", "#332e29"))
    .call((g) => g.selectAll("text").attr("fill", "#a69c90").style("font-size", "10px"));

  const g = svg.selectAll("g.inst")
    .data(rows)
    .join("g")
    .attr("class", "inst")
    .attr("transform", (_, i) => `translate(0, ${y(i)})`);

  g.append("text")
    .attr("x", margin.left - 10)
    .attr("y", y.bandwidth() / 2 + 4)
    .attr("text-anchor", "end")
    .attr("fill", "#f3efe8")
    .style("font-size", "12px")
    .text((d) => d.name);

  g.append("rect")
    .attr("x", (d) => x(d.full0))
    .attr("width", (d) => Math.max(2, x(d.full1) - x(d.full0)))
    .attr("height", y.bandwidth())
    .attr("rx", 3)
    .attr("fill", "#4a423a")
    .append("title")
    .text((d) => `${d.name} — Extended: ${d.fullLow} to ${d.fullHigh}`);

  g.append("rect")
    .attr("x", (d) => x(d.prac0))
    .attr("width", (d) => Math.max(2, x(d.prac1) - x(d.prac0)))
    .attr("height", y.bandwidth())
    .attr("rx", 3)
    .attr("fill", (d) => d.color || defaultColor)
    .append("title")
    .text((d) => `${d.name} — Practical: ${d.pracLow} to ${d.pracHigh}`);
}