# 📈 MarketPulse — LSTM Stock Trend & Anomaly Detection Engine

**MarketPulse** is an interactive time-series forecasting and market anomaly detection web application powered by a **2-Layer Stacked LSTM** neural network trained on **619,040 S&P 500 historical trading records** across 505 companies.

🔗 **Live Demo:** [marketpulsesystem.vercel.app](https://marketpulsesystem.vercel.app)

---

## ✨ Key Features

- **📊 LSTM Price Trajectory Visualization:** Inspect actual vs. predicted closing price curves over a 60-day sequence window with live `R²`, `MAE`, and `RMSE` evaluation metrics.
- **🚨 Statistical Price & Volume Anomaly Detection:** Flags abnormal daily return surges/drops (`≥ 2.3σ` rolling 20-day volatility Z-score) and unusual trading volume spikes (`≥ 2.2x` baseline).
- **📂 Custom Time-Series CSV Screening:** Upload any `date,close,volume` CSV dataset directly in the browser for instant forecast fitting and anomaly flagging.
- **📸 Shareable Audit Reports:** Export a clean PNG summary report for any analyzed ticker or custom dataset.

---

## 🛠️ Tech Stack

- **Deep Learning & Data Pipeline:** Python, TensorFlow / Keras (Stacked LSTM), pandas, NumPy, scikit-learn
- **Web App & Visualization:** HTML5, CSS3, Vanilla JavaScript, Chart.js, HTML5 Canvas
- **Deployment:** Vercel

---

## 👤 Author

**Sowndarya Sree T**  
- GitHub: [@sowndaryasree](https://github.com/sowndaryasree)  
- Portfolio: [sowndaryasree.vercel.app](https://sowndaryasree.vercel.app)
