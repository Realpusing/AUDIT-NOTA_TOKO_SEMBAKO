import { useState, useEffect } from "react"
import { supabase } from "../supabase"
import "./Barang.css" 

// --- ICON COMPONENTS ---
const EyeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
)

const TrashIconSmall = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2-2v2"></path>
  </svg>
)

const PencilIconSmall = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
  </svg>
)

export default function Barang() {
  const [search, setSearch] = useState("")
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")
  
  // State Modal Detail (Riwayat)
  const [selectedItem, setSelectedItem] = useState(null)
  const [riwayatList, setRiwayatList] = useState([])
  const [loadingRiwayat, setLoadingRiwayat] = useState(false)

  // State Modal Tambah Barang
  const [showAddModal, setShowAddModal] = useState(false)
  const [newItem, setNewItem] = useState({
    nomor_nota: "", 
    tanggal_masuk: new Date().toISOString().split('T')[0],
    nama_barang: "",
    jumlah: "",
    satuan: "Dos",
    jumlah_per_satuan: "",
    harga_modal: "",
    harga_partai: "",
    harga_jual_dos: "",
    harga_jual_ecer: "",
    is_lunas_awal: false
  })
  
  // State Autocomplete (Saran Nama Barang)
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  // --- STATE BARU: Autocomplete Nota ---
  const [notaSuggestions, setNotaSuggestions] = useState([])
  const [showNotaSuggestions, setShowNotaSuggestions] = useState(false)

  // State PPN Button (Toggle)
  const [isPPNActive, setIsPPNActive] = useState(false)

  // State Edit
  const [showEditModal, setShowEditModal] = useState(false)
  const [editItem, setEditItem] = useState(null) 
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ambilBarang()
  }, [])

  // --- AMBIL DATA UTAMA ---
  async function ambilBarang() {
    const { data: barang, error } = await supabase
      .from('barang')
      .select(`
        *,
        nota:nota_id (
            id,
            nomor_nota,
            status_lunas
        )
      `)
      .order('tanggal_masuk', { ascending: false })

    if (error) {
      console.error(error)
      setErrorMsg('Gagal mengambil data')
    } else {
      const uniqueItems = []
      const seenKeys = new Set()

      barang.forEach((item) => {
        const cleanName = item.nama_barang.trim().toLowerCase()
        const cleanSatuan = item.satuan.trim().toLowerCase()
        const compositeKey = `${cleanName}|${cleanSatuan}|${item.jumlah_per_satuan}`
        
        if (!seenKeys.has(compositeKey)) {
          seenKeys.add(compositeKey)
          uniqueItems.push(item)
        }
      })

      uniqueItems.sort((a, b) => a.nama_barang.localeCompare(b.nama_barang))
      setData(uniqueItems)
    }
    setLoading(false)
  }

  // --- AMBIL RIWAYAT ---
  async function fetchRiwayat(item) {
    setLoadingRiwayat(true)
    const { data: history, error } = await supabase
      .from('barang')
      .select(`
        *,
        nota:nota_id (
            id,
            nomor_nota,
            status_lunas
        )
      `)
      .ilike('nama_barang', item.nama_barang.trim()) 
      .ilike('satuan', item.satuan.trim())
      .eq('jumlah_per_satuan', item.jumlah_per_satuan)
      .order('tanggal_masuk', { ascending: false })
      .limit(50)
      
    if (!error) {
      setRiwayatList(history)
    }
    setLoadingRiwayat(false)
  }

  const handleOpenModal = (item) => {
    setSelectedItem(item)
    setRiwayatList([]) 
    fetchRiwayat(item)
  }

  // --- FUNGSI TOGGLE STATUS LUNAS (BY NOTA) ---
  async function toggleLunasNota(notaId, currentStatus) {
    if(!notaId) {
        alert("Data lama tidak memiliki Nota ID. Hapus dan input ulang jika perlu.")
        return
    }

    const newStatus = !currentStatus
    
    // Optimistic Update UI
    setRiwayatList(prev => prev.map(item => {
        if (item.nota && item.nota.id === notaId) {
            return { 
                ...item, 
                nota: { ...item.nota, status_lunas: newStatus } 
            }
        }
        return item
    }))

    // Update DB
    const { error } = await supabase
        .from('nota')
        .update({ status_lunas: newStatus })
        .eq('id', notaId)

    if (error) {
        alert("Gagal update status nota: " + error.message)
        fetchRiwayat(selectedItem) 
    }
  }

  async function handleDeleteRiwayat(id, tanggal) {
    if (window.confirm(`Yakin ingin menghapus item tanggal ${tanggal}?`)) {
      try {
        const { error } = await supabase.from('barang').delete().eq('id', id)
        if (error) throw error

        setRiwayatList(prev => prev.filter(item => item.id !== id))
        ambilBarang() 
        if (riwayatList.length <= 1) setSelectedItem(null)

      } catch (error) {
        alert("Gagal menghapus: " + error.message)
      }
    }
  }

  // --- LOGIC INPUT & AUTOCOMPLETE ---
  const handleInputChange = async (e) => {
    const { name, value, type, checked } = e.target
    const val = type === 'checkbox' ? checked : value
    setNewItem(prev => ({ ...prev, [name]: val }))

    // 1. AUTOCOMPLETE NAMA BARANG (DARI DATA LOKAL)
    if (name === "nama_barang") {
        if (value.length > 0) {
            const matches = data.filter(item => 
                item.nama_barang.toLowerCase().includes(value.toLowerCase())
            )
            setSuggestions(matches)
            setShowSuggestions(true)
        } else {
            setShowSuggestions(false)
        }
    }

    // 2. AUTOCOMPLETE NOTA (DARI DATABASE SUPABASE)
    if (name === "nomor_nota") {
        if (value.length > 1) { // Cari setelah ketik 2 huruf
            const { data: notas } = await supabase
                .from('nota')
                .select('nomor_nota, tanggal_nota, status_lunas')
                .ilike('nomor_nota', `%${value}%`)
                .order('tanggal_nota', { ascending: false })
                .limit(5)
            
            if (notas) {
                setNotaSuggestions(notas)
                setShowNotaSuggestions(true)
            }
        } else {
            setShowNotaSuggestions(false)
        }
    }
  }

  // PILIH SARAN BARANG
  const handleSelectSuggestion = (suggestedItem) => {
      setNewItem(prev => ({
          ...prev,
          nama_barang: suggestedItem.nama_barang,
          satuan: suggestedItem.satuan,
          jumlah_per_satuan: suggestedItem.jumlah_per_satuan
      }))
      setShowSuggestions(false)
  }

  // PILIH SARAN NOTA (LOGIC SAMA SEPERTI BARANG)
  const handleSelectNota = (nota) => {
    setNewItem(prev => ({
        ...prev,
        nomor_nota: nota.nomor_nota,
        // Otomatis isi tanggal sesuai nota yang dipilih
        tanggal_masuk: nota.tanggal_nota, 
        // Otomatis set lunas sesuai nota yang dipilih
        is_lunas_awal: nota.status_lunas 
    }))
    setShowNotaSuggestions(false)
  }

  const togglePPN = () => {
    const currentVal = parseFloat(newItem.harga_modal) || 0
    if (currentVal === 0) return

    if (!isPPNActive) {
        const withPPN = currentVal * 1.11
        setNewItem({ ...newItem, harga_modal: Math.round(withPPN) })
        setIsPPNActive(true)
    } else {
        const original = currentVal / 1.11
        setNewItem({ ...newItem, harga_modal: Math.round(original) })
        setIsPPNActive(false)
    }
  }

  const applyRecommendation = (type, price) => {
    if (type === 'dos') {
        setNewItem({ ...newItem, harga_jual_dos: price })
    } else if (type === 'ecer') {
        setNewItem({ ...newItem, harga_jual_ecer: price })
    }
  }

  // --- SIMPAN BARANG ---
  async function handleSimpanBarang(e) {
    e.preventDefault()
    setSaving(true)

    if (!newItem.nomor_nota) {
        alert("Nomor Nota wajib diisi!")
        setSaving(false)
        return
    }

    const cleanName = newItem.nama_barang.trim()
    const cleanSatuan = newItem.satuan.trim()
    const cleanNota = newItem.nomor_nota.trim().toUpperCase()

    const jumlah = parseFloat(newItem.jumlah) || 0
    const isi = parseFloat(newItem.jumlah_per_satuan) || 1
    const totalModal = parseFloat(newItem.harga_modal) || 0
    const modalPerDos = jumlah > 0 ? totalModal / jumlah : 0
    const modalPerItem = isi > 0 ? modalPerDos / isi : 0

    try {
        // CEK ATAU BUAT NOTA
        let notaIdToUse = null
        const { data: existingNota } = await supabase
            .from('nota')
            .select('id')
            .eq('nomor_nota', cleanNota)
            .single()

        if (existingNota) {
            notaIdToUse = existingNota.id
        } else {
            const { data: newNota, error: createError } = await supabase
                .from('nota')
                .insert([{ 
                    nomor_nota: cleanNota, 
                    tanggal_nota: newItem.tanggal_masuk,
                    status_lunas: newItem.is_lunas_awal 
                }])
                .select()
                .single()
            if (createError) throw createError
            notaIdToUse = newNota.id
        }

        // SIMPAN BARANG
        const { error: barangError } = await supabase
            .from('barang')
            .insert([{
                tanggal_masuk: newItem.tanggal_masuk,
                nama_barang: cleanName,
                jumlah: jumlah,
                satuan: cleanSatuan,
                jumlah_per_satuan: isi,
                harga_modal: totalModal,
                harga_modal_dos: modalPerDos,
                harga_modal_per_item: modalPerItem,
                harga_partai: parseFloat(newItem.harga_partai) || 0,
                harga_jual_dos: parseFloat(newItem.harga_jual_dos) || 0,
                harga_jual_ecer: parseFloat(newItem.harga_jual_ecer) || 0,
                nota_id: notaIdToUse,
                lunas: newItem.is_lunas_awal 
            }])

        if (barangError) throw barangError

        alert(`Berhasil! Barang ditambahkan ke Nota: ${cleanNota}`)
        setShowAddModal(false)
        setIsPPNActive(false)
        
        setNewItem({
            nomor_nota: "", 
            tanggal_masuk: new Date().toISOString().split('T')[0],
            nama_barang: "", jumlah: "", satuan: "Dos", jumlah_per_satuan: "",
            harga_modal: "", harga_partai: "", harga_jual_dos: "", harga_jual_ecer: "",
            is_lunas_awal: false
        })
        ambilBarang()

    } catch (err) {
        alert("Terjadi kesalahan: " + err.message)
    } finally {
        setSaving(false)
    }
  }

  // --- LOGIC EDIT ---
  const handleEditClick = (riwayat) => {
    setEditItem(riwayat)
    setShowEditModal(true)
  }

  const handleEditInputChange = (e) => {
    setEditItem({ ...editItem, [e.target.name]: e.target.value })
  }

  async function handleUpdateRiwayat(e) {
    e.preventDefault()
    setSaving(true)

    const cleanName = editItem.nama_barang.trim()
    const cleanSatuan = editItem.satuan.trim()
    const jumlah = parseFloat(editItem.jumlah) || 0
    const isi = parseFloat(editItem.jumlah_per_satuan) || 1
    const totalModal = parseFloat(editItem.harga_modal) || 0
    const modalPerDos = jumlah > 0 ? totalModal / jumlah : 0
    const modalPerItem = isi > 0 ? modalPerDos / isi : 0

    const { error } = await supabase
      .from('barang')
      .update({
        tanggal_masuk: editItem.tanggal_masuk,
        nama_barang: cleanName,
        jumlah: jumlah,
        satuan: cleanSatuan,
        jumlah_per_satuan: isi,
        harga_modal: totalModal,
        harga_modal_dos: modalPerDos,
        harga_modal_per_item: modalPerItem,
        harga_partai: parseFloat(editItem.harga_partai) || 0,
        harga_jual_dos: parseFloat(editItem.harga_jual_dos) || 0,
        harga_jual_ecer: parseFloat(editItem.harga_jual_ecer) || 0
      })
      .eq('id', editItem.id)

    if (error) {
      alert("Gagal update: " + error.message)
    } else {
      alert("Data berhasil diperbarui!")
      setShowEditModal(false)
      fetchRiwayat(selectedItem)
      ambilBarang()
    }
    setSaving(false)
  }

  const formatRp = (angka) => "Rp " + (angka?.toLocaleString('id-ID') || "0")

  // Helper Calculator
  const tempJumlah = parseFloat(newItem.jumlah) || 1
  const tempIsi = parseFloat(newItem.jumlah_per_satuan) || 1
  const tempTotalModal = parseFloat(newItem.harga_modal) || 0
  const estimatedModalDos = tempJumlah > 0 ? tempTotalModal / tempJumlah : 0
  const estimatedModalEcer = (tempIsi > 0 && estimatedModalDos > 0) ? estimatedModalDos / tempIsi : 0
  const margins = [1000, 2000, 3000, 5000]

  if (loading) return <div className="loading-container">Loading...</div>
  if (errorMsg) return <div className="error-container">{errorMsg}</div>

  return (
    <div className="main-container">
      <div className="top-header">
        <h1>Sistem Stok & Riwayat Barang</h1>
      </div>

      <div className="content-wrapper">
        <div className="toolbar-container">
            <div className="search-container" style={{flex: 1, marginBottom: 0}}>
                <span className="search-icon">🔍</span>
                <input
                    type="text"
                    placeholder="Cari Nama Barang..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="search-input"
                />
            </div>
            <button className="add-btn" onClick={() => setShowAddModal(true)}>+ Tambah Barang</button>
        </div>

        {/* --- TABEL UTAMA --- */}
        <div className="table-responsive" style={{marginTop: '20px'}}>
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>No</th>
                <th>Nama Barang</th>
                <th style={{ width: '150px' }}>Jumlah Stok</th>
                <th style={{ width: '150px' }}>Harga Dos/Karung</th>
                <th style={{ width: '150px' }}>Harga Jual Ecer</th>
                <th style={{ width: '80px', textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data
                .filter((item) => item.nama_barang.toLowerCase().includes(search.toLowerCase()))
                .map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}.</td>
                    <td className="item-name">{item.nama_barang}</td>
                    <td><span style={{fontWeight:'bold'}}>{item.jumlah}</span> {item.satuan}</td>
                    <td style={{ fontWeight: 'bold', color: '#198754' }}>{formatRp(item.harga_jual_dos)}</td>
                    <td style={{ fontWeight: 'bold', color: '#fd7e14' }}>{formatRp(item.harga_jual_ecer)}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button 
                        className="btn-icon-view" 
                        onClick={() => handleOpenModal(item)}
                        title="Lihat Riwayat"
                      >
                        <EyeIcon />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- MODAL INPUT BARANG --- */}
      {showAddModal && (
         <div className="modal-overlay">
         <div className="modal-content modal-lg">
           <div className="modal-header">
             <h3>➕ Tambah Data Barang (Per Nota)</h3>
             <button className="close-btn" onClick={() => setShowAddModal(false)}>&times;</button>
           </div>
           <form onSubmit={handleSimpanBarang}>
               <div className="modal-body">
                   <div className="form-grid">
                       
                       {/* --- INPUT NOTA (DENGAN AUTOCOMPLETE & DESAIN SAMA DENGAN NAMA BARANG) --- */}
                       <div className="form-group-row" style={{backgroundColor: '#e9ecef', padding: '10px', borderRadius: '5px', marginBottom:'15px'}}>
                           
                           {/* KOLOM NOTA */}
                           <div className="form-group" style={{position:'relative'}}>
                               <label style={{color: '#0d6efd', fontWeight: 'bold'}}>📜 Nomor Nota / Faktur (PK)</label>
                               <input 
                                   type="text" 
                                   name="nomor_nota" 
                                   placeholder="Ketik utk cari nota lama..." 
                                   value={newItem.nomor_nota} 
                                   onChange={handleInputChange} 
                                   onBlur={() => setTimeout(() => setShowNotaSuggestions(false), 200)}
                                   autoComplete="off"
                                   required 
                                   style={{fontWeight: 'bold', border: '2px solid #0d6efd'}}
                               />
                               
                               {/* DROPDOWN NOTA (STYLE SAMA PERSIS DENGAN NAMA BARANG) */}
                               {showNotaSuggestions && notaSuggestions.length > 0 && (
                                   <ul style={{
                                           position: 'absolute', top: '100%', left: 0, right: 0,
                                           backgroundColor: 'white', border: '1px solid #ccc',
                                           borderRadius: '4px', maxHeight: '200px', overflowY: 'auto',
                                           zIndex: 1000, listStyle: 'none', padding: 0, margin: 0,
                                           boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                                   }}>
                                           {notaSuggestions.map((nota, idx) => (
                                               <li 
                                                   key={idx}
                                                   onClick={() => handleSelectNota(nota)}
                                                   style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #eee' }}
                                                   onMouseEnter={(e) => e.target.style.backgroundColor = '#f8f9fa'}
                                                   onMouseLeave={(e) => e.target.style.backgroundColor = 'white'}
                                               >
                                                   {/* Tampilan Isi Dropdown */}
                                                   <strong>{nota.nomor_nota}</strong>
                                                   <span style={{fontSize:'0.8rem', color:'#666', marginLeft:'10px'}}>
                                                       (Tgl: {nota.tanggal_nota}, Status: {nota.status_lunas ? 'Lunas' : 'Belum'})
                                                   </span>
                                               </li>
                                           ))}
                                   </ul>
                               )}
                           </div>

                           <div className="form-group">
                               <label>Tanggal Masuk</label>
                               <input type="date" name="tanggal_masuk" value={newItem.tanggal_masuk} onChange={handleInputChange} required />
                           </div>
                           <div className="form-group" style={{display:'flex', alignItems:'center', marginTop:'25px'}}>
                               <label style={{display:'flex', alignItems:'center', cursor:'pointer'}}>
                                   <input 
                                       type="checkbox" 
                                       name="is_lunas_awal" 
                                       checked={newItem.is_lunas_awal} 
                                       onChange={handleInputChange} 
                                       style={{width:'20px', height:'20px', marginRight:'10px'}}
                                   />
                                   Langsung Lunas?
                               </label>
                           </div>
                       </div>

                       {/* --- INPUT NAMA BARANG (REFERENSI DESAIN) --- */}
                       <div className="form-group" style={{position:'relative'}}>
                           <label>Nama Barang</label>
                           <input 
                                type="text" 
                                name="nama_barang" 
                                placeholder="Ketik untuk cari barang lama..." 
                                value={newItem.nama_barang} 
                                onChange={handleInputChange} 
                                onFocus={() => newItem.nama_barang && setShowSuggestions(true)}
                                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                autoComplete="off"
                                required 
                           />
                           {showSuggestions && suggestions.length > 0 && (
                               <ul style={{
                                   position: 'absolute', top: '100%', left: 0, right: 0,
                                   backgroundColor: 'white', border: '1px solid #ccc',
                                   borderRadius: '4px', maxHeight: '200px', overflowY: 'auto',
                                   zIndex: 1000, listStyle: 'none', padding: 0, margin: 0,
                                   boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                               }}>
                                   {suggestions.map((item, idx) => (
                                       <li 
                                           key={idx}
                                           onClick={() => handleSelectSuggestion(item)}
                                           style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #eee' }}
                                           onMouseEnter={(e) => e.target.style.backgroundColor = '#f8f9fa'}
                                           onMouseLeave={(e) => e.target.style.backgroundColor = 'white'}
                                       >
                                           <strong>{item.nama_barang}</strong> 
                                           <span style={{fontSize:'0.8rem', color:'#666', marginLeft:'10px'}}>
                                               ({item.satuan}, Isi: {item.jumlah_per_satuan})
                                           </span>
                                       </li>
                                   ))}
                               </ul>
                           )}
                       </div>

                       <div className="form-group-row">
                           <div className="form-group">
                               <label>Jumlah Beli</label>
                               <input type="number" name="jumlah" placeholder="50" value={newItem.jumlah} onChange={handleInputChange} required />
                           </div>
                           <div className="form-group">
                               <label>Satuan</label>
                               <input type="text" name="satuan" placeholder="Dos/Karung" value={newItem.satuan} onChange={handleInputChange} required />
                           </div>
                           <div className="form-group">
                               <label>Isi Per Satuan</label>
                               <input type="number" name="jumlah_per_satuan" placeholder="48" value={newItem.jumlah_per_satuan} onChange={handleInputChange} required />
                           </div>
                       </div>
                       <div className="form-divider">💰 Input Harga</div>
                       
                       <div className="form-group">
                           <label>Total Harga Modal (Semua)</label>
                           <div style={{display:'flex', gap:'10px'}}>
                                <input 
                                    type="number" name="harga_modal" placeholder="Contoh: 850000" 
                                    value={newItem.harga_modal} onChange={handleInputChange} required style={{flex: 1}}
                                />
                                <button 
                                    type="button" onClick={togglePPN}
                                    style={{
                                        backgroundColor: isPPNActive ? '#198754' : '#6610f2', 
                                        color: 'white', border: isPPNActive ? '2px solid #146c43' : 'none', 
                                        borderRadius: '4px', padding: '0 15px', cursor: 'pointer', 
                                        fontSize: '0.9rem', whiteSpace: 'nowrap', fontWeight: isPPNActive ? 'bold' : 'normal',
                                        minWidth: '110px'
                                    }}
                                >
                                    {isPPNActive ? "✓ PPN (ON)" : "+ PPN 11%"}
                                </button>
                           </div>
                       </div>

                       <div className="form-group-row">
                           <div className="form-group">
                               <label>Harga Partai</label>
                               <input type="number" name="harga_partai" placeholder="Optional" value={newItem.harga_partai} onChange={handleInputChange} />
                           </div>
                           <div className="form-group">
                               <label>Harga Jual (Dos/Utama)</label>
                               <input type="number" name="harga_jual_dos" placeholder="Harga Jual Satuan Besar" value={newItem.harga_jual_dos} onChange={handleInputChange} required/>
                               {tempTotalModal > 0 && (
                                   <div style={{marginTop:'5px', display:'flex', gap:'5px', flexWrap:'wrap', alignItems:'center'}}>
                                           <small style={{color:'#666', fontSize:'0.75rem', width:'100%'}}>
                                               Modal: {formatRp(estimatedModalDos)} | Saran:
                                           </small>
                                           {margins.map(margin => (
                                               <button key={margin} type="button"
                                                onClick={() => applyRecommendation('dos', Math.ceil(estimatedModalDos + margin))}
                                                style={{ fontSize:'0.75rem', padding:'2px 8px', borderRadius:'12px', border:'1px solid #198754', background:'white', color:'#198754', cursor:'pointer' }}
                                               >+{margin/1000}rb</button>
                                           ))}
                                   </div>
                               )}
                           </div>
                           <div className="form-group">
                               <label>Harga Jual (Ecer/Item)</label>
                               <input type="number" name="harga_jual_ecer" placeholder="Harga Jual Eceran" value={newItem.harga_jual_ecer} onChange={handleInputChange} required/>
                               {tempTotalModal > 0 && (
                                   <div style={{marginTop:'5px', display:'flex', gap:'5px', flexWrap:'wrap', alignItems:'center'}}>
                                           <small style={{color:'#666', fontSize:'0.75rem', width:'100%'}}>
                                               Modal: {formatRp(estimatedModalEcer)} | Saran:
                                           </small>
                                           {margins.map(margin => (
                                               <button key={margin} type="button"
                                                onClick={() => applyRecommendation('ecer', Math.ceil(estimatedModalEcer + margin))}
                                                style={{ fontSize:'0.75rem', padding:'2px 8px', borderRadius:'12px', border:'1px solid #fd7e14', background:'white', color:'#fd7e14', cursor:'pointer' }}
                                               >+{margin/1000}rb</button>
                                           ))}
                                   </div>
                               )}
                           </div>
                       </div>
                   </div>
               </div>
               <div className="modal-footer">
                   <button type="button" className="btn-close" onClick={() => setShowAddModal(false)} style={{marginRight: '10px'}}>Batal</button>
                   <button type="submit" className="add-btn" disabled={saving}>{saving ? "Menyimpan..." : "Simpan Data"}</button>
               </div>
           </form>
         </div>
       </div>
      )}

      {/* --- MODAL EDIT DATA --- */}
      {showEditModal && editItem && (
         <div className="modal-overlay" style={{zIndex: 1100}}>
         <div className="modal-content modal-lg">
           <div className="modal-header" style={{backgroundColor: '#fff3cd'}}>
             <h3>✏️ Edit Data Stok</h3>
             <button className="close-btn" onClick={() => setShowEditModal(false)}>&times;</button>
           </div>
           <form onSubmit={handleUpdateRiwayat}>
               <div className="modal-body">
                   <div className="form-grid">
                       <div className="form-group">
                           <label>Tanggal Masuk</label>
                           <input type="date" name="tanggal_masuk" value={editItem.tanggal_masuk} onChange={handleEditInputChange} required />
                       </div>
                       <div className="form-group">
                           <label>Nama Barang</label>
                           <input type="text" name="nama_barang" value={editItem.nama_barang} onChange={handleEditInputChange} required />
                       </div>
                       <div className="form-group-row">
                           <div className="form-group">
                               <label>Jumlah Beli</label>
                               <input type="number" name="jumlah" value={editItem.jumlah} onChange={handleEditInputChange} required />
                           </div>
                           <div className="form-group">
                               <label>Satuan</label>
                               <input type="text" name="satuan" value={editItem.satuan} onChange={handleEditInputChange} required />
                           </div>
                           <div className="form-group">
                               <label>Isi Per Satuan</label>
                               <input type="number" name="jumlah_per_satuan" value={editItem.jumlah_per_satuan} onChange={handleEditInputChange} required />
                           </div>
                       </div>
                       <div className="form-divider">💰 Update Harga</div>
                       <div className="form-group">
                           <label>Total Harga Modal (Semua)</label>
                           <input type="number" name="harga_modal" value={editItem.harga_modal} onChange={handleEditInputChange} required />
                       </div>
                       <div className="form-group-row">
                           <div className="form-group">
                               <label>Harga Partai</label>
                               <input type="number" name="harga_partai" value={editItem.harga_partai} onChange={handleEditInputChange} />
                           </div>
                           <div className="form-group">
                               <label>Harga Jual (Dos/Utama)</label>
                               <input type="number" name="harga_jual_dos" value={editItem.harga_jual_dos} onChange={handleEditInputChange} required/>
                           </div>
                           <div className="form-group">
                               <label>Harga Jual (Ecer/Item)</label>
                               <input type="number" name="harga_jual_ecer" value={editItem.harga_jual_ecer} onChange={handleEditInputChange} required/>
                           </div>
                       </div>
                   </div>
               </div>
               <div className="modal-footer">
                   <button type="button" className="btn-close" onClick={() => setShowEditModal(false)} style={{marginRight: '10px'}}>Batal</button>
                   <button type="submit" className="add-btn" style={{backgroundColor: '#ffc107', color: '#000'}} disabled={saving}>{saving ? "Menyimpan..." : "Update Data"}</button>
               </div>
           </form>
         </div>
       </div>
      )}

      {/* --- MODAL RIWAYAT (FULL HARGA + TOMBOL EDIT) --- */}
      {selectedItem && (
        <div className="modal-overlay" onClick={() => setSelectedItem(null)}>
          <div className="modal-content modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📜 Riwayat Stok: <span style={{color: '#0d6efd'}}>{selectedItem.nama_barang}</span></h3>
              <button className="close-btn" onClick={() => setSelectedItem(null)}>&times;</button>
            </div>
            
            <div className="modal-body">
              <div style={{marginBottom: '15px', paddingBottom:'10px', borderBottom:'1px solid #eee'}}>
                  <strong>Spesifikasi:</strong> {selectedItem.satuan} (Isi: {selectedItem.jumlah_per_satuan})
              </div>

              {loadingRiwayat ? <p style={{textAlign:'center', padding:'20px'}}>Sedang memuat...</p> : (
                <div className="table-responsive">
                  <table className="history-table full-width-table">
                    <thead>
                      <tr>
                        <th style={{minWidth: '90px'}}>Tgl</th>
                        <th>No Nota</th>
                        <th>Jml</th>
                        
                        {/* --- HEADER BARU UNTUK MODAL ECER & PARTAI --- */}
                        <th className="th-modal">Total Modal</th>
                        <th className="th-modal">Modal Ecer</th>
                        <th className="th-jual">Harga Partai</th>
                        
                        <th className="th-jual">Jual Dos</th>
                        <th className="th-jual">Jual Ecer</th>
                        
                        <th style={{textAlign: 'center', minWidth: '130px'}}>Status Nota</th>
                        <th style={{textAlign: 'center', minWidth: '80px'}}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {riwayatList.map((riwayat) => {
                        const isLunas = riwayat.nota ? riwayat.nota.status_lunas : false
                        const nomorNota = riwayat.nota ? riwayat.nota.nomor_nota : "-"
                        const notaId = riwayat.nota ? riwayat.nota.id : null

                        return (
                        <tr key={riwayat.id}>
                          <td>{riwayat.tanggal_masuk}</td>
                          <td style={{color: '#6610f2', fontWeight: 'bold'}}>{nomorNota}</td>
                          <td style={{fontWeight: 'bold'}}>{riwayat.jumlah}</td>

                          {/* --- DATA BARU: Total Modal, Modal Ecer, Partai --- */}
                          <td className="bg-modal">{formatRp(riwayat.harga_modal)}</td>
                          <td className="bg-modal">{formatRp(riwayat.harga_modal_per_item)}</td>
                          <td style={{color: '#fd7e14', fontWeight:'bold'}}>{formatRp(riwayat.harga_partai)}</td>

                          {/* Data Lama */}
                          <td style={{color: 'green', fontWeight:'bold'}}>{formatRp(riwayat.harga_jual_dos)}</td>
                          <td style={{color: 'green', fontWeight:'bold'}}>{formatRp(riwayat.harga_jual_ecer)}</td>
                          
                          <td style={{textAlign: 'center'}}>
                            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'}}>
                                <button
                                    onClick={() => toggleLunasNota(notaId, isLunas)}
                                    title={isLunas ? "Tandai Nota Belum Lunas" : "Tandai Nota Lunas"}
                                    style={{
                                        position: 'relative', width: '40px', height: '22px',
                                        borderRadius: '20px', border: 'none', cursor: 'pointer',
                                        backgroundColor: isLunas ? '#198754' : '#ccc',
                                        transition: 'background-color 0.3s'
                                    }}
                                >
                                    <span style={{
                                        position: 'absolute', top: '2px',
                                        left: isLunas ? '20px' : '2px',
                                        width: '18px', height: '18px', borderRadius: '50%',
                                        backgroundColor: 'white', transition: 'left 0.3s'
                                    }}></span>
                                </button>
                                <span style={{fontSize: '0.8rem', fontWeight: 'bold', color: isLunas ? '#198754' : '#666'}}>
                                    {isLunas ? 'Lunas' : 'Belum'}
                                </span>
                            </div>
                          </td>

                          <td style={{textAlign: 'center'}}>
                            <div style={{display: 'flex', gap: '5px', justifyContent: 'center'}}>
                                <button 
                                    className="btn-trash-mini" 
                                    style={{color: '#d63384', borderColor: 'transparent'}} 
                                    onClick={() => handleEditClick(riwayat)}
                                    title="Edit Nota Ini"
                                >
                                    <PencilIconSmall />
                                </button>
                                <button 
                                    className="btn-trash-mini"
                                    onClick={() => handleDeleteRiwayat(riwayat.id, riwayat.tanggal_masuk)}
                                    title="Hapus Nota Ini"
                                >
                                    <TrashIconSmall />
                                </button>
                            </div>
                          </td>
                        </tr>
                      )})}
                      {riwayatList.length === 0 && <tr><td colSpan="11" style={{textAlign:'center'}}>Tidak ada riwayat.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
               <button className="btn-close" onClick={() => setSelectedItem(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}