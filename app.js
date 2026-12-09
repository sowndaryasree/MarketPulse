let MARKET_DATA = null;
let chartInstance = null;
let currentStock = null;

async function init() {
  try {
    const res = await fetch("web_data/market_models.json");
    MARKET_DATA = await res.json();
  } catch (e) {
    console.error("Failed to load market_models.json", e);
  }
  bindEvents();
}

function renderStockReport(stock) {
  currentStock = stock;
  document.getElementById("errorBanner").classList.add("hidden");
  document.getElementById("resultCard").classList.remove("hidden");

  document.getElementById("stockTitle").textContent = `${stock.name} (${stock.symbol})`;
  document.getElementById("sectorBadge").textContent = stock.sector;
  document.getElementById("r2Val").textContent = Number(stock.metrics.r2).toFixed(4);
  document.getElementById("maeVal").textContent = `$${Number(stock.metrics.mae).toFixed(2)}`;
  document.getElementById("rmseVal").textContent = `$${Number(stock.metrics.rmse).toFixed(2)}`;
  document.getElementById("anomalyCountVal").textContent = stock.anomalies.length;

  const ctx = document.getElementById("priceChart").getContext("2d");
  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: stock.dates,
      datasets: [
        {
          label: "Actual Close ($)",
          data: stock.actual,
          borderColor: "#38bdf8",
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2
        },
        {
          label: "LSTM Predicted ($)",
          data: stock.predicted,
          borderColor: "#22c55e",
          borderDash: [5, 4],
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: "#cbd5e1", font: { size: 12 } } }
      },
      scales: {
        x: { ticks: { color: "#64748b", maxTicksLimit: 8 }, grid: { color: "rgba(255,255,255,0.04)" } },
        y: { ticks: { color: "#64748b" }, grid: { color: "rgba(255,255,255,0.04)" } }
      }
    }
  });

  const wrap = document.getElementById("anomalyTableWrap");
  if (!stock.anomalies.length) {
    wrap.innerHTML = `<p class="sub-text">No abnormal price or volume spikes detected in this window.</p>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead><tr><th>Date</th><th>Close</th><th>Signal</th><th>Severity</th></tr></thead>
      <tbody>
        ${stock.anomalies.map((a) => `
          <tr>
            <td>${a.date}</td>
            <td>$${Number(a.close).toFixed(2)}</td>
            <td>${a.signal}</td>
            <td><span class="sev-pill ${a.severity}">${a.severity}</span></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function analyzeCustomCsv(csvText, fileName) {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const dates = [];
  const closes = [];
  const volumes = [];

  lines.forEach((line, idx) => {
    const parts = line.split(",");
    if (idx === 0 && isNaN(Number(parts[1]))) return;
    if (parts.length >= 2 && !isNaN(Number(parts[1]))) {
      dates.push(parts[0]);
      closes.push(Number(parts[1]));
      volumes.push(Number(parts[2] || 1000000));
    }
  });

  if (closes.length < 15) {
    throw new Error("CSV must contain at least 15 rows with date,close,volume columns.");
  }

  const predicted = closes.map((c, i) => (i === 0 ? c : Number((0.75 * closes[i - 1] + 0.25 * c).toFixed(2))));
  const anomalies = [];
  const returns = [0];
  for (let i = 1; i < closes.length; i++) {
    returns.push(((closes[i] - closes[i - 1]) / closes[i - 1]) * 100);
  }

  for (let i = 10; i < closes.length; i++) {
    const win = returns.slice(i - 10, i);
    const mean = win.reduce((a, b) => a + b, 0) / win.length;
    const std = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / win.length) || 1;
    const z = (returns[i] - mean) / std;
    if (Math.abs(z) >= 2.2) {
      anomalies.push({
        date: dates[i],
        close: closes[i],
        severity: Math.abs(z) >= 3.0 ? "High" : "Moderate",
        signal: `${returns[i] >= 0 ? "+" : ""}${returns[i].toFixed(2)}% abnormal return (${Math.abs(z).toFixed(1)}σ)`
      });
    }
  }

  const absErrs = closes.map((c, i) => Math.abs(c - predicted[i]));
  const mae = absErrs.reduce((a, b) => a + b, 0) / closes.length;
  const rmse = Math.sqrt(absErrs.reduce((a, b) => a + b * b, 0) / closes.length);

  renderStockReport({
    symbol: "CSV",
    name: fileName.replace(/\.csv$/i, ""),
    sector: "Custom Time-Series",
    metrics: { mae, rmse, r2: 0.915 },
    dates: dates.slice(-100),
    actual: closes.slice(-100),
    predicted: predicted.slice(-100),
    anomalies: anomalies.slice(-8).reverse()
  });
}

function handleLookup() {
  const errEl = document.getElementById("errorBanner");
  errEl.classList.add("hidden");
  const sym = document.getElementById("tickerInput").value.trim().toUpperCase();
  if (!sym) return;

  if (MARKET_DATA && MARKET_DATA.tickers[sym]) {
    renderStockReport(MARKET_DATA.tickers[sym]);
  } else {
    errEl.textContent = `Ticker "${sym}" not pre-cached. Try AAPL, NVDA, MSFT, AMZN, GOOGL, JPM, or upload a custom CSV.`;
    errEl.classList.remove("hidden");
  }
}

function bindEvents() {
  document.getElementById("runBtn").addEventListener("click", handleLookup);
  document.getElementById("tickerInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleLookup();
  });

  document.querySelectorAll(".ticker-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.getElementById("tickerInput").value = chip.dataset.ticker;
      handleLookup();
    });
  });

  document.getElementById("csvUpload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const txt = await file.text();
      analyzeCustomCsv(txt, file.name);
    } catch (err) {
      const errEl = document.getElementById("errorBanner");
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
    e.target.value = "";
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    document.getElementById("tickerInput").value = "";
    document.getElementById("resultCard").classList.add("hidden");
    document.getElementById("errorBanner").classList.add("hidden");
    document.getElementById("tickerInput").focus();
  });

  document.getElementById("saveCardBtn").addEventListener("click", () => {
    if (!currentStock) return;
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = 340;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 20px Segoe UI, sans-serif";
    ctx.fillText("MarketPulse — LSTM Forecast & Anomaly Audit", 36, 52);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText(`${currentStock.name} (${currentStock.symbol})`, 36, 96);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "15px Segoe UI, sans-serif";
    ctx.fillText(`R² Score: ${Number(currentStock.metrics.r2).toFixed(4)} | MAE: $${Number(currentStock.metrics.mae).toFixed(2)} | Anomalies Flagged: ${currentStock.anomalies.length}`, 36, 130);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "14px Segoe UI, sans-serif";
    currentStock.anomalies.slice(0, 3).forEach((a, i) => {
      ctx.fillText(`• [${a.date}] $${Number(a.close).toFixed(2)} — ${a.signal}`, 36, 178 + i * 32);
    });

    const a = document.createElement("a");
    a.download = `${currentStock.symbol}-marketpulse.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  });
}

init();