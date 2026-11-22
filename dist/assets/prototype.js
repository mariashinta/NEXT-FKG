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
  // Satu katalog dipakai oleh pemilih kelas, rincian kelas, dan arsip.
  const defaultClassId = 's2-ikg-2026';
  const activeSemester = 'Ganjil 2026/2027';
  const seedClasses = {
    's2-ikg-2026': {id:'s2-ikg-2026', semester:'ganjil-2026', semesterLabel:activeSemester, className:'S2 - IKG - 2026', courseId:'metodologi-penelitian', courseName:'Metodologi Penelitian', courseCode:'IKG601', program:'S2 Ilmu Kedokteran Gigi', participants:24, capacity:30, pjmk:'drg. R. Aditya, Sp.KG'},
    'ppdgs-kg-2026': {id:'ppdgs-kg-2026', semester:'ganjil-2026', semesterLabel:activeSemester, className:'PPDGS - KG - 2026', courseId:'konservasi-gigi-lanjut', courseName:'Konservasi Gigi Lanjut', courseCode:'KGS704', program:'PPDGS Konservasi', participants:16, capacity:18, pjmk:'drg. Maya Putri, Sp.KG'},
    's3-dikg-2025': {id:'s3-dikg-2025', semester:'ganjil-2025', semesterLabel:'Ganjil 2025/2026', className:'S3 - DIKG - 2025', courseId:'filsafat-ilmu', courseName:'Filsafat Ilmu', courseCode:'—', program:'Doktor Ilmu Kedokteran Gigi', programFormValue:'S3 Ilmu Kedokteran Gigi', participants:0, capacity:12},
    's2-mikg-2026': {id:'s2-mikg-2026', semester:'genap-2025', semesterLabel:'Genap 2025/2026', className:'S2 - MIKG - 2026', courseId:'biostatistika-terapan', courseName:'Biostatistika Terapan', courseCode:'IKG602', program:'S2 Ilmu Kedokteran Gigi', participants:20, capacity:20, pjmk:'drg. Nabila H.'}
  };
  const classStorageKey = 'next:classes';
  const readSavedClasses = () => {
    try { return JSON.parse(localStorage.getItem(classStorageKey) || '{}') || {}; }
    catch (_) { return {}; }
  };
  const classes = {...seedClasses, ...readSavedClasses()};
  const saveClass = (record) => {
    try {
      localStorage.setItem(classStorageKey, JSON.stringify({...readSavedClasses(), [record.id]:record}));
    } catch (_) {
      notify('Kelas gagal disimpan di browser.');
      return false;
    }
    classes[record.id] = record;
    return true;
  };
  const classUrl = (page, classId) => page + '?' + new URLSearchParams({classId});
  const classYear = (record) => record.className.split(' - ').at(-1);
  const detailTabs = document.querySelector('.class-detail-tabs');
  const requestedClassId = new URLSearchParams(location.search).get('classId');
  const currentClassId = requestedClassId || defaultClassId;
  let currentClass = detailTabs && Object.hasOwn(classes, currentClassId) ? classes[currentClassId] : null;
  if (detailTabs && !currentClass) {
    location.replace('kelas.html');
    return;
  }

  const setClassText = (selector, value) => document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
  const renderClassContext = () => {
    if (!currentClass) return;
    const {className, courseName, courseCode, program, semesterLabel, participants, capacity, pjmk} = currentClass;
    setClassText('[data-class-name], [data-dhk-preview-class], [data-dhun-preview-class]', className);
    setClassText('[data-class-course-name], [data-dhk-preview-course], [data-dhun-preview-course]', courseName);
    setClassText('[data-class-course-code]', courseCode);
    setClassText('[data-class-program]', program);
    setClassText('[data-class-semester], [data-dhk-preview-semester], [data-dhun-preview-semester]', semesterLabel);
    setClassText('.class-monogram', className.split(' - ')[0]);
    const semesterStatus = document.querySelector('.class-hero .status');
    if (semesterStatus) {
      const active = semesterLabel === activeSemester;
      semesterStatus.className = active ? 'status aktif' : 'status info';
      semesterStatus.textContent = active ? 'Aktif' : 'Semester lalu';
    }
    setClassText('[data-class-year]', 'Angkatan ' + classYear(currentClass));
    setClassText('#classDetailIntro', className + ' · ' + semesterLabel);
    setClassText('[data-class-archive-upload-context]', [className, courseName, semesterLabel].join(' · '));
    setClassText('[data-class-pjmk]', pjmk || 'Belum ditetapkan');
    setClassText('[data-class-participants]', participants + ' dari ' + capacity + ' mahasiswa');
    const scoreContext = document.querySelector('[data-score-context]');
    if (scoreContext) Object.assign(scoreContext.dataset, {class:className, semester:semesterLabel, course:courseName, rosterCount:participants});
  };
  if (currentClass) {
    document.querySelectorAll('.class-detail-tabs a, [data-class-tab-link]').forEach((link) => {
      link.href = classUrl(link.getAttribute('href'), currentClassId);
    });
    if (currentClassId !== defaultClassId) {
      document.querySelectorAll('[data-sample-class], [data-score-row]').forEach((node) => node.remove());
      document.querySelectorAll('[data-empty-class]').forEach((node) => { node.hidden = false; });
      setClassText('[data-sample-lecturers]', 'Belum ditetapkan');
      const roster = document.querySelector('#rows[data-initial-rows]');
      const participantCount = document.querySelector('[data-participant-count]');
      if (roster && participantCount) {
        roster.dataset.initialRows = '0';
        participantCount.dataset.initialCount = String(currentClass.participants);
        participantCount.dataset.capacity = String(currentClass.capacity);
        updateParticipantCount();
      }
      const pjmkSelect = document.getElementById('selectDosenPjmk');
      if (pjmkSelect) {
        pjmkSelect.add(new Option(currentClass.pjmk || 'Pilih dosen PJMK', ''), 0);
        pjmkSelect.value = '';
        setClassText('[data-pjmk-count]', currentClass.pjmk ? '1 dari 1' : '0 dari 1');
        setClassText('[data-pengampu-count]', '0 dosen');
      }
    }
    renderClassContext();
  }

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
    setClassText('[data-participant-total]', total + ' mahasiswa');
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
  const openModal = (modal, trigger = document.activeElement, initialFocus = null) => {
    if (!modal) return;
    lastModalTrigger = trigger;
    modal.setAttribute('aria-hidden', 'false');
    modal.querySelector('.modal')?.setAttribute('aria-hidden', 'false');
    modal.classList.add('open');
    requestAnimationFrame(() => (initialFocus || modal.querySelector('input:not([type="hidden"]),select,textarea,button:not([disabled]),a[href]'))?.focus());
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

  const matchesClassQuery = (record, query) => {
    const text = [record.className, record.courseName, record.courseCode, record.program, record.pjmk, 'angkatan'].join(' ').toLocaleLowerCase('id');
    return query.trim().toLocaleLowerCase('id').split(/\s+/).every((word) => text.includes(word));
  };
  const setFilterOptions = (select, label, values) => {
    select.replaceChildren(new Option(label, ''), ...[...new Set(values)].map((value) => new Option(value, value)));
  };
  const matchesClass = (record, semester, program, query) => (
    (!semester || record.semesterLabel === semester) &&
    (!program || record.program === program) &&
    matchesClassQuery(record, query)
  );

  const shortcutForm = document.querySelector('[data-class-shortcut-form]');
  if (shortcutForm) {
    const modal = shortcutForm.closest('.modal-backdrop');
    const {semester, program, course} = shortcutForm.elements;
    const classInput = document.getElementById('shortcutClass');
    const options = document.getElementById('shortcutClassOptions');
    const submit = shortcutForm.querySelector('[type="submit"]');
    const result = document.getElementById('shortcutResult');
    const records = Object.values(classes);
    let destination = '';
    let selectedClass = null;
    let activeIndex = -1;
    let matches = [];
    setFilterOptions(semester, 'Semua semester', [activeSemester, ...records.map((record) => record.semesterLabel)]);
    semester.value = activeSemester;
    const classFilters = [
      {control:program, label:'Semua program studi', value:(record) => record.program},
      {control:course, label:'Semua mata kuliah', value:(record) => record.courseCode && record.courseCode !== '—' ? `${record.courseName} · ${record.courseCode}` : record.courseName}
    ];
    const filterClasses = () => {
      let available = records.filter((record) => !semester.value || record.semesterLabel === semester.value);
      for (const {control, label, value} of classFilters) {
        const selected = control.value;
        const choices = available.map(value).sort((a, b) => a.localeCompare(b, 'id'));
        setFilterOptions(control, label, choices);
        if (choices.includes(selected)) {
          control.value = selected;
          available = available.filter((record) => value(record) === selected);
        }
      }
      return available;
    };
    let availableClasses = filterClasses();
    const closeOptions = () => {
      options.hidden = true;
      classInput.setAttribute('aria-expanded', 'false');
      classInput.removeAttribute('aria-activedescendant');
      result.textContent = '';
    };
    const showMatches = () => {
      const query = selectedClass ? '' : classInput.value;
      matches = availableClasses.filter((record) => matchesClassQuery(record, query));
      activeIndex = -1;
      classInput.removeAttribute('aria-activedescendant');
      options.replaceChildren(...matches.map((record, index) => {
        const option = document.createElement('li');
        option.id = 'shortcutOption-' + index;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(record === selectedClass));
        option.dataset.index = index;
        option.textContent = record.className;
        return option;
      }));
      options.hidden = false;
      classInput.setAttribute('aria-expanded', 'true');
      result.textContent = matches.length ? matches.length + ' kelas ditemukan.' : 'Tidak ada kelas yang cocok. Ubah filter atau kata kunci.';
    };
    const selectClass = (index) => {
      selectedClass = matches[index];
      classInput.value = selectedClass.className;
      submit.disabled = false;
      closeOptions();
    };
    document.querySelectorAll('[data-class-shortcut]').forEach((button) => button.addEventListener('click', () => {
      destination = button.dataset.classShortcut;
      document.getElementById('classShortcutTitle').textContent = button.textContent.trim();
      openModal(modal, button, classInput);
      showMatches();
    }));
    [semester, program, course].forEach((control) => control.addEventListener('change', () => {
      availableClasses = filterClasses();
      if (selectedClass && !availableClasses.includes(selectedClass)) {
        selectedClass = null;
        classInput.value = '';
        submit.disabled = true;
      }
      if (!options.hidden) showMatches();
    }));
    classInput.addEventListener('focus', () => {
      if (options.hidden) showMatches();
      if (selectedClass) classInput.select();
    });
    classInput.addEventListener('click', () => {
      if (options.hidden) showMatches();
      if (selectedClass) classInput.select();
    });
    classInput.addEventListener('blur', closeOptions);
    classInput.addEventListener('input', () => {
      selectedClass = null;
      submit.disabled = true;
      showMatches();
    });
    classInput.addEventListener('keydown', (event) => {
      if (event.isComposing) return;
      if (event.key === 'Escape' && !options.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeOptions();
      } else if (event.key === 'Enter' && !options.hidden && activeIndex >= 0) {
        event.preventDefault();
        selectClass(activeIndex);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (options.hidden) showMatches();
        if (!matches.length) return;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        options.children[activeIndex]?.removeAttribute('data-active');
        const nextIndex = activeIndex === -1 && step === -1 ? matches.length - 1 : activeIndex + step;
        activeIndex = Math.max(0, Math.min(matches.length - 1, nextIndex));
        const option = options.children[activeIndex];
        option.setAttribute('data-active', '');
        classInput.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({block:'nearest'});
      }
    });
    options.addEventListener('mousedown', (event) => {
      if (event.target.closest('[role="option"]')) event.preventDefault();
    });
    options.addEventListener('click', (event) => {
      const option = event.target.closest('[role="option"]');
      if (option) selectClass(Number(option.dataset.index));
    });
    shortcutForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (destination && selectedClass) location.href = classUrl(destination, selectedClass.id);
    });
  }

  const classList = document.querySelector('[data-class-list]');
  const renderClassList = () => {
    if (!classList) return;
    const semester = document.getElementById('classListSemester');
    const program = document.getElementById('classListProgram');
    const query = document.getElementById('classListQuery');
    const records = Object.values(classes);
    const selectedSemester = semester.value;
    const selectedProgram = program.value;
    setFilterOptions(semester, 'Semua semester', [activeSemester, ...records.map((record) => record.semesterLabel)]);
    setFilterOptions(program, 'Semua program studi', records.map((record) => record.program));
    semester.value = selectedSemester;
    program.value = selectedProgram;
    const matches = records.filter((record) => matchesClass(record, semester.value, program.value, query.value));
    classList.innerHTML = matches.map((record) => {
      const columns = [record.className, record.courseName, record.program, record.pjmk || 'Belum ditetapkan', record.participants + ' / ' + record.capacity, record.semesterLabel];
      const link = classUrl('kelas-detail.html', record.id);
      return '<tr>' + columns.map((value) => '<td>' + esc(value) + '</td>').join('') +
        '<td><a class="btn btn-sm" href="' + esc(link) + '">Rincian</a></td></tr>';
    }).join('');
    if (!matches.length) classList.innerHTML = '<tr><td colspan="7">Tidak ada kelas yang cocok.</td></tr>';
    setClassText('[data-class-list-count]', matches.length + ' dari ' + records.length + ' kelas');
  };
  if (classList) {
    renderClassList();
    document.getElementById('classListQuery').addEventListener('input', renderClassList);
    ['classListSemester', 'classListProgram'].forEach((id) => document.getElementById(id).addEventListener('change', renderClassList));
  }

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
    const newClass = {
      id: 'kelas-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      className,
      courseId: record.mata_kuliah,
      courseName: courseOption.dataset.course,
      courseCode: courseOption.dataset.code,
      program: record.prodi === 'S3 Ilmu Kedokteran Gigi' ? seedClasses['s3-dikg-2025'].program : record.prodi,
      programFormValue: record.prodi,
      semesterLabel: record.semester,
      participants: 0,
      capacity: 30
    };
    if (!saveClass(newClass)) return;
    const semesterFilter = document.getElementById('classListSemester');
    semesterFilter.add(new Option(newClass.semesterLabel, newClass.semesterLabel));
    semesterFilter.value = newClass.semesterLabel;
    document.getElementById('classListProgram').value = '';
    document.getElementById('classListQuery').value = '';
    renderClassList();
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
    const updatedClass = {
      ...currentClass,
      className,
      courseId: record.course,
      courseName,
      courseCode,
      program: record.prodi === currentClass.programFormValue ? currentClass.program : record.prodi,
      programFormValue: record.prodi,
      semesterLabel: record.semester
    };
    if (!saveClass(updatedClass)) return;
    currentClass = updatedClass;
    renderClassContext();
    setClassInfoDefaults();
    updateScoreExportPreview();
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

  // Arsip Digital: ringkasan global dan riwayat unggahan per kelas.
  const archiveHistoryStorageKey = 'next:archive-history';
  const archiveSeedHistory = [
    {id:'seed-ppdgs-dhk', classId:'ppdgs-kg-2026', type:'dhk', fileName:'scan_dhk_ppdgs_2026.pdf', fileSize:2516582, uploadedAt:'2026-09-24T00:00:00.000Z'},
    {id:'seed-s3-dhk', classId:'s3-dikg-2025', type:'dhk', fileName:'scan_dhk_dikg_2025.pdf', fileSize:2306867, uploadedAt:'2026-09-23T00:00:00.000Z'},
    {id:'seed-s3-dhun', classId:'s3-dikg-2025', type:'dhun', fileName:'scan_dhun_dikg_2025.pdf', fileSize:2726297, uploadedAt:'2026-09-23T00:00:00.000Z'},
    {id:'seed-ikg-dhk-1', classId:'s2-ikg-2026', type:'dhk', fileName:'scan_dhk_ikg_2026_pertemuan_1-8.pdf', fileSize:2202009, uploadedAt:'2026-09-12T00:00:00.000Z'},
    {id:'seed-ikg-dhk-2', classId:'s2-ikg-2026', type:'dhk', fileName:'scan_dhk_ikg_2026.pdf', fileSize:2516582, uploadedAt:'2026-09-22T00:00:00.000Z'},
    {id:'seed-ikg-dhun-1', classId:'s2-ikg-2026', type:'dhun', fileName:'scan_dhun_ikg_2026_uts.pdf', fileSize:2831155, uploadedAt:'2026-09-20T00:00:00.000Z'},
    {id:'seed-ikg-dhun-2', classId:'s2-ikg-2026', type:'dhun', fileName:'scan_dhun_ikg_2026_uas.pdf', fileSize:3145728, uploadedAt:'2026-09-23T00:00:00.000Z'}
  ].map((record) => ({...seedClasses[record.classId], ...record}));
  const archiveFileObjects = new Map();
  let archiveHistory = (() => {
    try {
      const stored = localStorage.getItem(archiveHistoryStorageKey);
      const parsed = stored ? JSON.parse(stored) : null;
      return Array.isArray(parsed) ? parsed : [...archiveSeedHistory];
    } catch (_) { return [...archiveSeedHistory]; }
  })();
  const persistArchiveHistory = () => {
    try { localStorage.setItem(archiveHistoryStorageKey, JSON.stringify(archiveHistory)); } catch (_) {}
  };
  const archiveRows = document.querySelector('[data-archive-rows]');
  const archiveDashboardRows = [...document.querySelectorAll('[data-archive-dashboard-row]')];
  const archiveSemesterFilter = document.querySelector('[data-archive-semester-filter]');
  const archiveProgramFilter = document.querySelector('[data-archive-program-filter]');
  const archiveStatusFilter = document.querySelector('[data-archive-status-filter]');
  const archiveSearch = document.querySelector('[data-archive-search]');
  const classArchiveRows = document.querySelector('[data-class-archive-history]');
  const classArchiveFilter = document.querySelector('[data-class-archive-filter]');
  const classArchiveEmpty = document.querySelector('[data-class-archive-empty]');
  const classArchiveCount = document.querySelector('[data-class-archive-count]');
  let activeArchivePreviewUrl = null;
  const archiveRecordsFor = (classId, type) => archiveHistory.filter((record) =>
    (!classId || record.classId === classId) && (!type || record.type === type));
  const archiveRecordOrder = (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
  const formatArchiveUpdateDate = (date) => date ? new Intl.DateTimeFormat('id-ID', {
    day:'2-digit', month:'short', year:'numeric'
  }).format(new Date(date)) : '—';
  const formatArchiveSize = (bytes) => {
    const size = Number(bytes || 0);
    if (!size) return '—';
    return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;
  };
  const renderArchiveTable = () => {
    if (!archiveRows) return;
    const semester = archiveSemesterFilter.value;
    const program = archiveProgramFilter.value;
    const query = archiveSearch.value;
    const status = archiveStatusFilter.value;
    const archiveStatusBadge = (uploaded) => uploaded
      ? '<span class="status verified">Sudah unggah</span>'
      : '<span class="status pending">Menunggu</span>';
    const matchingClasses = Object.values(classes)
      .filter((record) => matchesClass(record, semester, program, query))
      .map((record) => {
        const history = archiveRecordsFor(record.id).sort(archiveRecordOrder);
        const dhk = history.some((entry) => entry.type === 'dhk');
        const dhun = history.some((entry) => entry.type === 'dhun');
        return {...record, dhk, dhun, uploaded: Number(dhk) + Number(dhun), lastUpload: history[0]?.uploadedAt};
      })
      .filter(({dhk, dhun, uploaded}) => {
        const statusMatches = {
          complete: uploaded === 2,
          incomplete: uploaded < 2,
          uploaded: uploaded > 0,
          'dhk-uploaded': dhk,
          'dhk-pending': !dhk,
          'dhun-uploaded': dhun,
          'dhun-pending': !dhun
        };
        return !status || statusMatches[status];
      });

    archiveRows.innerHTML = matchingClasses.map((record) => `
      <tr>
        <td>${esc(record.semesterLabel)}</td>
        <td><b>${esc(record.className)}</b></td>
        <td>${esc(record.courseName)}</td>
        <td>${esc(record.program)}</td>
        <td>${archiveStatusBadge(record.dhk)}</td>
        <td>${archiveStatusBadge(record.dhun)}</td>
        <td data-csv-value="${record.uploaded * 50}%">${record.uploaded} / 2</td>
        <td>${formatArchiveUpdateDate(record.lastUpload)}</td>
        <td data-csv-skip><a class="btn btn-sm" href="${esc(classUrl('arsip-kelas.html', record.id))}">Lihat riwayat</a></td>
      </tr>`).join('');
    const complete = matchingClasses.filter((record) => record.uploaded === 2).length;
    setClassText('[data-archive-total]', matchingClasses.length);
    setClassText('[data-archive-complete]', complete);
    setClassText('[data-archive-incomplete]', matchingClasses.length - complete);
    document.querySelector('[data-archive-empty]').hidden = matchingClasses.length > 0;
  };
  const renderArchiveSummary = () => {
    renderArchiveTable();
    archiveDashboardRows.forEach((row) => {
      const record = classes[row.dataset.classId];
      row.hidden = record.semesterLabel !== activeSemester;
      row.cells[0].querySelector('b').textContent = record.className;
      row.cells[1].textContent = record.courseName;
      row.cells[2].textContent = record.program;
      const complete = ['dhk', 'dhun'].every((type) => archiveRecordsFor(row.dataset.classId, type).length > 0);
      const badge = row.querySelector('td:last-child .status');
      if (badge) {
        badge.className = `status ${complete ? 'verified' : 'pending'}`;
        badge.textContent = complete ? 'Sudah unggah' : 'Menunggu';
      }
    });
    document.querySelectorAll('[data-class-archive-status]').forEach((badge) => {
      const uploaded = archiveRecordsFor(currentClass.id, badge.dataset.classArchiveStatus).length > 0;
      badge.className = uploaded ? 'status verified' : 'status pending';
      badge.textContent = uploaded ? 'Sudah unggah' : 'Menunggu';
    });
  };
  const createArchiveRecord = (meta, type, file) => {
    const record = {
      ...meta,
      classId:meta.classId || meta.id,
      id:`archive-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      type,
      fileName:file.name,
      fileSize:file.size,
      fileType:file.type || '',
      uploadedAt:new Date().toISOString()
    };
    archiveFileObjects.set(record.id, file);
    return record;
  };
  const saveArchiveRecord = (record) => {
    archiveHistory.push(record);
    persistArchiveHistory();
    renderArchiveSummary();
    renderClassArchiveHistory();
  };
  const renderClassArchiveHistory = () => {
    if (!classArchiveRows) return;
    const typeFilter = classArchiveFilter?.value || 'semua';
    const records = archiveRecordsFor(currentClass.id, typeFilter === 'semua' ? '' : typeFilter).sort(archiveRecordOrder);
    classArchiveRows.replaceChildren();
    records.forEach((record) => {
      const row = document.createElement('tr');
      row.dataset.historyId = record.id;
      row.dataset.className = record.className;
      row.dataset.documentType = record.type;
      row.dataset.fileName = record.fileName;
      row.innerHTML = `<td><span class="chip">${record.type.toUpperCase()}</span></td><td><b>${esc(record.fileName)}</b></td><td>${formatArchiveUpdateDate(record.uploadedAt)}</td><td>${formatArchiveSize(record.fileSize)}</td><td><span class="status verified">Sudah unggah</span></td><td><button class="btn btn-sm" type="button" data-preview-history="${esc(record.id)}">Pratinjau</button> <button class="btn btn-sm btn-danger" type="button" data-delete-history="${esc(record.id)}">Hapus</button></td>`;
      classArchiveRows.append(row);
    });
    if (classArchiveEmpty) classArchiveEmpty.hidden = records.length > 0;
    if (classArchiveCount) classArchiveCount.textContent = `${records.length} dokumen${typeFilter === 'semua' ? '' : ` ${typeFilter.toUpperCase()}`}`;
  };
  const setClassInfoDefaults = () => {
    const form = document.querySelector('[data-class-info-form]');
    if (!form || !currentClass) return;
    const {className, courseId, courseName, courseCode, program, programFormValue, semesterLabel} = currentClass;
    const year = form.elements.namedItem('angkatan');
    year.value = year.defaultValue = classYear(currentClass);
    form.elements.namedItem('namaKelas').value = className;
    const course = form.elements.namedItem('course');
    let courseOption = [...course.options].find((option) => option.value === courseId || option.dataset.course === courseName);
    if (!courseOption) {
      courseOption = new Option(courseName + ' · ' + courseCode, courseId);
      courseOption.dataset.course = courseName;
      courseOption.dataset.code = courseCode;
      course.add(courseOption);
    }
    const semester = form.elements.namedItem('semester');
    if (![...semester.options].some((option) => option.value === semesterLabel)) {
      semester.add(new Option(semesterLabel, semesterLabel));
    }
    [[course, courseOption.value], [semester, semesterLabel], [form.elements.namedItem('prodi'), programFormValue || program]].forEach(([select, value]) => {
      [...select.options].forEach((option) => { option.defaultSelected = option.value === value; });
      select.value = value;
    });
  };
  setClassInfoDefaults();
  classArchiveFilter?.addEventListener('change', renderClassArchiveHistory);
  renderClassArchiveHistory();

  if (archiveRows) {
    const records = Object.values(classes);
    setFilterOptions(archiveSemesterFilter, 'Semua semester', records.map((record) => record.semesterLabel));
    setFilterOptions(archiveProgramFilter, 'Semua program studi', records.map((record) => record.program));
    const requestedSemester = new URLSearchParams(location.search).get('semester');
    if (records.some((record) => record.semesterLabel === requestedSemester)) {
      archiveSemesterFilter.value = requestedSemester;
    }
    archiveSearch.addEventListener('input', renderArchiveTable);
    [archiveSemesterFilter, archiveProgramFilter, archiveStatusFilter].forEach((control) => {
      control.addEventListener('change', renderArchiveTable);
    });
  }
  renderArchiveSummary();

  const showArchiveFilePreview = (file, record = null) => {
    const modal = document.getElementById('archivePreviewModal');
    if (!modal) return;
    const frame = modal.querySelector('#archivePreviewFrame');
    const image = modal.querySelector('#archivePreviewImage');
    const placeholder = modal.querySelector('#archivePreviewPlaceholder');
    const name = modal.querySelector('#archivePreviewName');
    const title = modal.querySelector('#archivePreviewTitle');
    if (activeArchivePreviewUrl) URL.revokeObjectURL(activeArchivePreviewUrl);
    activeArchivePreviewUrl = file ? URL.createObjectURL(file) : '';
    const fileName = file?.name || record?.fileName || 'Scan berkas arsip';
    const documentType = record?.type || 'dhk';
    const className = record?.className || 'Arsip kelas';
    if (name) name.textContent = `${fileName}${record?.uploadedAt ? ` · ${formatArchiveUpdateDate(record.uploadedAt)}` : ''}`;
    if (title) title.textContent = `Pratinjau ${documentType.toUpperCase()} · ${className}`;
    if (frame) { frame.hidden = !file || !/\.pdf$/i.test(file.name); frame.src = frame.hidden ? 'about:blank' : activeArchivePreviewUrl; }
    if (image) { image.hidden = !file || !/\.(jpe?g|png)$/i.test(file.name); image.src = image.hidden ? '' : activeArchivePreviewUrl; }
    if (placeholder) placeholder.hidden = !!file;
    openModal(modal, document.querySelector('[data-preview-history]'));
  };
  document.addEventListener('click', (event) => {
    const previewHistory = event.target.closest('[data-preview-history]');
    if (previewHistory) {
      const record = archiveHistory.find((item) => item.id === previewHistory.dataset.previewHistory);
      if (!record) return;
      showArchiveFilePreview(archiveFileObjects.get(record.id) || null, record);
      return;
    }
    const deleteHistory = event.target.closest('[data-delete-history]');
    if (deleteHistory) {
      const record = archiveHistory.find((item) => item.id === deleteHistory.dataset.deleteHistory);
      if (!record) return;
      showActionDialog({title:'Hapus dokumen dari riwayat?', message:`Berkas ${record.fileName} akan dihapus dari riwayat kelas.`, confirmLabel:'Hapus dokumen', tone:'danger', onConfirm:() => {
        archiveFileObjects.delete(record.id);
        archiveHistory = archiveHistory.filter((item) => item.id !== record.id);
        persistArchiveHistory();
        renderArchiveSummary();
        renderClassArchiveHistory();
        notify('Dokumen dihapus dari riwayat kelas.');
      }});
      return;
    }
    const uploadClassButton = event.target.closest('[data-upload-class-archive]');
    if (uploadClassButton) {
      const typeSelect = document.getElementById('classArchiveType');
      const fileInput = document.getElementById('classArchiveUploadFile');
      const file = fileInput?.files?.[0];
      if (!typeSelect?.value || !file) { notify('Pilih jenis dokumen dan berkas sebelum menyimpan.'); return; }
      saveArchiveRecord(createArchiveRecord(currentClass, typeSelect.value, file));
      const uploadedDoc = typeSelect.value.toUpperCase();
      closeModal(document.getElementById('classArchiveUploadModal'));
      typeSelect.value = '';
      fileInput.value = '';
      const fileLabel = document.querySelector('#classArchiveUploadModal .file-name');
      if (fileLabel) fileLabel.textContent = '';
      notify(`${uploadedDoc} berhasil diunggah sebagai riwayat baru.`);
      return;
    }
  });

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
        link.download = `${docName.replace(/\s+/g, '_')}_${currentClass.semesterLabel.replace(/[\s/]+/g, '_')}.xlsx`;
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
    const content = [...table.rows].map((row) => [...row.cells]
      .filter((cell) => !cell.hasAttribute('data-csv-skip'))
      .map((cell) => `"${(cell.dataset.csvValue ?? cell.textContent.trim()).replaceAll('"', '""')}"`)
      .join(',')).join('\r\n');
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
