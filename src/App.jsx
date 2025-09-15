import { useState } from "react";
import jsPDF from "jspdf";
import "jspdf-autotable";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import "./App.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

// Utilidades de fecha
const hoyISO = () => new Date().toISOString().slice(0, 10);
const getMonday = (d = new Date()) => {
  const x = new Date(d);
  const day = x.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // lunes como inicio
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
};
const getSunday = (d = new Date()) => {
  const m = getMonday(d);
  const s = new Date(m);
  s.setDate(m.getDate() + 6);
  s.setHours(23, 59, 59, 999);
  return s;
};
const toISO = (date) => new Date(date).toISOString().slice(0, 10);
const fmtES = (iso) => new Date(iso).toLocaleDateString("es-MX");

function App() {
  const [gastos, setGastos] = useState([]);
  const [descripcion, setDescripcion] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaGasto, setFechaGasto] = useState(hoyISO());
  const [presupuesto, setPresupuesto] = useState("");

  // Rango seleccionable
  const [desde, setDesde] = useState(toISO(getMonday()));
  const [hasta, setHasta] = useState(toISO(getSunday()));

  const agregarGasto = () => {
    if (!descripcion || !monto) return;
    setGastos([...gastos, { descripcion, monto: parseFloat(monto), fecha: fechaGasto }]);
    setDescripcion("");
    setMonto("");
    setFechaGasto(hoyISO());
  };

  // Borrar gastos del periodo actual (rango seleccionado)
  const borrarPeriodo = () => {
    const ok = window.confirm(
      "¿Borrar todos los gastos del periodo seleccionado y reiniciar el presupuesto?"
    );
    if (!ok) return;
    setGastos((prev) => prev.filter((g) => !(g.fecha >= desde && g.fecha <= hasta)));
    setPresupuesto("");
  };

  // Reiniciar TODO (todas las semanas)
  const reiniciarTodo = () => {
    const ok = window.confirm("¿Reiniciar todo (todos los gastos y presupuesto)?");
    if (!ok) return;
    setGastos([]);
    setPresupuesto("");
  };

  // Filtrar por rango
  const gastosFiltrados = gastos.filter((g) => {
    if (!g.fecha) return true;
    return g.fecha >= desde && g.fecha <= hasta;
  });

  const totalGastos = gastosFiltrados.reduce((acc, g) => acc + g.monto, 0);
  const restante = presupuesto ? presupuesto - totalGastos : null;

  const generarPDF = () => {
    const doc = new jsPDF();
    // Logo cuadrado, escalado 50% más grande en ambos ejes
    doc.addImage("/Logo.png.PNG", "PNG", 120, 5, 75, 75);
    doc.setFontSize(16);
    doc.text("Reporte de Gastos Semanales", 14, 20);
    doc.setFontSize(12);
    doc.text("Periodo: " + fmtES(desde) + " - " + fmtES(hasta), 14, 30);

    doc.autoTable({
      head: [["Fecha", "Descripción", "Monto"]],
      body: gastosFiltrados.map((g) => [fmtES(g.fecha), g.descripcion, `$${g.monto.toFixed(2)}`]),
      startY: 80,
    });
    doc.text(`Total Gastos: $${totalGastos.toFixed(2)}`, 14, doc.lastAutoTable.finalY + 10);
    if (presupuesto) {
      doc.text(`Presupuesto Semanal: $${presupuesto}`, 14, doc.lastAutoTable.finalY + 20);
      doc.text(`Restante: $${restante}`, 14, doc.lastAutoTable.finalY + 30);
    }
    doc.save("reporte_gastos.pdf");
  };

  // Gráfica: barras apiladas por gasto dentro de "Total Gastos"
  const data = {
    labels: ["Total Gastos", "Presupuesto", "Restante"],
    datasets: [
      ...gastosFiltrados.map((g, i) => ({
        label: `${g.descripcion} ($${g.monto})`,
        data: [g.monto, 0, 0],
        backgroundColor: `hsl(${(i * 60) % 360}, 70%, 60%)`,
        stack: "Gastos",
      })),
      {
        label: "Presupuesto",
        data: [0, presupuesto || 0, 0],
        backgroundColor: "rgba(46, 204, 113, 0.6)",
      },
      {
        label: "Restante",
        data: [0, 0, restante >= 0 ? restante : 0],
        backgroundColor: "rgba(52, 152, 219, 0.6)",
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: { position: "top" },
      tooltip: {
        callbacks: {
          label: function (context) {
            const total = totalGastos || 1; // evitar división por 0
            const value = context.parsed.y;
            const porcentaje = ((value / total) * 100).toFixed(1);
            return `${context.dataset.label}: $${value} (${porcentaje}%)`;
          },
        },
      },
    },
  };

  return (
    <div className="app-container">
      <img src="/Logo.png.PNG" alt="Logo Inprocessa" className="logo" style={{ width: "225px", height: "225px" }} />
      <h1 className="titulo">Registro de Gastos Semanales</h1>
      <h4 style={{ marginTop: -10, color: '#555' }}>Periodo: {fmtES(desde)} - {fmtES(hasta)}</h4>

      {/* Selector de rango */}
      <div className="inputs" style={{ marginTop: 10 }}>
        <label>Desde: <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta: <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
      </div>

      {/* Alta de gasto con fecha */}
      <div className="inputs">
        <input
          type="text"
          placeholder="Descripción"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
        <input
          type="number"
          placeholder="Monto"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
        />
        <input
          type="date"
          value={fechaGasto}
          onChange={(e) => setFechaGasto(e.target.value)}
          title="Fecha del gasto"
        />
        <button onClick={agregarGasto}>Agregar Gasto</button>
      </div>

      <div className="presupuesto">
        <input
          type="number"
          placeholder="Presupuesto semanal"
          value={presupuesto}
          onChange={(e) => setPresupuesto(parseFloat(e.target.value))}
        />
      </div>

      <h2>Total Gastos: ${totalGastos.toFixed(2)}</h2>
      {presupuesto && (
        <h3 className={restante < 0 ? "alerta" : "ok"}>Restante: ${restante.toFixed(2)}</h3>
      )}

      <div className="grafica">
        <Bar data={data} options={options} />
      </div>

      <div className="inputs" style={{ gap: 12, marginTop: 12 }}>
        <button onClick={borrarPeriodo} style={{ background: '#e74c3c', color: '#fff' }}>
          Borrar semana (rango)
        </button>
        <button onClick={reiniciarTodo} style={{ background: '#7f8c8d', color: '#fff' }}>
          Reiniciar todo
        </button>
      </div>

      <button className="pdf-btn" onClick={generarPDF} style={{ marginTop: 12 }}>Generar Reporte PDF</button>
    </div>
  );
}

export default App;
