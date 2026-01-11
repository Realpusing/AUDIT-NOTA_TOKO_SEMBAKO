import StatCard from "../components/StatCard"

export default function Dashboard() {
  return (
    <>
      <h2>📊 Dashboard</h2>

      <div className="stats">
        <StatCard title="✔ Nota Dibayar" value="32 Nota" />
        <StatCard title="⏳ Belum Dibayar" value="Rp 14.250.000" />
        <StatCard title="💎 Barang Termahal" value="Rokok Esse (45k)" />
        <StatCard title="📦 Total Item" value="3.428 Item" />
      </div>

      <h3>💎 Barang Termahal</h3>
      <ul className="list">
        <li>Rokok Esse Double — Rp45.000</li>
        <li>Rokok Marlboro — Rp53.000</li>
        <li>Marjan Syrup — Rp24.000</li>
        <li>Beras Premium — Rp18.000</li>
      </ul>
    </>
  )
}
