(() => {
  if (document.querySelector('.app-shell') && sessionStorage.getItem('next:logged-out') === 'yes') {
    location.href = location.pathname.includes('/screens/') ? 'login.html' : 'screens/login.html';
  }
  const toast = document.querySelector('.toast');
  let toastTimer;
  const notify = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  document.querySelectorAll('.mobile-menu').forEach((button) => button.addEventListener('click', () => document.querySelector('.sidebar')?.classList.toggle('open')));
  document.querySelectorAll('[data-open-modal]').forEach((button) => button.addEventListener('click', () => {
    const modal = document.getElementById(button.dataset.openModal);
    const form = modal?.querySelector('form[data-prototype-form]');
    const heading = modal?.querySelector('.modal-head h2');
    if (form) { form.reset(); delete form.dataset.editRow; }
    if (heading && modal.dataset.defaultHeading) heading.textContent = modal.dataset.defaultHeading;
    modal?.classList.add('open');
  }));
  document.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', () => button.closest('.modal-backdrop')?.classList.remove('open')));
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => backdrop.addEventListener('click', (event) => { if (event.target === backdrop) backdrop.classList.remove('open'); }));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') document.querySelectorAll('.modal-backdrop.open').forEach((el) => el.classList.remove('open')); });

  document.querySelectorAll('[data-toast]').forEach((button) => button.addEventListener('click', () => notify(button.dataset.toast)));
  document.querySelectorAll('[data-print]').forEach((button) => button.addEventListener('click', () => window.print()));
  document.querySelectorAll('[data-search-target]').forEach((input) => input.addEventListener('input', () => {
    const target = document.querySelector(input.dataset.searchTarget);
    if (!target) return;
    const query = input.value.trim().toLocaleLowerCase('id');
    target.querySelectorAll('tr, .archive-tile').forEach((row) => row.hidden = !row.textContent.toLocaleLowerCase('id').includes(query));
  }));
  document.querySelectorAll('[data-filter-target]').forEach((select) => select.addEventListener('change', () => {
    const target = document.querySelector(select.dataset.filterTarget);
    const value = select.value.toLocaleLowerCase('id');
    target?.querySelectorAll('tr[data-filter-value]').forEach((row) => row.hidden = value !== 'semua' && row.dataset.filterValue.toLocaleLowerCase('id') !== value);
  }));

  const gradeLetter = (raw) => {
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > 100) return '';
    if (score >= 85) return 'A'; if (score >= 75) return 'B+'; if (score >= 65) return 'B';
    if (score >= 55) return 'C+'; if (score >= 45) return 'C'; if (score >= 35) return 'D'; return 'E';
  };
  document.querySelectorAll('[data-score-input]').forEach((input) => {
    input.required = true;
    const update = () => {
      const row = input.closest('tr');
      const letter = row?.querySelector('[data-score-letter]');
      const value = gradeLetter(input.value);
      if (letter) letter.textContent = value || '—';
      input.setCustomValidity(input.value !== '' && !value ? 'Masukkan nilai angka antara 0 dan 100.' : '');
    };
    input.addEventListener('input', update); update();
  });

  document.querySelectorAll('input[type="file"][data-upload]').forEach((input) => {
    const fileChanged = (file) => {
      if (!file) return;
      const allowed = input.dataset.upload === 'import' ? /\.(csv|xlsx|xls)$/i.test(file.name) : /\.(pdf|jpe?g|png)$/i.test(file.name);
      const maxBytes = input.dataset.upload === 'archive' ? 5 * 1024 * 1024 : Infinity;
      if (!allowed) { notify(input.dataset.upload === 'import' ? 'Gunakan berkas CSV atau Excel (.csv, .xlsx, .xls).' : 'Format tidak didukung. Gunakan PDF, JPG, JPEG, atau PNG.'); input.value = ''; return; }
      if (file.size > maxBytes) { notify('Ukuran berkas melewati batas 5 MB.'); input.value = ''; return; }
      const name = input.closest('.dropzone')?.querySelector('.file-name') || document.querySelector(input.dataset.fileLabel || '');
      if (name) name.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
      const results = document.querySelector(input.dataset.resultTarget || '');
      if (input.dataset.upload === 'import' && results) results.hidden = false;
      if (input.dataset.upload === 'archive') notify('Berkas siap diunggah.');
    };
    input.addEventListener('change', () => fileChanged(input.files?.[0]));
    const zone = input.closest('.dropzone');
    if (zone) {
      zone.addEventListener('dragover', (event) => { event.preventDefault(); zone.classList.add('dragover'); });
      zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
      zone.addEventListener('drop', (event) => { event.preventDefault(); zone.classList.remove('dragover'); if (event.dataTransfer.files[0]) fileChanged(event.dataTransfer.files[0]); });
    }
  });

  document.querySelectorAll('[data-prototype-form]').forEach((form) => form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const storage = form.dataset.prototypeForm;
    const record = Object.fromEntries(new FormData(form).entries());
    const editingRow = form.dataset.editRow && document.getElementById(form.dataset.editRow);
    if (editingRow) {
      const columns = (editingRow.closest('tbody')?.dataset.columns || '').split(',').filter(Boolean);
      columns.forEach((column, index) => {
        if (editingRow.cells[index]) {
          if (column === 'status') {
            const isAktif = (record[column] || '').toLowerCase() === 'aktif';
            editingRow.cells[index].innerHTML = `<span class="status ${isAktif ? 'aktif' : 'nonaktif'}">${esc(record[column] || 'Aktif')}</span>`;
          } else {
            editingRow.cells[index].textContent = record[column] || '—';
          }
        }
      });
      delete form.dataset.editRow;
      const heading = form.closest('.modal')?.querySelector('.modal-head h2');
      const modal = form.closest('.modal-backdrop');
      if (heading && modal?.dataset.defaultHeading) heading.textContent = modal.dataset.defaultHeading;
      form.reset(); form.closest('.modal-backdrop')?.classList.remove('open');
      notify('Perubahan data berhasil disimpan dan tampil pada daftar.');
      return;
    }
    if (storage) {
      const rows = document.querySelector(`tbody[data-storage="${storage}"]`);
      if (rows) {
        const columns = (rows.dataset.columns || '').split(',').filter(Boolean);
        const tr = document.createElement('tr'); tr.dataset.filterValue = record.status || record.jenjang || record.departemen || record.prodi || '';
        tr.innerHTML = columns.map((column, index) => {
          if (column === 'status') {
            const isAktif = (record[column] || '').toLowerCase() === 'aktif';
            return `<td><span class="status ${isAktif ? 'aktif' : 'nonaktif'}">${esc(record[column] || 'Aktif')}</span></td>`;
          }
          return `<td>${index === 0 ? `<span class="primary-text">${esc(record[column] || '—')}</span>` : esc(record[column] || '—')}</td>`;
        }).join('') + '<td><button type="button" class="btn btn-sm" data-edit-row>Ubah</button> <button type="button" class="btn btn-sm btn-danger" data-delete-row>Hapus</button></td>';
        rows.append(tr);
        try { const saved = JSON.parse(localStorage.getItem(`next:${storage}`) || '[]'); saved.push(record); localStorage.setItem(`next:${storage}`, JSON.stringify(saved)); } catch (_) {}
      }
    }
    form.reset(); form.closest('.modal-backdrop')?.classList.remove('open');
    notify(form.dataset.success || 'Data berhasil disimpan.');
  }));

  document.querySelectorAll('[data-storage]').forEach((tbody) => {
    try {
      const records = JSON.parse(localStorage.getItem(`next:${tbody.dataset.storage}`) || '[]');
      const columns = (tbody.dataset.columns || '').split(',').filter(Boolean);
      records.forEach((record) => {
        const tr = document.createElement('tr');
        tr.innerHTML = columns.map((column, index) => {
          if (column === 'status') {
            const isAktif = (record[column] || '').toLowerCase() === 'aktif';
            return `<td><span class="status ${isAktif ? 'aktif' : 'nonaktif'}">${esc(record[column] || 'Aktif')}</span></td>`;
          }
          return `<td>${index === 0 ? `<span class="primary-text">${esc(record[column] || '—')}</span>` : esc(record[column] || '—')}</td>`;
        }).join('') + '<td><button type="button" class="btn btn-sm" data-edit-row>Ubah</button> <button type="button" class="btn btn-sm btn-danger" data-delete-row>Hapus</button></td>';
        tbody.append(tr);
      });
    } catch (_) {}
  });

  // Multi-semester activation (Tidak hanya 1 semester aktif)
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-semester-toggle]');
    if (!button) return;
    const row = button.closest('tr');
    const status = row?.querySelector('.status');
    const isCurrentlyActive = status?.classList.contains('aktif');
    if (isCurrentlyActive) {
      status.className = 'status nonaktif';
      status.textContent = 'Nonaktif';
      button.textContent = 'Aktifkan';
      button.className = 'btn btn-sm';
      notify('Semester telah dinonaktifkan.');
    } else {
      status.className = 'status aktif';
      status.textContent = 'Aktif';
      button.textContent = 'Nonaktifkan';
      button.className = 'btn btn-sm btn-danger';
      notify('Semester telah diaktifkan. Lebih dari 1 semester dapat aktif bersamaan.');
    }
  });

  document.querySelectorAll('[data-protected-delete]').forEach((button) => button.addEventListener('click', () => notify(button.dataset.protectedDelete || 'Data masih digunakan dan tidak dapat dihapus.')));
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-delete-row]');
    if (!btn) return;
    btn.closest('tr')?.remove();
    notify('Data berhasil dihapus.');
  });

  // Edit Row handling (Ubah button)
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.textContent.trim() !== 'Ubah') return;
    const row = button.closest('tr');
    const tbody = row?.closest('tbody[data-storage]');
    const modal = document.getElementById('formModal');
    const form = modal?.querySelector('form[data-prototype-form]');
    if (!row || !tbody || !form || !modal) return;
    const columns = (tbody.dataset.columns || '').split(',').filter(Boolean);
    columns.forEach((column, index) => {
      const control = form.elements.namedItem(column);
      if (control && row.cells[index]) control.value = row.cells[index].innerText.trim();
    });
    row.id = `editing-${tbody.dataset.storage}-${Math.random().toString(36).slice(2,8)}`;
    form.dataset.editRow = row.id;
    const heading = modal.querySelector('.modal-head h2');
    if (heading && !modal.dataset.defaultHeading) modal.dataset.defaultHeading = heading.textContent;
    if (heading) heading.textContent = 'Ubah data';
    modal.classList.add('open');
  });

  // Arsip Digital: Edit modal handling (Preview, Re-upload, Delete)
  let activeArchiveRow = null;
  let activeArchiveDoc = 'dhk';
  document.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-archive]');
    if (!editBtn) return;
    activeArchiveRow = editBtn.closest('tr');
    activeArchiveDoc = editBtn.dataset.editArchive || 'dhk';
    const modal = document.getElementById('editArchiveModal');
    if (!modal) return;
    const className = activeArchiveRow.cells[0]?.querySelector('b')?.textContent || 'Kelas';
    const docLabel = activeArchiveDoc.toUpperCase();
    const title = modal.querySelector('#editArchiveTitle');
    if (title) title.textContent = `Edit Arsip ${docLabel} — ${className}`;
    modal.classList.add('open');
  });

  const btnDeleteArchive = document.getElementById('btnDeleteArchive');
  if (btnDeleteArchive) {
    btnDeleteArchive.addEventListener('click', () => {
      if (activeArchiveRow) {
        const cellIndex = activeArchiveDoc === 'dhk' ? 1 : 2;
        const cell = activeArchiveRow.cells[cellIndex];
        if (cell) cell.innerHTML = '<span class="status pending">Menunggu</span>';
      }
      document.getElementById('editArchiveModal')?.classList.remove('open');
      notify('Dokumen arsip berhasil dihapus. Status berubah menjadi Menunggu.');
    });
  }

  const btnSaveArchive = document.getElementById('btnSaveArchive');
  if (btnSaveArchive) {
    btnSaveArchive.addEventListener('click', () => {
      if (activeArchiveRow) {
        const cellIndex = activeArchiveDoc === 'dhk' ? 1 : 2;
        const cell = activeArchiveRow.cells[cellIndex];
        if (cell) cell.innerHTML = '<span class="status verified">Sudah unggah</span>';
      }
      document.getElementById('editArchiveModal')?.classList.remove('open');
      notify('Dokumen arsip berhasil diperbarui. Status tercatat Sudah unggah.');
    });
  }

  // Filter Mahasiswa Peserta Kelas Modal (Prodi & Angkatan)
  const filterMhsProdi = document.getElementById('modalFilterProdi');
  const filterMhsAngkatan = document.getElementById('modalFilterAngkatan');
  const filterMhsModal = () => {
    const prodiVal = (filterMhsProdi?.value || 'semua').toLowerCase();
    const angkatanVal = (filterMhsAngkatan?.value || 'semua').toLowerCase();
    document.querySelectorAll('#studentModal tbody tr').forEach((row) => {
      const rowProdi = (row.dataset.prodi || '').toLowerCase();
      const rowAngkatan = (row.dataset.angkatan || '').toLowerCase();
      const matchProdi = prodiVal === 'semua' || rowProdi.includes(prodiVal);
      const matchAngkatan = angkatanVal === 'semua' || rowAngkatan === angkatanVal;
      row.hidden = !(matchProdi && matchAngkatan);
    });
  };
  filterMhsProdi?.addEventListener('change', filterMhsModal);
  filterMhsAngkatan?.addEventListener('change', filterMhsModal);

  // Filter Departemen pada Dosen PJMK
  const filterPjmkDeptSelect = document.getElementById('pjmkFilterDept');
  const selectDosenPjmk = document.getElementById('selectDosenPjmk');
  filterPjmkDeptSelect?.addEventListener('change', () => {
    const dept = filterPjmkDeptSelect.value;
    if (!selectDosenPjmk) return;
    let hasVisibleSelected = false;
    Array.from(selectDosenPjmk.options).forEach((opt) => {
      if (!opt.value) return;
      const optDept = opt.dataset.dept || '';
      const isVisible = dept === 'semua' || optDept === dept;
      opt.hidden = !isVisible;
      if (isVisible && opt.value === selectDosenPjmk.value) {
        hasVisibleSelected = true;
      }
    });
    if (!hasVisibleSelected) {
      const firstVisible = Array.from(selectDosenPjmk.options).find((opt) => !opt.hidden && opt.value);
      if (firstVisible) {
        selectDosenPjmk.value = firstVisible.value;
      }
    }
  });

  // Filter Departemen pada Tambah Dosen Pengampu
  const filterDeptSelect = document.getElementById('modalFilterDept');
  const selectDosenPengampu = document.getElementById('selectDosenPengampu');
  filterDeptSelect?.addEventListener('change', () => {
    const dept = filterDeptSelect.value;
    if (!selectDosenPengampu) return;
    Array.from(selectDosenPengampu.options).forEach((opt) => {
      if (!opt.value) return;
      const optDept = opt.dataset.dept || '';
      opt.hidden = dept !== 'semua' && optDept !== dept;
    });
    selectDosenPengampu.value = '';
  });

  // Tambah Dosen Pengampu ke daftar
  const btnAddPengampu = document.getElementById('btnAddPengampuSubmit');
  btnAddPengampu?.addEventListener('click', () => {
    if (!selectDosenPengampu || !selectDosenPengampu.value) {
      notify('Pilih dosen pengampu terlebih dahulu.');
      return;
    }
    const selectedText = selectDosenPengampu.options[selectDosenPengampu.selectedIndex].text;
    const nip = selectDosenPengampu.value;
    const list = document.getElementById('pengampuList');
    if (list) {
      const item = document.createElement('div');
      item.className = 'legend-row';
      item.style.alignItems = 'center';
      item.innerHTML = `<span><b>${esc(selectedText)}</b><br><small class="secondary-text">NIP: ${esc(nip)}</small></span><button type="button" class="btn btn-sm btn-danger" data-remove-pengampu>Hapus</button>`;
      list.appendChild(item);
    }
    document.getElementById('pengampuModal')?.classList.remove('open');
    notify('Dosen pengampu berhasil ditambahkan.');
  });

  // Hapus Dosen Pengampu dari daftar
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove-pengampu]');
    if (!btn) return;
    btn.closest('.legend-row')?.remove();
    notify('Dosen pengampu berhasil dihapus dari kelas.');
  });

  // Export Format Switcher (PDF / Excel)
  document.querySelectorAll('[data-export-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const formatSelect = document.querySelector('select[name="export_format"]') || document.getElementById('exportFormat');
      const format = formatSelect?.value || 'pdf';
      const docName = btn.dataset.docName || 'Dokumen';
      if (format === 'pdf') {
        window.print();
      } else {
        const link = document.createElement('a');
        link.href = 'data:application/vnd.ms-excel;charset=utf-8,Mock%20Excel%20Content';
        link.download = `${docName.replace(/\s+/g, '_')}_Ganjil_2026.xlsx`;
        link.click();
        notify(`Mengunduh berkas ${docName} dalam format Excel (.xlsx)...`);
      }
    });
  });

  document.querySelectorAll('[data-login-form]').forEach((form) => form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const email = form.querySelector('[name="email"]')?.value.toLowerCase();
    const password = form.querySelector('[name="password"]')?.value;
    if (email === 'admin@fkg.ac.id' && password === 'NEXT2026!') { sessionStorage.removeItem('next:logged-out'); location.href = '../index.html'; }
    else document.querySelector('.login-error')?.classList.add('show');
  }));
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href$="login.html"]');
    if (link) sessionStorage.setItem('next:logged-out', 'yes');
  });
  document.querySelectorAll('[data-toggle-password]').forEach((button) => button.addEventListener('click', () => { const input = document.getElementById(button.dataset.togglePassword); if (input) input.type = input.type === 'password' ? 'text' : 'password'; }));

  document.querySelectorAll('[data-download-template]').forEach((button) => button.addEventListener('click', () => {
    const csv = button.dataset.downloadTemplate;
    const blob = new Blob([`\ufeff${csv}\n`], {type:'text/csv;charset=utf-8'});
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `template-${button.dataset.templateName || 'data'}.csv`; link.click(); URL.revokeObjectURL(link.href);
  }));
  document.querySelectorAll('[data-export-csv]').forEach((button) => button.addEventListener('click', () => {
    const table = document.querySelector(button.dataset.exportCsv); if (!table) return;
    const content = [...table.querySelectorAll('tr')].map((row) => [...row.querySelectorAll('th,td')].map((cell) => `"${cell.innerText.replaceAll('"','""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\ufeff'+content],{type:'text/csv;charset=utf-8'})); link.download = button.dataset.filename || 'rekap.csv'; link.click(); URL.revokeObjectURL(link.href);
  }));
  document.querySelectorAll('[data-save]').forEach((button) => button.addEventListener('click', () => {
    const scores = [...document.querySelectorAll('[data-score-input]')];
    const invalid = scores.find((input) => !input.checkValidity());
    if (invalid) { invalid.reportValidity(); return; }
    notify(button.dataset.save || 'Perubahan berhasil disimpan.');
  });
  document.querySelectorAll('[data-tab-link]').forEach((button) => button.addEventListener('click', () => { document.querySelectorAll('[data-tab-link]').forEach((tab) => tab.classList.remove('active')); button.classList.add('active'); const target = document.querySelector(button.dataset.tabLink); if (target) target.scrollIntoView({behavior:'smooth',block:'nearest'}); }));
})();
