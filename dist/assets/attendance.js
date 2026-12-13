(() => {
  const classId = new URLSearchParams(location.search).get('classId') || 's2-ikg-2026';
  const notify = (message) => {
    const toast = document.querySelector('.toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  };

  document.querySelectorAll('[data-score-row] [data-grade-status]').forEach((statusSelect) => {
    const key = `next:grade-status:${classId}:${statusSelect.dataset.gradeStudent}`;
    try {
      const saved = localStorage.getItem(key);
      statusSelect.value = ['belum-input', 'sementara', 'final'].includes(saved) ? saved : 'belum-input';
    } catch {
      statusSelect.value = 'belum-input';
    }
    statusSelect.addEventListener('change', () => {
      try {
        localStorage.setItem(key, statusSelect.value);
        notify(`Status nilai ${statusSelect.selectedOptions[0].textContent} tersimpan.`);
      } catch {
        notify('Status nilai gagal disimpan di browser.');
      }
    });
  });

  const attendance = document.querySelector('[data-attendance]');
  if (!attendance) return;

  const assignmentKey = `next:lecturer-assignments:${classId}`;
  const totalsKey = `next:lecturer-attendance:${classId}`;
  const pjmkSelect = document.querySelector('#selectDosenPjmk');
  const pengampuList = document.querySelector('#pengampuList');
  const rows = attendance.querySelector('[data-attendance-rows]');
  const preview = attendance.querySelector('[data-scan-preview]');
  const previewContent = attendance.querySelector('[data-scan-preview-content]');
  const scanRows = attendance.querySelector('[data-scan-rows]');
  let activePreviewUrl = null;
  let previewOpener = null;
  const openDialog = (dialog, opener) => {
    previewOpener = opener;
    dialog.hidden = false;
    dialog.querySelector('[data-close-scan-preview]').focus();
  };
  const closeDialog = (dialog) => {
    dialog.hidden = true;
    previewOpener?.focus();
    previewOpener = null;
  };
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!preview.hidden) attendance.querySelector('[data-close-scan-preview]').click();
  });

  const readJson = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const savedAssignments = readJson(assignmentKey, null);
  if (savedAssignments) {
    if (savedAssignments.pjmk && [...pjmkSelect.options].some((option) => option.value === savedAssignments.pjmk)) {
      pjmkSelect.value = savedAssignments.pjmk;
    }
    pengampuList.replaceChildren();
    for (const lecturer of savedAssignments.pengampu || []) addPengampu(lecturer);
    document.querySelector('[data-pengampu-count]').textContent = `${pengampuList.children.length} dosen`;
  } else if (classId !== 's2-ikg-2026') {
    pengampuList.replaceChildren();
    document.querySelector('[data-pengampu-count]').textContent = '0 dosen';
  }

  function addPengampu(lecturer) {
    const item = document.createElement('div');
    item.className = 'legend-row';
    item.style.alignItems = 'center';
    item.dataset.lecturerNip = lecturer.nip;
    const identity = document.createElement('span');
    const name = document.createElement('b');
    name.textContent = lecturer.name;
    const detail = document.createElement('small');
    detail.className = 'secondary-text';
    detail.textContent = `NIP ${lecturer.nip}`;
    identity.append(name, document.createElement('br'), detail);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-sm btn-danger';
    remove.dataset.removePengampu = '';
    remove.textContent = 'Hapus';
    item.append(identity, remove);
    pengampuList.append(item);
  }

  const lecturerName = (text) => text.replace(/\s*[—(].*$/, '').trim();
  const lecturers = () => {
    const all = new Map();
    const selected = pjmkSelect.selectedOptions[0];
    if (selected?.value) all.set(selected.value, {nip: selected.value, name: lecturerName(selected.textContent), roles: ['PJMK']});
    for (const item of pengampuList.children) {
      const nip = item.dataset.lecturerNip || item.textContent.match(/NIP:?\s*(\d+)/)?.[1];
      const name = item.querySelector('b')?.textContent.trim();
      if (!nip || !name) continue;
      const existing = all.get(nip);
      if (existing) existing.roles.push('Pengampu');
      else all.set(nip, {nip, name, roles: ['Pengampu']});
    }
    return [...all.values()];
  };

  const renderLecturers = () => {
    const totals = readJson(totalsKey, {});
    const entered = new Map([...rows.querySelectorAll('[data-attendance-nip]')]
      .map((input) => [input.dataset.attendanceNip, input.value]));
    rows.replaceChildren();
    for (const lecturer of lecturers()) {
      const row = document.createElement('tr');
      const name = document.createElement('td');
      name.textContent = lecturer.name;
      const nip = document.createElement('td');
      nip.textContent = lecturer.nip;
      const role = document.createElement('td');
      role.textContent = lecturer.roles.join(', ');
      const total = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'control attendance-number';
      input.min = '0';
      input.step = '1';
      input.value = entered.get(lecturer.nip) ?? totals[lecturer.nip] ?? '';
      input.dataset.attendanceNip = lecturer.nip;
      input.setAttribute('aria-label', `Jumlah hadir ${lecturer.name}`);
      total.append(input);
      row.append(name, nip, role, total);
      rows.append(row);
    }
    attendance.querySelector('[data-attendance-empty]').hidden = rows.children.length > 0;
  };

  const saveAssignments = () => {
    const pengampu = [...pengampuList.children].map((item) => ({
      nip: item.dataset.lecturerNip || item.textContent.match(/NIP:?\s*(\d+)/)?.[1],
      name: item.querySelector('b')?.textContent.trim(),
    })).filter((item) => item.nip && item.name);
    try {
      localStorage.setItem(assignmentKey, JSON.stringify({pjmk: pjmkSelect.value, pengampu}));
    } catch { notify('Penugasan gagal disimpan di browser.'); }
    renderLecturers();
  };
  document.querySelector('[data-save]')?.addEventListener('click', saveAssignments);
  pjmkSelect.addEventListener('change', renderLecturers);
  new MutationObserver(renderLecturers).observe(pengampuList, {childList: true});
  renderLecturers();

  attendance.querySelector('[data-save-attendance]').addEventListener('click', () => {
    const inputs = [...rows.querySelectorAll('[data-attendance-nip]')];
    const invalid = inputs.find((input) => input.value !== '' && (!Number.isSafeInteger(Number(input.value)) || Number(input.value) < 0));
    if (invalid) {
      invalid.setCustomValidity('Masukkan bilangan bulat mulai dari 0.');
      invalid.reportValidity();
      invalid.addEventListener('input', () => invalid.setCustomValidity(''), {once: true});
      return;
    }
    const totals = readJson(totalsKey, {});
    for (const input of inputs) {
      if (input.value === '') delete totals[input.dataset.attendanceNip];
      else totals[input.dataset.attendanceNip] = Number(input.value);
    }
    try { localStorage.setItem(totalsKey, JSON.stringify(totals)); notify('Jumlah hadir tersimpan.'); }
    catch { notify('Jumlah hadir gagal disimpan di browser.'); }
  });

  const openDatabase = () => new Promise((resolve, reject) => {
    const request = indexedDB.open('next-attendance-scans', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('scans', {keyPath: 'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const scanStore = async (mode, action) => {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('scans', mode);
      const request = action(transaction.objectStore('scans'));
      let result;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => { database.close(); resolve(result); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
    });
  };
  const renderScans = async () => {
    try {
      const records = (await scanStore('readonly', (store) => store.getAll()))
        .filter((record) => record.classId === classId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      scanRows.replaceChildren();
      for (const record of records) {
        const row = document.createElement('tr');
        const name = document.createElement('td');
        name.textContent = record.name;
        const date = document.createElement('td');
        date.textContent = new Date(record.createdAt).toLocaleString('id-ID');
        const actions = document.createElement('td');
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'btn btn-sm';
        open.textContent = 'Pratinjau';
        open.addEventListener('click', () => showScan(record, open));
        const print = document.createElement('button');
        print.type = 'button';
        print.className = 'btn btn-sm';
        print.textContent = 'Cetak';
        print.setAttribute('aria-label', `Cetak ${record.name}`);
        print.addEventListener('click', () => printScan(record));
        actions.append(open, print);
        row.append(name, date, actions);
        scanRows.append(row);
      }
      attendance.querySelector('[data-scan-empty]').hidden = records.length > 0;
    } catch { notify('Riwayat scan belum dapat dimuat.'); }
  };
  const showScan = (record, opener) => {
    if (activePreviewUrl) URL.revokeObjectURL(activePreviewUrl);
    activePreviewUrl = URL.createObjectURL(record.file);
    previewContent.replaceChildren();
    const content = document.createElement(record.type === 'application/pdf' ? 'iframe' : 'img');
    content.src = activePreviewUrl;
    content.title = record.name;
    previewContent.append(content);
    attendance.querySelector('[data-scan-preview-name]').textContent = record.name;
    openDialog(preview, opener);
  };
  const printScan = (record) => {
    const url = URL.createObjectURL(record.file);
    const tab = window.open(url, '_blank');
    if (!tab) {
      URL.revokeObjectURL(url);
      notify('Izinkan pop-up untuk mencetak berkas ini.');
      return;
    }
    tab.addEventListener('load', () => {
      try { tab.print(); }
      catch { notify('Gunakan tombol cetak pada penampil berkas.'); }
    }, {once: true});
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  };
  attendance.querySelector('[data-close-scan-preview]').addEventListener('click', () => {
    closeDialog(preview);
    previewContent.replaceChildren();
    if (activePreviewUrl) URL.revokeObjectURL(activePreviewUrl);
    activePreviewUrl = null;
  });
  preview.addEventListener('click', (event) => {
    if (event.target === preview) attendance.querySelector('[data-close-scan-preview]').click();
  });
  attendance.querySelector('[data-scan-form]').addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = attendance.querySelector('[data-scan-file]').files[0];
    if (!file) return;
    const accepted = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!accepted.includes(file.type) || file.size > 5 * 1024 * 1024) {
      notify('Gunakan PDF, JPG, JPEG, atau PNG hingga 5 MB.');
      return;
    }
    const submit = event.target.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await scanStore('readwrite', (store) => store.put({
        id: crypto.randomUUID(), classId, name: file.name, type: file.type,
        createdAt: new Date().toISOString(), file,
      }));
      event.target.reset();
      await renderScans();
      notify('Scan daftar hadir tersimpan.');
    } catch { notify('Scan gagal disimpan di browser.'); }
    finally { submit.disabled = false; }
  });
  renderScans();
})();
