import { useState } from "react"
import Navbar from "./components/Navbar"
import Dashboard from "./pages/Dashboard"
import Barang from "./pages/Barang"
import "./App.css"

function App() {
  const [page, setPage] = useState("dashboard")

  return (
    <>
      <Navbar setPage={setPage} />
      <div className="container">
        {page === "dashboard" && <Dashboard />}
        {page === "barang" && <Barang />}
      </div>
    </>
  )
}

export default App
