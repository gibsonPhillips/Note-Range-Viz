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
    prac1: parsePitch(d.pracHigh).midi,
    tint: d.color || defaultColor
  }));

  const width = 760;
  const rowHeight = 46;
  const barHeight = 16;
  const margin = { top: 44, right: 48, bottom: 32, left: 152 };
  const innerW = width - margin.left - margin.right;
  const innerH = rows.length * rowHeight;
  const height = margin.top + margin.bottom + innerH;

  // Tighter auto-fit domain rounded to octaves with a small buffer
  const minMidi = Math.floor((d3.min(rows, (d) => d.full0) - 2) / 12) * 12;
  const maxMidi = Math.ceil((d3.max(rows, (d) => d.full1) + 2) / 12) * 12;
  const domainLow = Math.max(0, minMidi);
  const domainHigh = Math.min(127, maxMidi);

  const x = d3.scaleLinear()
    .domain([domainLow, domainHigh])
    .range([margin.left, width - margin.right]);

  const y = d3.scaleBand()
    .domain(rows.map((_, i) => i))
    .range([margin.top, height - margin.bottom])
    .padding(0);

  const svg = container.append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("width", "100%")
    .style("height", "auto")
    .style("font-family", "system-ui, -apple-system, sans-serif")
    .style("overflow", "visible");

  // Compact top legend
  const legend = svg.append("g")
    .attr("transform", `translate(${margin.left}, 16)`);

  legend.append("rect")
    .attr("width", 18).attr("height", 8).attr("rx", 4).attr("y", -7)
    .attr("fill", "#d6cfc5").attr("fill-opacity", 0.25)
    .attr("stroke", "#d6cfc5").attr("stroke-opacity", 0.45);
  legend.append("text")
    .attr("x", 24).attr("y", 1)
    .attr("fill", "#a69c90").style("font-size", "11px").style("font-weight", "500")
    .text("Extended range");

  legend.append("rect")
    .attr("x", 122).attr("width", 18).attr("height", 8).attr("rx", 4).attr("y", -7)
    .attr("fill", defaultColor);
  legend.append("text")
    .attr("x", 146).attr("y", 1)
    .attr("fill", "#a69c90").style("font-size", "11px").style("font-weight", "500")
    .text("Practical range");

  // Subtle alternating row bands
  svg.selectAll("rect.zebra")
    .data(rows)
    .join("rect")
    .attr("x", 0)
    .attr("y", (_, i) => y(i))
    .attr("width", width)
    .attr("height", rowHeight)
    .attr("rx", 8)
    .attr("fill", (_, i) => (i % 2 === 0 ? "rgba(255,255,255,0.025)" : "transparent"));

  // Octave gridlines & labels
  // Semitone gridlines (drawn behind octave lines)
  const allNotes = d3.range(domainLow, domainHigh + 1);
  svg.append("g")
    .attr("class", "semitone-grid")
    .selectAll("line")
    .data(allNotes.filter((m) => m % 12 !== 0))
    .join("line")
    .attr("x1", (m) => x(m))
    .attr("x2", (m) => x(m))
    .attr("y1", margin.top)
    .attr("y2", height - margin.bottom)
    .attr("stroke", (m) => {
      // Slightly darker hint for black-key pitch classes (C#, D#, F#, G#, A#)
      const pc = ((m % 12) + 12) % 12;
      const isAccidental = [1, 3, 6, 8, 10].includes(pc);
      return isAccidental ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.045)";
    })
    .attr("stroke-width", 1);

  // Octave gridlines & labels
  const cNotes = allNotes.filter((m) => m % 12 === 0);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
        .tickValues(cNotes)
        .tickSize(-innerH)
        .tickPadding(10)
        .tickFormat((midi) => `C${midi / 12 - 1}`)
    )
    .call((g) => g.select(".domain").remove())
    .call((g) => g.selectAll("line")
      .attr("stroke", (m) => (m === 60 ? "rgba(243,239,232,0.28)" : "rgba(255,255,255,0.1)"))
      .attr("stroke-dasharray", (m) => (m === 60 ? "4 3" : null))
    )
    .call((g) => g.selectAll("text")
      .attr("fill", (m) => (m === 60 ? "#f3efe8" : "#8b8176"))
      .style("font-size", "10.5px")
      .style("font-weight", (m) => (m === 60 ? "600" : "400"))
      .style("font-variant-numeric", "tabular-nums")
    );


  // Instrument rows
  const rowGroups = svg.selectAll("g.inst")
    .data(rows)
    .join("g")
    .attr("class", "inst")
    .attr("transform", (_, i) => `translate(0, ${y(i)})`)
    .style("cursor", "default")
    .style("transition", "opacity 160ms ease");

  // Invisible hit area + hover focus
  rowGroups.append("rect")
    .attr("x", 0).attr("y", 0)
    .attr("width", width).attr("height", rowHeight)
    .attr("fill", "transparent");

  rowGroups
    .on("mouseenter", function () {
      rowGroups.style("opacity", 0.35);
      d3.select(this).style("opacity", 1);
    })
    .on("mouseleave", () => {
      rowGroups.style("opacity", 1);
    });

  // Instrument name label
  rowGroups.append("text")
    .attr("x", margin.left - 14)
    .attr("y", rowHeight / 2 + 4)
    .attr("text-anchor", "end")
    .attr("fill", "#f3efe8")
    .style("font-size", "12.5px")
    .style("font-weight", "500")
    .text((d) => d.name);

  const barY = (rowHeight - barHeight) / 2;
  const pillR = barHeight / 2;

  // Extended range pill (color-tinted)
  rowGroups.append("rect")
    .attr("x", (d) => x(d.full0))
    .attr("y", barY)
    .attr("width", (d) => Math.max(barHeight, x(d.full1) - x(d.full0)))
    .attr("height", barHeight)
    .attr("rx", pillR)
    .attr("fill", (d) => d.tint)
    .attr("fill-opacity", 0.22)
    .attr("stroke", (d) => d.tint)
    .attr("stroke-opacity", 0.48)
    .attr("stroke-width", 1)
    .append("title")
    .text((d) => `${d.name}\nPractical: ${d.pracLow} – ${d.pracHigh}\nExtended: ${d.fullLow} – ${d.fullHigh}`);

  // Practical range pill (solid)
  rowGroups.append("rect")
    .attr("x", (d) => x(d.prac0))
    .attr("y", barY)
    .attr("width", (d) => Math.max(barHeight, x(d.prac1) - x(d.prac0)))
    .attr("height", barHeight)
    .attr("rx", pillR)
    .attr("fill", (d) => d.tint)
    .append("title")
    .text((d) => `${d.name}\nPractical: ${d.pracLow} – ${d.pracHigh}\nExtended: ${d.fullLow} – ${d.fullHigh}`);

  // Subtle low/high pitch readouts flanking each full bar
  rowGroups.append("text")
    .attr("x", (d) => x(d.full0) - 7)
    .attr("y", rowHeight / 2 + 3.5)
    .attr("text-anchor", "end")
    .attr("fill", "#8b8176")
    .style("font-size", "9.5px")
    .style("font-variant-numeric", "tabular-nums")
    .text((d) => d.fullLow);

  rowGroups.append("text")
    .attr("x", (d) => x(d.full1) + 7)
    .attr("y", rowHeight / 2 + 3.5)
    .attr("text-anchor", "start")
    .attr("fill", "#8b8176")
    .style("font-size", "9.5px")
    .style("font-variant-numeric", "tabular-nums")
    .text((d) => d.fullHigh);
}