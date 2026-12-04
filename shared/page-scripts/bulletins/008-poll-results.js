// ── DONNÉES DU SONDAGE (résultats réels du poll #007) ──
const pollData = [
    { label: "Reworks de fruits",           pct: 22, color: "#e05c5c" },
    { label: "Optimisation / Plus de lag",  pct: 19, color: "#5c8ee0" },
    { label: "Nouveau contenu",             pct: 13, color: "#e0a85c" },
    { label: "Rework des îles / Map",       pct: 10, color: "#5cc4e0" },
    { label: "Système de Crews 2.0",        pct:  8, color: "#a05ce0" },
    { label: "Styles de combat",            pct:  7, color: "#5ce07a" },
    { label: "Quêtes & progression",        pct:  6, color: "#e0d45c" },
    { label: "Bounty / Réputation",         pct:  5, color: "#e08c5c" },
    { label: "Équilibrage PvP",             pct:  4, color: "#5ce0c4" },
    { label: "Sous-classes / GUI",          pct:  3, color: "#c45ce0" },
    { label: "Autres",                      pct:  3, color: "#aaaaaa" },
];

// ── DESSIN DU PIE CHART ──
const canvas = document.getElementById("pollChart");
const ctx = canvas.getContext("2d");
const cx = canvas.width / 2, cy = canvas.height / 2, r = 82;
const tooltip = document.getElementById("chartTooltip");

const slices = [];
let startAngle = -Math.PI / 2;
pollData.forEach(d => {
    const angle = (d.pct / 100) * 2 * Math.PI;
    slices.push({ ...d, start: startAngle, end: startAngle + angle });
    startAngle += angle;
});

function drawChart(hovered = -1) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    slices.forEach((s, i) => {
        ctx.beginPath();
        const offset = i === hovered ? 6 : 0;
        const midA = (s.start + s.end) / 2;
        ctx.moveTo(cx + Math.cos(midA) * offset, cy + Math.sin(midA) * offset);
        ctx.arc(cx + Math.cos(midA) * offset, cy + Math.sin(midA) * offset, r, s.start, s.end);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

drawChart();

canvas.addEventListener("mousemove", e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left - cx;
    const my = e.clientY - rect.top - cy;
    const dist = Math.sqrt(mx * mx + my * my);
    let found = -1;
    if (dist <= r) {
        let angle = Math.atan2(my, mx);
        slices.forEach((s, i) => {
            let start = s.start, end = s.end;
            if (angle >= start && angle < end) found = i;
            if (start < -Math.PI / 2 && angle >= start + 2 * Math.PI) found = i;
        });
    }
    drawChart(found);
    if (found >= 0) {
        const s = slices[found];
        tooltip.textContent = `${s.label} : ${s.pct}%`;
        tooltip.style.display = "block";
        tooltip.style.left = (e.clientX - rect.left) + "px";
        tooltip.style.top  = (e.clientY - rect.top) + "px";
    } else {
        tooltip.style.display = "none";
    }
});
canvas.addEventListener("mouseleave", () => {
    drawChart();
    tooltip.style.display = "none";
});

// ── LÉGENDE ──
const legend = document.getElementById("pollLegend");
pollData.forEach(d => {
    const item = document.createElement("div");
    item.className = "legend-item";
    item.innerHTML = `<div class="legend-dot" style="background:${d.color}"></div>
        <span><strong>${d.pct}%</strong> — ${d.label}</span>`;
    legend.appendChild(item);
});
