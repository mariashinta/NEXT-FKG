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
  const formatClassName = (programOption, year) => {
    const level = programOption?.dataset.level || '';
    const fullProgramCode = programOption?.dataset.code || '';
    const programCode = fullProgramCode.startsWith(`${level}-`) ? fullProgramCode.slice(level.length + 1) : fullProgramCode;
    return level && programCode && year ? `${level} - ${programCode} - ${year}` : '';
  };
  const statusStyle = (raw) => {
    const status = String(raw || '').trim().toLocaleLowerCase('id');
    if (status === 'sudah unggah') return 'uploaded';
    if (status === 'menunggu') return 'pending';
    if (status === 'ditolak') return 'rejected';
    if (status === 'nonaktif' || status === 'tidak aktif') return 'nonaktif';
    if (status === 'cuti') return 'uploaded';
    if (status === 'lulus' || status === 'aktif') return 'aktif';
    return 'info';
  };
  function updateParticipantCount() {
    const tableBody = document.querySelector('#rows');
    const rows = tableBody?.querySelectorAll('tr') || [];
    const counter = document.querySelector('[data-participant-count]');
    if (!counter) return;
    const capacity = Number(counter.dataset.capacity || 30);
    const initialTotal = Number(counter.dataset.initialCount || rows.length);
    const initialRows = Number(tableBody.dataset.initialRows || rows.length);
    const total = Math.max(0, initialTotal + rows.length - initialRows);
    counter.textContent = `${total} dari ${capacity} mahasiswa`;
    const progress = document.querySelector('[data-participant-progress]');
    if (progress) progress.style.width = `${Math.min(100, total / capacity * 100)}%`;
  }

  const actionDialogMarkup = `<div class="modal-backdrop" id="prototypeActionModal" aria-hidden="true"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="prototypeActionTitle" aria-describedby="prototypeActionMessage"><div class="modal-head"><div><div class="eyebrow" id="prototypeActionEyebrow">Konfirmasi</div><h2 id="prototypeActionTitle"></h2></div><button class="modal-close" type="button" data-close-modal aria-label="Tutup dialog">×</button></div><p id="prototypeActionMessage" class="page-intro" style="margin:0 0 14px"></p><div id="prototypeActionContent"></div><div class="form-actions"><button class="btn" type="button" id="prototypeActionCancel" data-close-modal>Tutup</button><button class="btn btn-danger" type="button" id="prototypeActionConfirm" hidden>Konfirmasi</button></div></section></div>`;
  document.body.insertAdjacentHTML('beforeend', actionDialogMarkup);
  const actionDialog = document.getElementById('prototypeActionModal');
  let actionOnConfirm = null;
  let lastModalTrigger = null;
  const closeModal = (modal) => {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    modal.querySelector('.modal')?.setAttribute('aria-hidden', 'true');
    if (modal === actionDialog) actionOnConfirm = null;
    if (lastModalTrigger?.isConnected) lastModalTrigger.focus();
  };
  const openModal = (modal, trigger = document.activeElement) => {
    if (!modal) return;
    lastModalTrigger = trigger;
    modal.setAttribute('aria-hidden', 'false');
    modal.querySelector('.modal')?.setAttribute('aria-hidden', 'false');
    modal.classList.add('open');
    requestAnimationFrame(() => modal.querySelector('input:not([type="hidden"]),select,textarea,button:not([disabled]),a[href]')?.focus());
  };
  const showActionDialog = ({title, message, confirmLabel, onConfirm, content, tone = 'info'}) => {
    actionDialog.querySelector('#prototypeActionTitle').textContent = title;
    actionDialog.querySelector('#prototypeActionMessage').textContent = message;
    actionDialog.querySelector('#prototypeActionEyebrow').textContent = tone === 'danger' ? 'Perlu perhatian' : 'Informasi';
    const contentHost = actionDialog.querySelector('#prototypeActionContent');
    contentHost.replaceChildren();
    if (content) contentHost.append(content);
    const confirmButton = actionDialog.querySelector('#prototypeActionConfirm');
    const cancelButton = actionDialog.querySelector('#prototypeActionCancel');
    confirmButton.hidden = !onConfirm;
    confirmButton.textContent = confirmLabel || 'Konfirmasi';
    confirmButton.className = `btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`;
    cancelButton.textContent = onConfirm ? 'Batal' : 'Tutup';
    actionOnConfirm = onConfirm || null;
    openModal(actionDialog);
  };
  actionDialog.querySelector('#prototypeActionConfirm').addEventListener('click', () => {
    const callback = actionOnConfirm;
    closeModal(actionDialog);
    callback?.();
  });
  document.querySelectorAll('.modal').forEach((modal) => {
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    const title = modal.querySelector('.modal-head h2');
    if (title) {
      if (!title.id) title.id = `modal-title-${Math.random().toString(36).slice(2,8)}`;
      modal.setAttribute('aria-labelledby', title.id);
    }
  });

  document.querySelectorAll('.mobile-menu').forEach((button) => button.addEventListener('click', () => document.querySelector('.sidebar')?.classList.toggle('open')));
  document.querySelectorAll('[data-open-modal]').forEach((button) => button.addEventListener('click', () => {
    const modal = document.getElementById(button.dataset.openModal);
    const form = modal?.querySelector('form');
    const heading = modal?.querySelector('.modal-head h2');
    if (form) { form.reset(); delete form.dataset.editRow; }
    if (heading && modal.dataset.defaultHeading) heading.textContent = modal.dataset.defaultHeading;
    openModal(modal, button);
  }));
  document.addEventListener('click', (event) => {
    const closeButton = event.target.closest('[data-close-modal]');
    if (closeButton) { closeModal(closeButton.closest('.modal-backdrop')); return; }
    if (event.target.classList?.contains('modal-backdrop')) closeModal(event.target);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal([...document.querySelectorAll('.modal-backdrop.open')].at(-1));
    if (event.key === 'Tab') {
      const modal = [...document.querySelectorAll('.modal-backdrop.open')].at(-1);
      if (!modal) return;
      const focusable = [...modal.querySelectorAll('button:not([disabled]):not([hidden]),input:not([disabled]):not([hidden]),select:not([disabled]),textarea:not([disabled]),a[href]')];
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
    }
  });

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
    if (raw == null || String(raw).trim() === '') return '';
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > 100) return '';
    if (score >= 85) return 'A'; if (score >= 75) return 'B+'; if (score >= 65) return 'B';
    if (score >= 55) return 'C+'; if (score >= 45) return 'C'; if (score >= 35) return 'D'; return 'E';
  };
  const scoreModeSelect = document.querySelector('[data-score-mode]');
  const getScoreMode = () => scoreModeSelect?.value === 'huruf' ? 'huruf' : 'angka';
  const activeScoreInput = (row) => row.querySelector(getScoreMode() === 'huruf' ? '[data-score-letter-input]' : '[data-score-number-input]');
  const updateScoreRow = (row) => {
    const numberInput = row.querySelector('[data-score-number-input]');
    const numberEmpty = row.querySelector('[data-score-number-empty]');
    const letter = row.querySelector('[data-score-letter]');
    const letterInput = row.querySelector('[data-score-letter-input]');
    const mode = getScoreMode();
    const savedMode = row.dataset.scoreEntryMode || 'angka';
    if (mode === 'angka') {
      if (numberInput) { numberInput.hidden = false; numberInput.readOnly = false; numberInput.required = true; numberInput.setCustomValidity(numberInput.value !== '' && !gradeLetter(numberInput.value) ? 'Masukkan nilai angka antara 0 dan 100.' : ''); }
      if (numberEmpty) numberEmpty.hidden = true;
      if (letter) { letter.textContent = savedMode === 'angka' ? (gradeLetter(numberInput?.value) || '—') : (letterInput?.value || '—'); letter.hidden = false; }
      if (letterInput) { letterInput.hidden = true; letterInput.required = false; }
    } else {
      if (numberInput) {
        numberInput.readOnly = savedMode === 'angka';
        numberInput.required = false;
        numberInput.setCustomValidity('');
        numberInput.hidden = savedMode === 'huruf';
      }
      if (numberEmpty) numberEmpty.hidden = savedMode !== 'huruf';
      if (letter) letter.hidden = true;
      if (letterInput) { letterInput.hidden = false; letterInput.required = true; }
    }
  };
  const scoreRows = [...document.querySelectorAll('[data-score-row]')];
  scoreRows.forEach((row) => {
    const numberInput = row.querySelector('[data-score-number-input]');
    const letterInput = row.querySelector('[data-score-letter-input]');
    const markPending = () => {
      row.dataset.scoreDirty = 'true';
      const status = row.querySelector('.status');
      if (status) { status.className = 'status pending'; status.textContent = 'Belum disimpan'; }
    };
    numberInput?.addEventListener('input', () => {
      row.dataset.scoreEntryMode = 'angka';
      const value = gradeLetter(numberInput.value);
      if (letterInput) letterInput.value = value;
      updateScoreRow(row);
      markPending();
      updateScoreExportPreview();
    });
    letterInput?.addEventListener('change', () => {
      row.dataset.scoreEntryMode = 'huruf';
      if (numberInput) numberInput.value = '';
      updateScoreRow(row);
      markPending();
      updateScoreExportPreview();
    });
    updateScoreRow(row);
  });
  scoreModeSelect?.addEventListener('change', () => {
    const letterMode = getScoreMode() === 'huruf';
    document.querySelectorAll('[data-score-letter-heading]').forEach((node) => { node.textContent = letterMode ? 'Nilai huruf' : 'Konversi huruf'; });
    document.querySelectorAll('[data-score-mode-hint]').forEach((node) => {
      node.textContent = letterMode
        ? 'Pilih nilai huruf secara langsung. Nilai angka tidak dibuat otomatis; baris lain yang tidak diubah tetap tersimpan.'
        : 'Nilai huruf dihitung otomatis sesuai rentang konversi. Metode ini berlaku pada baris yang diubah.';
    });
    scoreRows.forEach(updateScoreRow);
    updateScoreExportPreview();
  });

  const scoreContext = document.querySelector('[data-score-context]');
  const scoreEmptyState = document.querySelector('#scoreEmptyState');
  const scoreCount = document.querySelector('[data-score-count]');
  const updateScoreRows = () => {
    scoreRows.forEach((row) => { row.hidden = false; });
    const visibleCount = scoreRows.length;
    if (scoreEmptyState) scoreEmptyState.hidden = visibleCount > 0;
    const rosterCount = Number(scoreContext?.dataset.rosterCount || visibleCount);
    if (scoreCount) scoreCount.textContent = `${visibleCount} dari ${rosterCount} mahasiswa · nilai di luar rentang ditolak`;
  };
  const updateScoreExportPreview = () => {
    const preview = document.querySelector('[data-score-preview-rows]');
    if (!preview) return;
    const className = scoreContext?.dataset.class || '';
    const semester = scoreContext?.dataset.semester || '';
    const course = scoreContext?.dataset.course || '';
    const contextReady = Boolean(className && semester && course);
    document.querySelectorAll('[data-score-preview-class]').forEach((node) => { node.textContent = contextReady ? className : 'Kelas'; });
    document.querySelectorAll('[data-score-preview-semester]').forEach((node) => { node.textContent = contextReady ? semester : 'Semester'; });
    document.querySelectorAll('[data-score-preview-course]').forEach((node) => { node.textContent = contextReady ? course : 'Mata kuliah'; });
    const matchingRows = contextReady ? scoreRows.filter((row) => !row.hidden) : [];
    document.querySelectorAll('[data-score-preview-count]').forEach((node) => { node.textContent = String(matchingRows.length); });
    preview.replaceChildren();
    if (!matchingRows.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.style.textAlign = 'center';
      cell.textContent = contextReady ? 'Belum ada mahasiswa pada kelas ini.' : 'Informasi kelas belum tersedia.';
      row.append(cell);
      preview.append(row);
      return;
    }
    matchingRows.forEach((source, index) => {
      const cells = source.querySelectorAll('td');
      const row = document.createElement('tr');
      const rowMode = source.dataset.scoreEntryMode || 'angka';
      const values = [String(index + 1), cells[1]?.textContent.trim() || '', cells[2]?.textContent.trim() || '', rowMode === 'angka' ? (source.querySelector('[data-score-number-input]')?.value || '—') : '—', rowMode === 'angka' ? (source.querySelector('[data-score-letter]')?.textContent.trim() || '—') : (source.querySelector('[data-score-letter-input]')?.value || '—')];
      values.forEach((value) => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      });
      preview.append(row);
    });
  };
  updateScoreRows();
  updateScoreExportPreview();
  document.querySelectorAll('input[type="file"][data-upload]').forEach((input) => {
    const fileChanged = (file) => {
      if (!file) return;
      const allowed = input.dataset.upload === 'import' ? /\.(csv|xlsx)$/i.test(file.name) : /\.(pdf|jpe?g|png)$/i.test(file.name);
      const maxBytes = 5 * 1024 * 1024;
      if (!allowed) { notify(input.dataset.upload === 'import' ? 'Gunakan berkas CSV atau Excel (.csv atau .xlsx).' : 'Format tidak didukung. Gunakan PDF, JPG, JPEG, atau PNG.'); input.value = ''; return; }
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
      zone.addEventListener('drop', (event) => { event.preventDefault(); zone.classList.remove('dragover'); if (event.dataTransfer.files[0]) { try { input.files = event.dataTransfer.files; } catch (_) {} fileChanged(event.dataTransfer.files[0]); } });
    }
  });

  document.querySelectorAll('[data-prototype-form]').forEach((form) => form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const storage = form.dataset.prototypeForm;
    const record = Object.fromEntries(new FormData(form).entries());
    const editingRow = form.dataset.editRow && document.getElementById(form.dataset.editRow);
    const uniqueField = ({prodi:'kode', mahasiswa:'nim', dosen:'nip', matakuliah:'kode'})[storage];
    const rows = storage && document.querySelector(`tbody[data-storage="${storage}"]`);
    const uniqueControl = uniqueField && form.elements.namedItem(uniqueField);
    if (uniqueControl && rows) {
      const fieldIndex = (rows.dataset.columns || '').split(',').indexOf(uniqueField);
      const duplicate = [...rows.querySelectorAll('tr')].some((row) => row !== editingRow && row.cells[fieldIndex]?.innerText.trim().toLocaleLowerCase('id') === String(record[uniqueField] || '').trim().toLocaleLowerCase('id'));
      if (duplicate) {
        uniqueControl.setCustomValidity(`${uniqueField.toUpperCase()} atau kode harus unik.`);
        uniqueControl.reportValidity();
        uniqueControl.addEventListener('input', () => uniqueControl.setCustomValidity(''), {once:true});
        return;
      }
    }
    if (editingRow) {
      const columns = (editingRow.closest('tbody')?.dataset.columns || '').split(',').filter(Boolean);
      columns.forEach((column, index) => {
        if (editingRow.cells[index]) {
          if (column === 'status') {
            editingRow.cells[index].innerHTML = `<span class="status ${statusStyle(record[column])}">${esc(record[column] || 'Aktif')}</span>`;
          } else {
            editingRow.cells[index].textContent = record[column] || '—';
          }
        }
      });
      delete form.dataset.editRow;
      const heading = form.closest('.modal')?.querySelector('.modal-head h2');
      const modal = form.closest('.modal-backdrop');
      if (heading && modal?.dataset.defaultHeading) heading.textContent = modal.dataset.defaultHeading;
      form.reset(); closeModal(form.closest('.modal-backdrop'));
      notify('Perubahan data berhasil disimpan dan tampil pada daftar.');
      return;
    }
    if (storage) {
      if (rows) {
        const columns = (rows.dataset.columns || '').split(',').filter(Boolean);
        const tr = document.createElement('tr'); tr.dataset.filterValue = record.status || record.jenjang || record.departemen || record.prodi || '';
        tr.innerHTML = columns.map((column, index) => {
          if (column === 'status') {
            return `<td><span class="status ${statusStyle(record[column])}">${esc(record[column] || 'Aktif')}</span></td>`;
          }
          return `<td>${index === 0 ? `<span class="primary-text">${esc(record[column] || '—')}</span>` : esc(record[column] || '—')}</td>`;
        }).join('') + '<td><button type="button" class="btn btn-sm" data-edit-row>Ubah</button> <button type="button" class="btn btn-sm btn-danger" data-delete-row>Hapus</button></td>';
        rows.append(tr);
        try { const saved = JSON.parse(localStorage.getItem(`next:${storage}`) || '[]'); saved.push(record); localStorage.setItem(`next:${storage}`, JSON.stringify(saved)); } catch (_) {}
      }
    }
    form.reset(); closeModal(form.closest('.modal-backdrop'));
    notify(form.dataset.success || 'Data berhasil disimpan.');
  }));

  const academicMonths = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const displayAcademicDate = (value) => {
    if (!value) return '—';
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.valueOf()) ? value : `${String(date.getDate()).padStart(2,'0')} ${academicMonths[date.getMonth()]} ${date.getFullYear()}`;
  };
  const inputAcademicDate = (value) => {
    const match = String(value || '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
    if (!match) return '';
    const month = academicMonths.findIndex((item) => item.toLowerCase() === match[2].slice(0,3).toLowerCase());
    return month < 0 ? '' : `${match[3]}-${String(month + 1).padStart(2,'0')}-${String(match[1]).padStart(2,'0')}`;
  };

  document.querySelectorAll('[data-semester-form]').forEach((form) => form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const record = Object.fromEntries(new FormData(form).entries());
    const editingRow = form.dataset.editRow && document.getElementById(form.dataset.editRow);
    let row = editingRow;
    if (row) {
      row.cells[0].textContent = record.tahun;
      row.cells[1].textContent = record.semester;
      row.cells[2].textContent = displayAcademicDate(record.mulai);
      row.cells[3].textContent = displayAcademicDate(record.selesai);
      row.cells[4].innerHTML = `<span class="status ${statusStyle(record.status)}">${esc(record.status)}</span>`;
      const toggle = row.querySelector('[data-semester-toggle]');
      toggle.textContent = record.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan';
      toggle.className = `btn btn-sm ${record.status === 'Aktif' ? 'btn-danger' : ''}`;
    } else {
      row = document.createElement('tr');
      row.innerHTML = `<td>${esc(record.tahun)}</td><td>${esc(record.semester)}</td><td>${esc(displayAcademicDate(record.mulai))}</td><td>${esc(displayAcademicDate(record.selesai))}</td><td><span class="status ${statusStyle(record.status)}">${esc(record.status)}</span></td><td><button class="btn btn-sm ${record.status === 'Aktif' ? 'btn-danger' : ''}" data-semester-toggle>${record.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button> <button class="btn btn-sm" data-edit-semester>Ubah</button> <button class="btn btn-sm btn-danger" data-delete-row>Hapus</button></td>`;
      document.querySelector('#semesterRows')?.append(row);
    }
    delete form.dataset.editRow;
    form.reset();
    const modal = form.closest('.modal-backdrop');
    const heading = modal?.querySelector('.modal-head h2');
    if (heading && modal?.dataset.defaultHeading) heading.textContent = modal.dataset.defaultHeading;
    closeModal(modal);
    notify(editingRow ? 'Perubahan semester tersimpan.' : 'Semester berhasil ditambahkan.');
  }));
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-semester]');
    if (!button) return;
    const row = button.closest('tr');
    const modal = document.getElementById('formModal');
    const form = modal?.querySelector('[data-semester-form]');
    if (!row || !modal || !form) return;
    const values = {tahun:row.cells[0]?.innerText.trim(), semester:row.cells[1]?.innerText.trim(), mulai:inputAcademicDate(row.cells[2]?.innerText.trim()), selesai:inputAcademicDate(row.cells[3]?.innerText.trim()), status:row.cells[4]?.innerText.trim()};
    Object.entries(values).forEach(([name,value]) => { const control=form.elements.namedItem(name); if (control) control.value=value; });
    if (!modal.dataset.defaultHeading) modal.dataset.defaultHeading = modal.querySelector('.modal-head h2')?.textContent || 'Tambah semester';
    modal.querySelector('.modal-head h2').textContent = 'Ubah semester';
    row.id = `editing-semester-${Math.random().toString(36).slice(2,8)}`;
    form.dataset.editRow = row.id;
    openModal(modal, button);
  });

  document.querySelector('[data-class-create-form]')?.addEventListener('submit', (event) => {
    const form = event.currentTarget;
    event.preventDefault();
    if (!form.reportValidity()) return;
    const courseSelect = form.elements.namedItem('mata_kuliah');
    const record = Object.fromEntries(new FormData(form).entries());
    const courseOption = courseSelect?.selectedOptions[0];
    const programOption = form.elements.namedItem('prodi')?.selectedOptions[0];
    const className = formatClassName(programOption, record.angkatan);
    const row = document.createElement('tr');
    row.dataset.filterValue = record.prodi.startsWith('PPDGS') ? 'PPDGS' : record.prodi.startsWith('S3') ? 'S3' : 'S2';
    row.innerHTML = `<td><span class="primary-text">${esc(className)}</span></td><td>${esc(courseOption?.dataset.course || courseOption?.textContent.split(' · ')[0] || '')}</td><td>${esc(record.prodi)}</td><td>Belum ditetapkan</td><td>0 / 30</td><td>${esc(record.semester)}</td><td><a class="btn btn-sm" href="kelas-detail.html">Rincian</a></td>`;
    document.querySelector('#rows')?.append(row);
    form.reset(); closeModal(form.closest('.modal-backdrop'));
    notify('Kelas baru berhasil ditambahkan ke daftar.');
  });

  document.querySelectorAll('[data-class-name-form]').forEach((form) => {
    const updateClassNamePreview = () => {
      const program = form.elements.namedItem('prodi')?.selectedOptions[0];
      const year = form.elements.namedItem('angkatan')?.value;
      const preview = form.elements.namedItem('namaKelas');
      if (preview) preview.value = formatClassName(program, year);
    };
    form.elements.namedItem('prodi')?.addEventListener('change', updateClassNamePreview);
    form.elements.namedItem('angkatan')?.addEventListener('change', updateClassNamePreview);
    updateClassNamePreview();
  });

  document.querySelector('[data-class-info-form]')?.addEventListener('submit', (event) => {
    const form = event.currentTarget;
    event.preventDefault();
    if (!form.reportValidity()) return;
    const record = Object.fromEntries(new FormData(form).entries());
    const course = form.elements.namedItem('course').selectedOptions[0];
    const program = form.elements.namedItem('prodi').selectedOptions[0];
    const courseName = course?.dataset.course || course?.textContent.split(' · ')[0] || '';
    const courseCode = course?.dataset.code || course?.textContent.split(' · ').at(-1) || '';
    const className = formatClassName(program, record.angkatan);
    const setText = (selector, value) => document.querySelectorAll(selector).forEach((element) => element.textContent = value);
    setText('[data-class-course-name]', courseName);
    setText('[data-class-course-code]', courseCode);
    setText('[data-class-name]', className);
    setText('[data-class-year]', `Angkatan ${record.angkatan}`);
    setText('[data-class-program]', record.prodi);
    setText('[data-class-semester]', record.semester);
    form.elements.namedItem('angkatan').defaultValue = record.angkatan;
    const rememberSelection = (name, value) => {
      const control = form.elements.namedItem(name);
      [...control.options].forEach((option) => { option.defaultSelected = (option.value || option.textContent) === value; });
    };
    rememberSelection('course', record.course);
    rememberSelection('prodi', record.prodi);
    rememberSelection('semester', record.semester);
    const summary = document.getElementById('classDetailIntro');
    if (summary) summary.textContent = `${className} · ${record.semester}`;
    closeModal(form.closest('.modal-backdrop'));
    notify('Informasi kelas berhasil diperbarui.');
  });

  document.querySelectorAll('[data-storage]').forEach((tbody) => {
    try {
      const records = JSON.parse(localStorage.getItem(`next:${tbody.dataset.storage}`) || '[]');
      const columns = (tbody.dataset.columns || '').split(',').filter(Boolean);
      records.forEach((record) => {
        const tr = document.createElement('tr');
        tr.innerHTML = columns.map((column, index) => {
          if (column === 'status') {
            return `<td><span class="status ${statusStyle(record[column])}">${esc(record[column] || 'Aktif')}</span></td>`;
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

  document.addEventListener('click', (event) => {
    const confirmedLink = event.target.closest('[data-confirm-message]');
    if (confirmedLink) {
      event.preventDefault();
      showActionDialog({title:confirmedLink.dataset.confirmTitle || 'Konfirmasi tindakan', message:confirmedLink.dataset.confirmMessage, confirmLabel:confirmedLink.dataset.confirmLabel || 'Lanjutkan', tone:confirmedLink.dataset.confirmTone || 'danger', onConfirm:() => { if (confirmedLink.href) { if (confirmedLink.href.endsWith('login.html')) sessionStorage.setItem('next:logged-out', 'yes'); location.href = confirmedLink.href; } }});
      return;
    }
    const blocked = event.target.closest('[data-protected-delete]');
    if (blocked) {
      showActionDialog({title:'Data tidak dapat dihapus', message:blocked.dataset.protectedDelete || 'Data ini masih digunakan.', tone:'danger'});
      return;
    }
    const btn = event.target.closest('[data-delete-row]');
    if (!btn) return;
    const row = btn.closest('tr');
    const label = row?.cells[1]?.innerText.trim() || row?.cells[0]?.innerText.trim() || 'data terpilih';
    showActionDialog({title:'Hapus data?', message:`Data “${label}” akan dihapus dari daftar.`, confirmLabel:'Hapus', tone:'danger', onConfirm:() => {
      const tbody = row?.closest('tbody[data-storage]');
      if (tbody) {
        const key = row.cells[0]?.innerText.trim();
        try {
          const entries = JSON.parse(localStorage.getItem(`next:${tbody.dataset.storage}`) || '[]');
          const columns = (tbody.dataset.columns || '').split(',');
          localStorage.setItem(`next:${tbody.dataset.storage}`, JSON.stringify(entries.filter((entry) => String(entry[columns[0]] || '') !== key)));
        } catch (_) {}
      }
      row?.remove();
      updateParticipantCount();
      notify('Data berhasil dihapus.');
    }});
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
    const editTitles = {prodi:'Ubah program studi', mahasiswa:'Ubah data mahasiswa', dosen:'Ubah data dosen', matakuliah:'Ubah mata kuliah'};
    if (heading) heading.textContent = editTitles[form.dataset.prototypeForm] || 'Ubah data';
    openModal(modal, button);
  });

  // Arsip Digital: Upload, preview, re-upload, and delete actions
  let activeArchiveRow = null;
  let activeArchiveDoc = 'dhk';
  let activeArchiveFile = null;
  let activeArchivePreviewUrl = null;
  const archiveRows = [...document.querySelectorAll('[data-archive-rows] tr')];
  const archiveSemester = document.getElementById('archiveSemester');
  const archiveClass = document.getElementById('archiveClass');
  const archiveCourse = document.getElementById('archiveCourse');
  const archiveType = document.getElementById('archiveType');
  const archiveStatusFilter = document.querySelector('[data-archive-status-filter]');
  const archiveTypeFilter = document.querySelector('[data-archive-type-filter]');
  const archiveSearch = document.querySelector('[data-archive-search]');
  const archiveRowsFor = (semester, classId) => archiveRows.filter((row) =>
    (!semester || row.dataset.semester === semester) && (!classId || row.dataset.classId === classId));
  const populateArchiveSelect = (select, rows, valueKey, labelForRow, placeholder) => {
    if (!select) return;
    select.replaceChildren(new Option(placeholder, ''));
    const seen = new Set();
    rows.forEach((row) => {
      const value = row.dataset[valueKey];
      if (!value || seen.has(value)) return;
      seen.add(value);
      select.add(new Option(labelForRow(row), value));
    });
  };
  const refreshArchiveFilters = () => {
    const query = (archiveSearch?.value || '').trim().toLocaleLowerCase('id');
    const status = archiveStatusFilter?.value || 'semua';
    const type = archiveTypeFilter?.value || 'semua';
    archiveRows.forEach((row) => {
      const statusCells = type === 'semua'
        ? [row.querySelector('[data-archive-status="dhk"]'), row.querySelector('[data-archive-status="dhun"]')]
        : [row.querySelector(`[data-archive-status="${type}"]`)];
      const matchesStatus = status === 'semua' || statusCells.some((cell) => cell?.textContent.trim().toLocaleLowerCase('id') === status);
      const matchesType = type === 'semua' || statusCells.some(Boolean);
      const matchesSearch = !query || row.textContent.toLocaleLowerCase('id').includes(query);
      row.hidden = !(matchesStatus && matchesType && matchesSearch);
    });
  };
  if (archiveSemester && archiveClass && archiveCourse) {
    populateArchiveSelect(archiveSemester, archiveRows, 'semester', (row) => row.dataset.semesterLabel, 'Pilih semester');
    archiveSemester.addEventListener('change', () => {
      populateArchiveSelect(archiveClass, archiveSemester.value ? archiveRowsFor(archiveSemester.value, '') : [], 'classId', (row) => row.dataset.className, 'Pilih kelas');
      populateArchiveSelect(archiveCourse, [], 'courseId', (row) => row.dataset.courseName, 'Pilih mata kuliah');
    });
    archiveClass.addEventListener('change', () => {
      populateArchiveSelect(archiveCourse, archiveRowsFor(archiveSemester.value, archiveClass.value), 'courseId', (row) => row.dataset.courseName, 'Pilih mata kuliah');
    });
    document.querySelector('[data-open-modal="uploadModal"]')?.addEventListener('click', () => {
      archiveSemester.value = '';
      populateArchiveSelect(archiveClass, [], 'classId', (row) => row.dataset.className, 'Pilih kelas');
      populateArchiveSelect(archiveCourse, [], 'courseId', (row) => row.dataset.courseName, 'Pilih mata kuliah');
      if (archiveType) archiveType.value = '';
      const fileInput = document.getElementById('archiveUploadFile');
      if (fileInput) fileInput.value = '';
      const fileLabel = document.querySelector('#uploadModal .file-name');
      if (fileLabel) fileLabel.textContent = '';
    });
  }
  [archiveSearch, archiveStatusFilter, archiveTypeFilter].forEach((control) => {
    control?.addEventListener(control === archiveSearch ? 'input' : 'change', refreshArchiveFilters);
  });
  const archiveFileKey = (doc) => doc === 'dhk' ? 'fileDhk' : 'fileDhun';
  const formatArchiveUpdateDate = () => new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric'
  }).format(new Date());
  const archiveStatus = (row, doc, status) => {
    const cell = row?.querySelector(`[data-archive-status="${doc}"]`);
    if (cell) cell.innerHTML = `<span class="status ${status === 'uploaded' ? 'verified' : 'pending'}">${status === 'uploaded' ? 'Sudah unggah' : 'Menunggu'}</span>`;
    if (row) {
      const statusCells = [...row.querySelectorAll('[data-archive-status]')];
      row.dataset.filterValue = statusCells.some((statusCell) => statusCell.textContent.toLocaleLowerCase('id').includes('sudah unggah')) ? 'Sudah unggah' : 'Menunggu';
      const updatedCell = row.querySelector('[data-archive-updated]');
      if (updatedCell) updatedCell.textContent = formatArchiveUpdateDate();
      refreshArchiveFilters();
    }
  };
  const showArchiveFilePreview = (file) => {
    const modal = document.getElementById('archivePreviewModal');
    if (!modal) return;
    const frame = modal.querySelector('#archivePreviewFrame');
    const image = modal.querySelector('#archivePreviewImage');
    const placeholder = modal.querySelector('#archivePreviewPlaceholder');
    const name = modal.querySelector('#archivePreviewName');
    const title = modal.querySelector('#archivePreviewTitle');
    if (activeArchivePreviewUrl) URL.revokeObjectURL(activeArchivePreviewUrl);
    activeArchivePreviewUrl = file ? URL.createObjectURL(file) : '';
    if (name) name.textContent = file?.name || document.querySelector('#editArchiveFileName')?.textContent || 'Scan berkas arsip';
    if (title) title.textContent = `Pratinjau ${activeArchiveDoc.toUpperCase()} · ${activeArchiveRow?.querySelector('[data-archive-class-name]')?.textContent || 'Arsip kelas'}`;
    if (frame) { frame.hidden = !file || !/\.pdf$/i.test(file.name); frame.src = frame.hidden ? 'about:blank' : activeArchivePreviewUrl; }
    if (image) { image.hidden = !file || !/\.(jpe?g|png)$/i.test(file.name); image.src = image.hidden ? '' : activeArchivePreviewUrl; }
    if (placeholder) placeholder.hidden = !!file;
    openModal(modal, document.querySelector('[data-preview-archive]'));
  };
  document.addEventListener('click', (event) => {
    const editBtn = event.target.closest('[data-edit-archive]');
    if (!editBtn) return;
    activeArchiveRow = editBtn.closest('tr');
    activeArchiveDoc = editBtn.dataset.editArchive || 'dhk';
    const modal = document.getElementById('editArchiveModal');
    if (!modal) return;
    const className = activeArchiveRow.querySelector('[data-archive-class-name]')?.textContent || 'Kelas';
    const docLabel = activeArchiveDoc.toUpperCase();
    const title = modal.querySelector('#editArchiveTitle');
    if (title) title.textContent = `Edit Arsip ${docLabel} — ${className}`;
    activeArchiveFile = null;
    const fileInput = modal.querySelector('#archiveReuploadFile');
    if (fileInput) fileInput.value = '';
    const saveButton = modal.querySelector('#btnSaveArchive');
    if (saveButton) saveButton.disabled = true;
    const filename = modal.querySelector('#editArchiveFileName');
    const storedFilename = activeArchiveRow.dataset[archiveFileKey(activeArchiveDoc)] || `Belum ada berkas ${docLabel}`;
    if (filename) filename.textContent = storedFilename;
    const storedFileHeading = modal.querySelector('#archiveStoredFileName');
    if (storedFileHeading) storedFileHeading.textContent = storedFilename;
    const statusBadge = modal.querySelector('.card-head .status');
    const statusText = activeArchiveRow.querySelector(`[data-archive-status="${activeArchiveDoc}"]`)?.textContent.trim() || 'Menunggu';
    if (statusBadge) {
      statusBadge.textContent = statusText;
      statusBadge.className = `status ${statusText === 'Sudah unggah' ? 'verified' : 'pending'}`;
    }
    openModal(modal, editBtn);
  });

  const reuploadInput = document.getElementById('archiveReuploadFile');
  reuploadInput?.addEventListener('change', () => {
    activeArchiveFile = reuploadInput.files?.[0] || null;
    const label = document.getElementById('editArchiveFileName');
    if (activeArchiveFile && label) label.textContent = `${activeArchiveFile.name} · ${(activeArchiveFile.size / 1024 / 1024).toFixed(2)} MB`;
    const saveButton = document.getElementById('btnSaveArchive');
    if (saveButton) saveButton.disabled = !activeArchiveFile;
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-preview-archive]')) {
      showArchiveFilePreview(activeArchiveFile);
      return;
    }
    const uploadButton = event.target.closest('[data-upload-archive-submit]');
    if (uploadButton) {
      const classSelect = document.getElementById('archiveClass');
      const semesterSelect = document.getElementById('archiveSemester');
      const courseSelect = document.getElementById('archiveCourse');
      const docSelect = document.getElementById('archiveType');
      const fileInput = document.getElementById('archiveUploadFile');
      const file = fileInput?.files?.[0];
      if (!semesterSelect?.value || !classSelect?.value || !courseSelect?.value || !docSelect?.value || !file) {
        notify('Pilih semester, kelas, mata kuliah, jenis arsip, dan berkas sebelum menyimpan.');
        return;
      }
      const row = archiveRows.find((item) => item.dataset.semester === semesterSelect.value && item.dataset.classId === classSelect.value && item.dataset.courseId === courseSelect.value);
      if (!row) { notify('Data kelas dan mata kuliah tidak ditemukan untuk semester tersebut.'); return; }
      archiveStatus(row, docSelect.value, 'uploaded');
      row.dataset[archiveFileKey(docSelect.value)] = file.name;
      const uploadedDoc = docSelect.value.toUpperCase();
      closeModal(document.getElementById('uploadModal'));
      fileInput.value = '';
      semesterSelect.value = '';
      classSelect.value = '';
      courseSelect.value = '';
      docSelect.value = '';
      const fileLabel = document.querySelector('#uploadModal .file-name');
      if (fileLabel) fileLabel.textContent = '';
      notify(`${uploadedDoc} berhasil diunggah. Status menjadi Sudah unggah.`);
      return;
    }
  });

  const btnDeleteArchive = document.getElementById('btnDeleteArchive');
  if (btnDeleteArchive) {
    btnDeleteArchive.addEventListener('click', () => {
      const label = `${activeArchiveDoc.toUpperCase()} · ${activeArchiveRow?.querySelector('[data-archive-class-name]')?.textContent || 'kelas terpilih'}`;
      showActionDialog({title:'Hapus dokumen arsip?', message:`Berkas ${label} akan dihapus dan statusnya kembali menjadi Menunggu.`, confirmLabel:'Hapus dokumen', tone:'danger', onConfirm:() => {
        archiveStatus(activeArchiveRow, activeArchiveDoc, 'pending');
        if (activeArchiveRow) delete activeArchiveRow.dataset[archiveFileKey(activeArchiveDoc)];
        closeModal(document.getElementById('editArchiveModal'));
        notify('Dokumen arsip dihapus. Status berubah menjadi Menunggu.');
      }});
    });
  }

  const btnSaveArchive = document.getElementById('btnSaveArchive');
  if (btnSaveArchive) {
    btnSaveArchive.addEventListener('click', () => {
      if (!activeArchiveFile) { notify('Pilih berkas pengganti terlebih dahulu.'); return; }
      archiveStatus(activeArchiveRow, activeArchiveDoc, 'uploaded');
      if (activeArchiveRow) activeArchiveRow.dataset[archiveFileKey(activeArchiveDoc)] = activeArchiveFile.name;
      closeModal(document.getElementById('editArchiveModal'));
      notify('Dokumen arsip berhasil diunggah ulang. Status tetap Sudah unggah.');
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
      row.hidden = !(matchProdi && matchAngkatan) || row.dataset.searchHidden === 'true';
    });
  };
  const refreshStudentChoices = () => {
    const existing = new Set([...document.querySelectorAll('#rows tr td:first-child')].map((cell) => cell.textContent.trim()));
    document.querySelectorAll('#studentModal tbody tr').forEach((row) => {
      const checkbox = row.querySelector('input[type="checkbox"]');
      const duplicate = existing.has(row.cells[1]?.textContent.trim());
      if (checkbox) { checkbox.disabled = duplicate; checkbox.checked = false; }
      row.classList.toggle('muted-row', duplicate);
    });
  };
  filterMhsProdi?.addEventListener('change', filterMhsModal);
  filterMhsAngkatan?.addEventListener('change', filterMhsModal);
  document.querySelector('[data-student-modal-search]')?.addEventListener('input', (event) => {
    const query = event.target.value.trim().toLocaleLowerCase('id');
    document.querySelectorAll('#studentModal tbody tr').forEach((row) => row.dataset.searchHidden = String(!row.textContent.toLocaleLowerCase('id').includes(query)));
    filterMhsModal();
  });
  document.querySelector('[data-open-modal="studentModal"]')?.addEventListener('click', refreshStudentChoices);
  document.querySelector('[data-open-modal="studentModal"]')?.addEventListener('click', () => {
    const search = document.querySelector('[data-student-modal-search]');
    if (search) search.value = '';
    if (filterMhsProdi) filterMhsProdi.value = 'semua';
    if (filterMhsAngkatan) filterMhsAngkatan.value = 'semua';
    document.querySelectorAll('#studentModal tbody tr').forEach((row) => row.dataset.searchHidden = 'false');
    filterMhsModal();
  });
  document.querySelector('[data-add-students]')?.addEventListener('click', () => {
    const selectedRows = [...document.querySelectorAll('#studentModal tbody tr')].filter((row) => row.querySelector('input[type="checkbox"]:checked'));
    if (!selectedRows.length) { notify('Pilih satu atau beberapa mahasiswa terlebih dahulu.'); return; }
    const target = document.querySelector('#rows');
    const existing = new Set([...document.querySelectorAll('#rows tr td:first-child')].map((cell) => cell.textContent.trim()));
    let added = 0;
    selectedRows.forEach((source) => {
      const nim = source.cells[1]?.textContent.trim();
      if (!nim || existing.has(nim)) return;
      const row = document.createElement('tr');
      row.innerHTML = `<td>${esc(nim)}</td><td>${esc(source.cells[2]?.textContent.trim())}</td><td>${esc(source.cells[3]?.textContent.trim())}</td><td>${esc(source.cells[4]?.textContent.trim())}</td><td><span class="status aktif">Aktif</span></td><td><button type="button" class="btn btn-sm btn-danger" data-delete-row>Hapus dari kelas</button></td>`;
      target?.append(row);
      existing.add(nim);
      added += 1;
    });
    updateParticipantCount();
    refreshStudentChoices();
    closeModal(document.getElementById('studentModal'));
    notify(`${added} mahasiswa ditambahkan ke kelas.`);
  });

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
    Array.from(selectDosenPengampu.options).forEach((option) => { option.selected = false; });
  });
  document.querySelector('[data-open-modal="pengampuModal"]')?.addEventListener('click', () => {
    if (selectDosenPengampu) Array.from(selectDosenPengampu.options).forEach((option) => { option.selected = false; });
    if (filterDeptSelect) filterDeptSelect.value = 'semua';
    if (selectDosenPengampu) Array.from(selectDosenPengampu.options).forEach((option) => { option.hidden = false; });
  });

  // Tambah Dosen Pengampu ke daftar
  const btnAddPengampu = document.getElementById('btnAddPengampuSubmit');
  btnAddPengampu?.addEventListener('click', () => {
    const selectedOptions = [...(selectDosenPengampu?.selectedOptions || [])].filter((option) => option.value && !option.hidden);
    if (!selectDosenPengampu || !selectedOptions.length) {
      notify('Pilih dosen pengampu terlebih dahulu.');
      return;
    }
    const list = document.getElementById('pengampuList');
    let added = 0;
    selectedOptions.forEach((option) => {
      const nip = option.value;
      if (list && [...list.querySelectorAll('.legend-row')].some((item) => item.textContent.includes(nip))) return;
      const item = document.createElement('div');
      item.className = 'legend-row';
      item.style.alignItems = 'center';
      item.innerHTML = `<span><b>${esc(option.textContent)}</b><br><small class="secondary-text">NIP: ${esc(nip)}</small></span><button type="button" class="btn btn-sm btn-danger" data-remove-pengampu>Hapus</button>`;
      list?.appendChild(item);
      added += 1;
    });
    const count = document.querySelector('[data-pengampu-count]');
    if (count) count.textContent = `${list?.querySelectorAll('.legend-row').length || 0} dosen`;
    closeModal(document.getElementById('pengampuModal'));
    notify(added ? `${added} dosen pengampu berhasil ditambahkan.` : 'Dosen yang dipilih sudah tercatat pada kelas.');
  });

  // Hapus Dosen Pengampu dari daftar
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove-pengampu]');
    if (!btn) return;
    btn.closest('.legend-row')?.remove();
    const count = document.querySelector('[data-pengampu-count]');
    if (count) count.textContent = `${document.querySelectorAll('#pengampuList .legend-row').length} dosen`;
    notify('Dosen pengampu berhasil dihapus dari kelas.');
  });

  document.querySelectorAll('[data-import-submit]').forEach((button) => button.addEventListener('click', () => {
    const result = document.querySelector('#result');
    const file = document.querySelector('input[data-upload="import"]')?.files?.[0];
    if (!file || !result || result.hidden) { notify('Unggah berkas yang valid untuk melihat hasil impor.'); return; }
    const summary = result.querySelector('.status')?.textContent.trim() || 'Hasil validasi tersedia';
    const details = result.querySelector('table')?.cloneNode(true);
    if (details) details.classList.add('data-table');
    showActionDialog({title:'Ringkasan hasil impor', message:`${summary}. Baris valid disimpan; baris gagal atau duplikat dicantumkan pada laporan.`, content:details, tone:'info'});
  }));

  document.querySelectorAll('[data-confirm-save-scores]').forEach((button) => button.addEventListener('click', () => {
    showActionDialog({title:'Konfirmasi penyimpanan nilai', message:'Perubahan pada baris bertanda Belum disimpan akan disimpan sesuai metode input masing-masing. Nilai angka menghasilkan konversi huruf; nilai huruf tidak menghasilkan nilai angka.', confirmLabel:'Konfirmasi & simpan', tone:'info', onConfirm:() => {
      const rowsToSave = scoreRows.filter((row) => row.dataset.scoreDirty === 'true' || row.querySelector('.status.pending'));
      if (!rowsToSave.length) { notify('Tidak ada perubahan nilai untuk disimpan.'); return; }
      const invalidRow = rowsToSave.find((row) => {
        if (row.dataset.scoreEntryMode === 'huruf') return !['A', 'B+', 'B', 'C+', 'C', 'D', 'E'].includes(row.querySelector('[data-score-letter-input]')?.value || '');
        const input = row.querySelector('[data-score-number-input]');
        return !gradeLetter(input?.value) || !input?.checkValidity();
      });
      if (invalidRow) {
        const mode = invalidRow.dataset.scoreEntryMode || 'angka';
        if (scoreModeSelect && scoreModeSelect.value !== mode) { scoreModeSelect.value = mode; scoreModeSelect.dispatchEvent(new Event('change')); }
        const input = activeScoreInput(invalidRow);
        input?.reportValidity();
        notify(mode === 'huruf' ? 'Pilih nilai huruf A, B+, B, C+, C, D, atau E.' : 'Masukkan nilai angka antara 0 dan 100.');
        return;
      }
      rowsToSave.forEach((row) => {
        row.dataset.scoreDirty = 'false';
        const status = row.querySelector('.status');
        if (status) { status.className = 'status aktif'; status.textContent = 'Tersimpan'; }
      });
      notify('Nilai tersimpan untuk mahasiswa yang sesuai.');
    }});
  }));

  // Keep the selected exam type reflected in the DHUN document preview.
  const dhunExamType = document.querySelector('#examType');
  const updateDhunExamPreview = () => {
    const label = dhunExamType?.selectedOptions[0]?.textContent || '';
    document.querySelectorAll('[data-dhun-exam-type]').forEach((node) => { node.textContent = label; });
  };
  dhunExamType?.addEventListener('change', updateDhunExamPreview);
  updateDhunExamPreview();
  const validateScoreExport = () => {
    const matchingRows = scoreRows.filter((row) => !row.hidden);
    if (!matchingRows.length) { notify('Belum ada mahasiswa pada kelas ini.'); return false; }
    const invalidRow = matchingRows.filter((row) => row.dataset.scoreDirty === 'true').find((row) => row.dataset.scoreEntryMode === 'huruf' ? !['A', 'B+', 'B', 'C+', 'C', 'D', 'E'].includes(row.querySelector('[data-score-letter-input]')?.value || '') : (() => { const input = row.querySelector('[data-score-number-input]'); return !gradeLetter(input?.value) || !input?.checkValidity(); })());
    if (invalidRow) { notify('Perbaiki nilai yang belum valid sebelum mencetak atau mengunduh.'); return false; }
    if (matchingRows.some((row) => row.querySelector('.status.pending'))) { notify('Simpan nilai terlebih dahulu agar formulir memuat data terbaru.'); return false; }
    return true;
  };
  document.querySelectorAll('[data-print-score-form]').forEach((button) => button.addEventListener('click', () => {
    if (validateScoreExport()) window.print();
  }));

  document.querySelectorAll('[data-print-document]').forEach((button) => button.addEventListener('click', () => window.print()));

  // Export Format Switcher (PDF / Excel)
  document.querySelectorAll('[data-export-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.hasAttribute('data-score-export-btn') && !validateScoreExport()) return;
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
    if (link && !link.hasAttribute('data-confirm-message')) sessionStorage.setItem('next:logged-out', 'yes');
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
  }));
  document.querySelectorAll('[data-tab-link]').forEach((button) => button.addEventListener('click', () => { document.querySelectorAll('[data-tab-link]').forEach((tab) => tab.classList.remove('active')); button.classList.add('active'); const target = document.querySelector(button.dataset.tabLink); if (target) target.scrollIntoView({behavior:'smooth',block:'nearest'}); }));
})();
