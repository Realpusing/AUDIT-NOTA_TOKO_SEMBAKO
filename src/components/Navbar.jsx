export default function Navbar({ setPage }) {
    return (
      <nav className="navbar">
        <h2>🏪 Toko Nota</h2>
        <div className="nav-buttons">
          <button onClick={() => setPage("dashboard")}>Dashboard</button>
          <button onClick={() => setPage("barang")}>Data Barang</button>
        </div>
      </nav>
    )
  }