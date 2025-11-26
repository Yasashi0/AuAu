// =========================================================
// js/script.js — Final (matched to provided HTML + CSS)
// - Adds toasts, page transitions, sidebar toggle, safe guards
// =========================================================
(function () {
  'use strict';

  // ------------------------------
  // SHORT DOM HELPERS
  // ------------------------------
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // ------------------------------
  // ELEMENT REFERENCES (guarded)
  // ------------------------------
  const loginPage = $('#login-page');
  const appWrapper = $('#app-wrapper');
  const loginBtn = $('#loginBtn');
  const logoutBtn = $('#logoutBtn');
  const darkToggle = $('#darkToggle');

  // stok refs
  const p_nama = $('#p_nama');
  const p_stok = $('#p_stok');
  const btnAddProduct = $('#btnAddProduct');
  const stokTable = $('#stokTable tbody');

  // transaksi refs
  const t_type = $('#t_type');
  const t_nama = $('#t_nama');
  const t_amount = $('#t_amount');
  const t_note = $('#t_note');
  const btnAddTransaction = $('#btnAddTransaction');
  const txTable = $('#txTable tbody');

  // summary refs
  const sumIncome = $('#totalIncome');
  const sumExpense = $('#totalExpense');
  const sumProfit = $('#totalProfit');
  const sumLoss = $('#totalLoss');

  // tools
  const btnExportCSV = $('#btnExportCSV');
  const btnExportExcel = $('#btnExportExcel');
  const btnImportData = $('#btnImportData');
  const fileInput = $('#fileInput');
  const btnUndo = $('#btnUndo');
  const btnResetData = $('#btnResetData');
  const btnFilter = $('#btnFilter');
  const btnClearFilter = $('#btnClearFilter');
  const filterStart = $('#filterStart');
  const filterEnd = $('#filterEnd');

  // navigation
  const menuLinks = $$('aside nav a'); // matches your HTML
  const pages = $$('.page-content');

  // sidebar (for mobile toggle support)
  const sidebar = $('.sidebar');

  // chart canvases (support both ids used)
  const chartHomeCanvas = $('#chartHome');
  const chartStokCanvas = $('#chartStok');
  const chartLabaRugiCanvas = $('#chartLabaRugi');
  const grafikKeuanganCanvas = $('#lineChart') || $('#grafikKeuangan');

  // ------------------------------
  // STATE
  // ------------------------------
  let stokData = [];
  let transaksi = [];
  let lastActions = [];
  const MAX_UNDO = 50;
  let stokEditIndex = null;

  // chart instances
  let chartHome = null;
  let chartStok = null;
  let chartLabaRugi = null;
  let grafikKeuangan = null;

  // ------------------------------
  // SMALL UI HELPERS (toasts, transitions)
  // ------------------------------
  function showToast(message = '', type = 'info', timeout = 2200) {
    // type: info, success, error
    const colors = { info: '#333', success: '#1f8a3d', error: '#c53030' };
    const bg = colors[type] || colors.info;

    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      Object.assign(container.style, {
        position: 'fixed',
        right: '18px',
        bottom: '18px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        alignItems: 'flex-end'
      });
      document.body.appendChild(container);
    }

    const el = document.createElement('div');
    el.textContent = message;
    Object.assign(el.style, {
      background: '#fff',
      color: bg,
      border: `1px solid ${bg}`,
      padding: '10px 14px',
      borderRadius: '10px',
      boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
      fontWeight: 600,
      minWidth: '160px',
      maxWidth: '320px',
      opacity: '0',
      transform: 'translateY(6px)',
      transition: 'transform .28s ease, opacity .28s ease'
    });
    container.appendChild(el);
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      setTimeout(() => el.remove(), 300);
    }, timeout);
  }

  function applyEnterTransition(el, duration = 350) {
    if (!el) return;
    // Use both classes so CSS can animate from initial -> final
    el.classList.add('fade-enter');
    // next frame add active class to trigger transition
    requestAnimationFrame(() => {
      el.classList.add('fade-enter-active');
    });
    setTimeout(() => {
      el.classList.remove('fade-enter', 'fade-enter-active');
    }, duration + 10);
  }

  // ------------------------------
  // STORAGE & HELPERS
  // ------------------------------
  const pushAction = (a) => { if (!a) return; lastActions.push(a); if (lastActions.length > MAX_UNDO) lastActions.shift(); };
  const saveToStorage = () => {
    try {
      localStorage.setItem('stokData', JSON.stringify(stokData));
      localStorage.setItem('transaksi', JSON.stringify(transaksi));
    } catch (e) {
      console.warn('Gagal simpan ke localStorage', e);
    }
  };
  const loadFromStorage = () => {
    try {
      stokData = JSON.parse(localStorage.getItem('stokData')) || [];
      transaksi = JSON.parse(localStorage.getItem('transaksi')) || [];
    } catch (e) {
      console.warn('Format data di storage invalid, reset.', e);
      stokData = []; transaksi = [];
    }
  };
  const formatRp = (n) => {
    const num = Number(n || 0);
    if (Number.isNaN(num)) return 'Rp0';
    return 'Rp' + num.toLocaleString('id-ID');
  };
  const escapeHtml = (str) => {
    if (str == null) return '';
    return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  };

  // ------------------------------
  // THEME
  // ------------------------------
  const applyTheme = (mode) => document.body.classList.toggle('dark', mode === 'dark');
  const saveTheme = (m) => localStorage.setItem('theme', m);
  const getSavedTheme = () => localStorage.getItem('theme') || 'light';

  // ------------------------------
  // AUTH
  // ------------------------------
  const DEMO_PASS = 'admin123';
  function showApp(persist = true) {
    if (loginPage) loginPage.classList.add('hidden');
    if (appWrapper) appWrapper.classList.remove('hidden');
    if (persist) localStorage.setItem('logged', 'yes');
    applyTheme(getSavedTheme());
    loadFromStorage();
    renderStok();
    renderTransaksi();
    updateSummary();
    updateAllCharts();
    // animate home section
    applyEnterTransition(document.getElementById('page-home'));
  }
  function hideApp() {
    if (loginPage) loginPage.classList.remove('hidden');
    if (appWrapper) appWrapper.classList.add('hidden');
    localStorage.removeItem('logged');
  }

  if (loginBtn) {
    loginBtn.addEventListener('click', () => {
      const passInput = $('#adminPass');
      const pass = passInput ? passInput.value : '';
      if (pass === DEMO_PASS) {
        showApp(true);
        showToast('Berhasil login — Selamat datang!', 'success');
      } else {
        showToast('Sandi salah', 'error');
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      hideApp();
      showToast('Anda telah logout', 'info');
    });
  }

  if (darkToggle) {
    darkToggle.addEventListener('click', () => {
      const next = getSavedTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      saveTheme(next);
      showToast(`Mode ${next === 'dark' ? 'gelap' : 'terang'} aktif`, 'info', 1200);
    });
  }

  // ------------------------------
  // SIDEBAR MOBILE TOGGLE (if menu-toggle exists)
  // ------------------------------
  const menuToggle = document.querySelector('.menu-toggle');
  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => sidebar.classList.toggle('active'));
  }

  // ------------------------------
  // NAVIGATION (single-page switching)
  // ------------------------------
  if (menuLinks && menuLinks.length && pages && pages.length) {
    menuLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.dataset.page;
        if (!page) return;
        menuLinks.forEach((a) => a.classList.remove('active'));
        link.classList.add('active');

        // hide all pages, show target
        pages.forEach((p) => p.classList.add('hidden'));
        const target = document.getElementById('page-' + page);
        if (target) {
          target.classList.remove('hidden');
          applyEnterTransition(target);
        }
        // update charts for pages that need it
        if (['home', 'stok', 'riwayat'].includes(page)) updateAllCharts();
        // close mobile sidebar after navigating
        if (sidebar && window.innerWidth < 768) sidebar.classList.remove('active');
      });
    });
  }

  // ------------------------------
  // STOK: render / add / edit / delete
  // ------------------------------
  function renderStok() {
    if (!stokTable) return;
    stokTable.innerHTML = '';
    if (!Array.isArray(stokData) || stokData.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="3" style="opacity:.6">Tidak ada data stok</td>';
      stokTable.appendChild(tr);
      return;
    }
    stokData.forEach((s, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(s.nama)}</td>
        <td>${escapeHtml(String(s.jumlah))}</td>
        <td>
          <button class="btn-edit" data-i="${i}" title="Edit">✏️</button>
          <button class="btn-delete" data-i="${i}" title="Hapus">🗑</button>
        </td>`;
      stokTable.appendChild(tr);
    });

    // bind actions
    stokTable.querySelectorAll('.btn-delete').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        if (!Number.isInteger(i) || i < 0 || i >= stokData.length) return;
        if (!confirm('Hapus stok "' + stokData[i].nama + '"?')) return;
        const removed = stokData.splice(i, 1)[0];
        pushAction({ type: 'stok-delete', data: removed, index: i });
        saveToStorage(); renderStok(); updateAllCharts();
        showToast('Stok dihapus', 'info');
      });
    });

    stokTable.querySelectorAll('.btn-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.i);
        if (!Number.isInteger(i) || i < 0 || i >= stokData.length) return;
        stokEditIndex = i;
        if (p_nama) p_nama.value = stokData[i].nama;
        if (p_stok) p_stok.value = stokData[i].jumlah;
        if (p_nama) p_nama.focus();
      });
    });
  }

  if (btnAddProduct) {
    btnAddProduct.addEventListener('click', () => {
      const nama = (p_nama && p_nama.value || '').trim();
      const jumlahRaw = (p_stok && p_stok.value) || '';
      const jumlah = Number(jumlahRaw);
      if (!nama) { showToast('Nama produk harus diisi', 'error'); return; }
      if (!Number.isFinite(jumlah) || Number.isNaN(jumlah)) { showToast('Jumlah stok harus angka', 'error'); return; }

      if (stokEditIndex !== null) {
        const old = { ...stokData[stokEditIndex] };
        stokData[stokEditIndex] = { nama, jumlah };
        pushAction({ type: 'stok-edit', data: old, index: stokEditIndex });
        stokEditIndex = null;
        showToast('Stok diperbarui', 'success');
      } else {
        const idx = stokData.findIndex((s) => s.nama.toLowerCase() === nama.toLowerCase());
        if (idx >= 0) {
          const old = { ...stokData[idx] };
          stokData[idx].jumlah = jumlah;
          pushAction({ type: 'stok-edit', data: old, index: idx });
          showToast('Stok diperbarui', 'success');
        } else {
          stokData.push({ nama, jumlah });
          pushAction({ type: 'stok-add', data: { nama, jumlah }, index: stokData.length - 1 });
          showToast('Stok ditambahkan', 'success');
        }
      }

      if (p_nama) p_nama.value = '';
      if (p_stok) p_stok.value = '';
      saveToStorage(); renderStok(); updateAllCharts();
    });
  }

  // ------------------------------
  // TRANSAKSI: render / add / delete / filter
  // ------------------------------
  function renderTransaksi(list = null) {
    if (!txTable) return;
    txTable.innerHTML = '';
    const source = Array.isArray(list) ? list : transaksi;
    if (!Array.isArray(source) || source.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="6" style="opacity:.6">Tidak ada transaksi</td>';
      txTable.appendChild(tr);
      return;
    }
    source.forEach((tx, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(tx.tanggal)}</td>
        <td>${escapeHtml(tx.nama)}</td>
        <td>${tx.tipe === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
        <td>${formatRp(tx.jumlah)}</td>
        <td>${escapeHtml(tx.note || '')}</td>
        <td>${Array.isArray(list) ? '' : `<button class="btn-delete-tx" data-i="${i}" title="Hapus">🗑</button>`}</td>`;
      txTable.appendChild(tr);
    });

    if (!Array.isArray(list)) {
      txTable.querySelectorAll('.btn-delete-tx').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.i);
          if (!Number.isInteger(i) || i < 0 || i >= transaksi.length) return;
          if (!confirm('Hapus transaksi ini?')) return;
          const removed = transaksi.splice(i, 1)[0];
          pushAction({ type: 'tx-delete', data: removed, index: i });
          saveToStorage(); renderTransaksi(); updateSummary(); updateAllCharts();
          showToast('Transaksi dihapus', 'info');
        });
      });
    }
  }

  if (btnAddTransaction) {
    btnAddTransaction.addEventListener('click', () => {
      const tipe = (t_type && t_type.value) || 'income';
      const nama = (t_nama && t_nama.value || '').trim();
      const jumlahRaw = (t_amount && t_amount.value) || '';
      const jumlah = Number(jumlahRaw);
      const note = (t_note && t_note.value || '').trim();
      const tanggal = new Date().toISOString().split('T')[0];

      if (!nama) { showToast('Keterangan harus diisi', 'error'); return; }
      if (!Number.isFinite(jumlah) || Number.isNaN(jumlah)) { showToast('Jumlah harus angka', 'error'); return; }

      const txObj = { tipe, nama, jumlah, note, tanggal };
      transaksi.push(txObj);
      pushAction({ type: 'tx-add', data: txObj, index: transaksi.length - 1 });

      saveToStorage(); renderTransaksi(); updateSummary(); updateAllCharts();
      showToast('Transaksi tersimpan', 'success');

      if (t_nama) t_nama.value = '';
      if (t_amount) t_amount.value = '';
      if (t_note) t_note.value = '';
    });
  }

  // ------------------------------
  // SUMMARY
  // ------------------------------
  function updateSummary() {
    let income = 0, expense = 0;
    transaksi.forEach((tx) => {
      if (tx.tipe === 'income') income += Number(tx.jumlah) || 0;
      else expense += Number(tx.jumlah) || 0;
    });
    if (sumIncome) sumIncome.textContent = formatRp(income);
    if (sumExpense) sumExpense.textContent = formatRp(expense);
    if (sumProfit) sumProfit.textContent = formatRp(Math.max(0, income - expense));
    if (sumLoss) sumLoss.textContent = formatRp(Math.max(0, expense - income));
  }

  // ------------------------------
  // EXPORT / IMPORT
  // ------------------------------
  if (btnExportCSV) {
    btnExportCSV.addEventListener('click', () => {
      try {
        let csv = 'Tanggal,Keterangan,Tipe,Jumlah,Catatan\n';
        transaksi.forEach((t) => {
          const safeNote = (t.note || '').replace(/"/g, '""');
          csv += `"${t.tanggal}","${t.nama}","${t.tipe}","${t.jumlah}","${safeNote}"\n`;
        });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'riwayat_keuangan.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
        showToast('Ekspor CSV selesai', 'success');
      } catch (e) {
        console.error(e);
        showToast('Gagal ekspor CSV', 'error');
      }
    });
  }

  if (btnExportExcel) {
    btnExportExcel.addEventListener('click', () => {
      if (typeof XLSX === 'undefined') {
        showToast('Library XLSX tidak ditemukan', 'error');
        return;
      }
      try {
        const wsData = [
          ['Tanggal', 'Keterangan', 'Tipe', 'Jumlah', 'Catatan'],
          ...transaksi.map((t) => [t.tanggal, t.nama, t.tipe, t.jumlah, t.note || ''])
        ];
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(wsData);
        XLSX.utils.book_append_sheet(wb, ws, 'Riwayat');
        XLSX.writeFile(wb, 'riwayat_keuangan.xlsx');
        showToast('Ekspor Excel selesai', 'success');
      } catch (e) {
        console.error(e);
        showToast('Gagal ekspor Excel', 'error');
      }
    });
  }

  if (btnImportData && fileInput) {
    btnImportData.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const parsed = JSON.parse(evt.target.result);
          if (parsed && Array.isArray(parsed.stokData) && Array.isArray(parsed.transaksi)) {
            const prev = { stokData: [...stokData], transaksi: [...transaksi] };
            stokData = parsed.stokData;
            transaksi = parsed.transaksi;
            pushAction({ type: 'import', data: prev });
            saveToStorage();
            renderStok(); renderTransaksi(); updateSummary(); updateAllCharts();
            showToast('Data berhasil diimpor', 'success');
            return;
          }
        } catch (err) {
          console.warn(err);
        }
        showToast('Format file tidak valid', 'error');
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
  }

  // ------------------------------
  // UNDO / RESET
  // ------------------------------
  if (btnUndo) {
    btnUndo.addEventListener('click', () => {
      if (!lastActions.length) { showToast('Tidak ada aksi untuk di-undo', 'info'); return; }
      const a = lastActions.pop();
      if (!a || !a.type) return;

      switch (a.type) {
        case 'stok-delete':
          if (typeof a.index === 'number') stokData.splice(a.index, 0, a.data);
          break;
        case 'stok-edit':
          if (typeof a.index === 'number') stokData[a.index] = a.data;
          break;
        case 'stok-add':
          if (typeof a.index === 'number' && stokData[a.index] && stokData[a.index].nama === a.data.nama) {
            stokData.splice(a.index, 1);
          } else {
            const idx = stokData.findIndex((s) => s.nama === a.data.nama);
            if (idx >= 0) stokData.splice(idx, 1);
          }
          break;
        case 'tx-delete':
          if (typeof a.index === 'number') transaksi.splice(a.index, 0, a.data);
          break;
        case 'tx-add':
          if (typeof a.index === 'number' && transaksi[a.index]) transaksi.splice(a.index, 1);
          break;
        case 'import':
          if (a.data) { stokData = a.data.stokData || []; transaksi = a.data.transaksi || []; }
          break;
        default:
          console.warn('Unknown undo type', a);
      }
      saveToStorage(); renderStok(); renderTransaksi(); updateSummary(); updateAllCharts();
      showToast('Undo berhasil', 'info');
    });
  }

  if (btnResetData) {
    btnResetData.addEventListener('click', () => {
      if (!confirm('⚠️ Yakin ingin mereset semua data?')) return;
      const prev = { stokData: [...stokData], transaksi: [...transaksi] };
      pushAction({ type: 'import', data: prev });
      stokData = []; transaksi = [];
      saveToStorage(); renderStok(); renderTransaksi(); updateSummary(); updateAllCharts();
      showToast('Semua data direset', 'info');
    });
  }

  // ------------------------------
  // FILTER
  // ------------------------------
  if (btnFilter) {
    btnFilter.addEventListener('click', () => {
      const s = filterStart && filterStart.value;
      const e = filterEnd && filterEnd.value;
      if (!s || !e) { showToast('Pilih tanggal awal & akhir', 'error'); return; }
      const start = new Date(s);
      const end = new Date(e);
      if (start > end) { showToast('Tanggal awal harus sebelum tanggal akhir', 'error'); return; }
      const list = transaksi.filter((t) => {
        const d = new Date(t.tanggal);
        return d >= start && d <= end;
      });
      renderTransaksi(list);
      showToast('Filter diterapkan', 'info');
    });
  }
  if (btnClearFilter) {
    btnClearFilter.addEventListener('click', () => {
      if (filterStart) filterStart.value = '';
      if (filterEnd) filterEnd.value = '';
      renderTransaksi();
      showToast('Filter direset', 'info');
    });
  }

  // ------------------------------
  // CHART HELPERS (Chart.js)
  // ------------------------------
  function destroyChart(chart) {
    if (chart && typeof chart.destroy === 'function') {
      try { chart.destroy(); } catch (e) { console.warn('Chart destroy failed', e); }
    }
  }

  function renderChartHome() {
    if (!chartHomeCanvas) return;
    if (typeof Chart === 'undefined') return;
    const ctx = chartHomeCanvas.getContext('2d');

    const labels = []; const byDay = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      labels.push(key); byDay[key] = 0;
    }
    transaksi.forEach((t) => {
      if (!t || !t.tanggal) return;
      if (!(t.tanggal in byDay)) return;
      byDay[t.tanggal] += t.tipe === 'income' ? Number(t.jumlah) || 0 : -(Number(t.jumlah) || 0);
    });
    const values = labels.map((l) => byDay[l] || 0);

    destroyChart(chartHome);
    chartHome = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: [{ label: 'Laba / Rugi Harian', data: values, tension: 0.3, fill: true, backgroundColor: 'rgba(194,24,91,0.08)', borderColor: '#C2185B', borderWidth: 2 }] },
      options: { responsive: true, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }
    });
  }

  function renderChartStok() {
    if (!chartStokCanvas) return;
    if (typeof Chart === 'undefined') return;
    const ctx = chartStokCanvas.getContext('2d');
    const labels = stokData.map((s) => s.nama);
    const values = stokData.map((s) => Number(s.jumlah) || 0);
    destroyChart(chartStok);
    chartStok = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Jumlah Stok', data: values, backgroundColor: 'rgba(194,24,91,0.15)', borderColor: '#C2185B' }] },
      options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
  }

  function renderChartLabaRugi() {
    if (!chartLabaRugiCanvas) return;
    if (typeof Chart === 'undefined') return;
    const ctx = chartLabaRugiCanvas.getContext('2d');
    const monthly = {};
    transaksi.forEach((t) => {
      if (!t || !t.tanggal) return;
      const key = t.tanggal.slice(0, 7);
      if (!monthly[key]) monthly[key] = { income: 0, expense: 0 };
      if (t.tipe === 'income') monthly[key].income += Number(t.jumlah) || 0;
      else monthly[key].expense += Number(t.jumlah) || 0;
    });
    const labels = Object.keys(monthly).sort();
    const pemasukan = labels.map((k) => monthly[k].income);
    const pengeluaran = labels.map((k) => monthly[k].expense);
    const laba = pemasukan.map((p, i) => (p - (pengeluaran[i] || 0)));
    destroyChart(chartLabaRugi);
    chartLabaRugi = new Chart(ctx, {
      type: 'line',
      data: {
        labels, datasets: [
          { label: 'Pemasukan', data: pemasukan, borderColor: '#4CAF50', backgroundColor: 'rgba(76,175,80,0.08)', borderWidth: 2 },
          { label: 'Pengeluaran', data: pengeluaran, borderColor: '#FF7043', backgroundColor: 'rgba(255,112,67,0.08)', borderWidth: 2 },
          { label: 'Laba Bersih', data: laba, borderColor: '#C2185B', backgroundColor: 'rgba(194,24,91,0.08)', borderWidth: 3 }
        ]
      },
      options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
  }

  function renderGrafikKeuanganMonthly() {
    if (!grafikKeuanganCanvas) return;
    if (typeof Chart === 'undefined') return;
    const ctx = grafikKeuanganCanvas.getContext('2d');
    const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const pemasukan = new Array(12).fill(0), pengeluaran = new Array(12).fill(0), laba = new Array(12).fill(0), rugi = new Array(12).fill(0);
    transaksi.forEach(tx => {
      if (!tx || !tx.tanggal) return;
      const tgl = new Date(tx.tanggal);
      if (isNaN(tgl.getTime())) return;
      const m = tgl.getMonth();
      if (tx.tipe === 'income') pemasukan[m] += Number(tx.jumlah) || 0;
      else pengeluaran[m] += Number(tx.jumlah) || 0;
    });
    for (let i = 0; i < 12; i++) {
      const selisih = pemasukan[i] - pengeluaran[i];
      laba[i] = selisih > 0 ? selisih : 0;
      rugi[i] = selisih < 0 ? Math.abs(selisih) : 0;
    }
    destroyChart(grafikKeuangan);
    grafikKeuangan = new Chart(ctx, {
      type: 'line',
      data: {
        labels: bulan, datasets: [
          { label: 'Pemasukan', data: pemasukan, borderColor: "#C2185B", backgroundColor: "rgba(194,24,91,0.12)", borderWidth: 3, tension: 0.35 },
          { label: 'Pengeluaran', data: pengeluaran, borderColor: "#FF7043", backgroundColor: "rgba(255,112,67,0.12)", borderWidth: 3, tension: 0.35 },
          { label: 'Laba', data: laba, borderColor: "#4CAF50", backgroundColor: "rgba(76,175,80,0.12)", borderWidth: 3, tension: 0.35 },
          { label: 'Rugi', data: rugi, borderColor: "#D32F2F", backgroundColor: "rgba(211,47,47,0.12)", borderWidth: 3, tension: 0.35 }
        ]
      },
      options: { responsive: true, plugins: { legend: { position: "top" } }, scales: { y: { beginAtZero: true } } }
    });
  }

  function updateAllCharts() {
    if (typeof Chart === 'undefined') return;
    renderChartHome(); renderChartStok(); renderChartLabaRugi(); renderGrafikKeuanganMonthly();
  }

  // ------------------------------
  // INIT
  // ------------------------------
  function init() {
    applyTheme(getSavedTheme());
    // auto-login if stored
    const logged = localStorage.getItem('logged');
    loadFromStorage();
    if (logged === 'yes') {
      showApp(false); // do not overwrite logged flag
    } else {
      // ensure login page visible
      if (loginPage) loginPage.classList.remove('hidden');
      if (appWrapper) appWrapper.classList.add('hidden');
    }
  }

  init();

  // ------------------------------
  // EXPOSE FOR DEBUG
  // ------------------------------
  window.__alysha = {
    get stokData() { return stokData; },
    get transaksi() { return transaksi; },
    reload: () => { loadFromStorage(); renderStok(); renderTransaksi(); updateSummary(); updateAllCharts(); },
    save: saveToStorage,
    toast: showToast
  };

})();
