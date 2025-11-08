// /other/js/app.js
(function () {
  // ====== Helpers ======
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function safeJSON(text) {
    try { return JSON.parse(text); } catch { return { ok: false, error: 'NON_JSON', raw: text }; }
  }

  // Derive upload type based on input element identity
  function inferTypeFromInput(input) {
    const id = (input && input.id || '').toLowerCase();
    const name = (input && input.name || '').toLowerCase();
    const ds = (input && input.dataset && input.dataset.type || '').toLowerCase();
    if (ds) return ds; // allow <input data-type="resume">
    if (id.includes('resume') || name.includes('resume')) return 'resume';
    if (id.includes('cover') || id.includes('letter') || name.includes('cover')) return 'coverletter';
    return 'file';
  }

  async function uploadFile(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;

    const type = inferTypeFromInput(inputEl);
    const path = `/upload?type=${encodeURIComponent(type)}`;

    const fd = new FormData();
    fd.append('file', file);

    let res, text;
    try {
      res = await fetch(path, { method: 'POST', body: fd });
      text = await res.text();
    } catch (err) {
      console.error('Upload network error:', err);
      alert('Upload failed: network error');
      return;
    }

    const data = safeJSON(text);
    if (!res.ok || !data.ok) {
      console.error('Upload server error:', { status: res.status, data });
      alert(`Upload failed: ${data.error || res.status}`);
      return;
    }

    document.getElementById('resumeFile')?.addEventListener('change', e => {
    const f = e.target.files[0]; if (f) uploadTo(`${window.location.origin}/upload?type=resume`, f);
    });
    document.getElementById('coverLetterFile')?.addEventListener('change', e => {
    const f = e.target.files[0]; if (f) uploadTo(`${window.location.origin}/upload?type=resume`, f);
    });

    
    // Success UX: show a tiny confirmation next to the button/label
    try {
      const badge = document.createElement('span');
      badge.className = 'upload-badge';
      badge.textContent = 'Uploaded';
      badge.style.marginLeft = '8px';
      badge.style.fontSize = '0.9em';
      badge.style.opacity = '0.9';

      // Try to place near the triggering button/label
      const btn = document.activeElement && (document.activeElement.tagName === 'BUTTON' ? document.activeElement : null);
      if (btn && btn.parentNode) btn.parentNode.insertBefore(badge, btn.nextSibling);
      else if (inputEl && inputEl.closest('.jv-attachment-uploader')) {
        inputEl.closest('.jv-attachment-uploader').appendChild(badge);
      }
      setTimeout(() => badge.remove(), 3000);
    } catch (_) {}
    console.log('Upload OK:', data);
  }

  // Wire a visible button to a hidden file input
  function connectButtonToFileInput(buttonEl, inputEl) {
    if (!buttonEl || !inputEl) return;
    buttonEl.addEventListener('click', (e) => {
      // make sure clicks never submit the form
      e.preventDefault();
      e.stopPropagation();
      inputEl.click();
    });
  }

  // ====== Upload wiring (non-breaking) ======
  function wireUploads() {
    // Support your common IDs
    const resumeInputs = [
      $('#resumeFile'),
      $('#resumeFileInput'),
    ].filter(Boolean);

    const coverInputs = [
      $('#coverLetterFile'),
      $('#coverFile'),
    ].filter(Boolean);

    // Also support any <input type="file"> inside the uploader blocks
    const autoInputs = $all('.jv-attachment-uploader input[type="file"]').filter((el) => !resumeInputs.includes(el) && !coverInputs.includes(el));
    const allInputs = [...new Set([...resumeInputs, ...coverInputs, ...autoInputs])];

    // Buttons by ID
    const btnResume = $('#btnUploadResume');
    const btnCover  = $('#btnUploadCover');

    // Buttons that declare data-upload-target="inputId"
    const btnsByDataAttr = $all('button[data-upload-target]');

    // Connect known ID buttons first
    if (btnResume) {
      // pick best resume input
      const target = resumeInputs[0] || $('#resumeFile') || $('#resumeFileInput');
      connectButtonToFileInput(btnResume, target);
    }
    if (btnCover) {
      const target = coverInputs[0] || $('#coverLetterFile') || $('#coverFile');
      connectButtonToFileInput(btnCover, target);
    }

    // Connect any declarative buttons
    btnsByDataAttr.forEach((btn) => {
      const id = btn.getAttribute('data-upload-target');
      const input = id ? document.getElementById(id) : null;
      connectButtonToFileInput(btn, input);
    });

    // On-change handlers (actual upload)
    allInputs.forEach((input) => {
      // Don’t double-bind
      if (input.__lgBound) return;
      input.__lgBound = true;

      input.addEventListener('change', () => {
        if (input.files && input.files.length) uploadFile(input);
      });
    });
  }

  // ====== Optional AJAX submit (OFF by default; opt-in with data-use-fetch="1") ======
  function collectFormData(form) {
    const out = {};
    const els = $all('input, select, textarea', form);

    els.forEach((el) => {
      if (!el.name && !el.id) return;
      const key = (el.name || el.id).replace(/^input-/, ''); // you had names like input-xyz
      if (el.type === 'checkbox') {
        if (!el.checked) return;
        out[key] = el.value || true;
      } else if (el.type === 'radio') {
        if (el.checked) out[key] = el.value;
      } else {
        out[key] = el.value != null ? String(el.value) : '';
      }
    });

    // Try to normalize common fields (doesn't overwrite if already present)
    function setIfMissing(k, ...candidates) {
      if (out[k]) return;
      for (const c of candidates) {
        if (out[c]) { out[k] = out[c]; break; }
      }
    }
    setIfMissing('firstName', 'firstName', 'First Name', 'first_name');
    setIfMissing('middleInitial', 'middleInitial', 'Middle Initial', 'mi');
    setIfMissing('lastName', 'lastName', 'Last Name', 'last_name');
    setIfMissing('email', 'email', 'Email');
    setIfMissing('phone', 'phone', 'Phone', 'homePhone');
    setIfMissing('address', 'address', 'Address');
    setIfMissing('city', 'city', 'City');
    setIfMissing('state', 'state', 'State');
    setIfMissing('zip', 'zip', 'Zip', 'Zip code');
    setIfMissing('dob', 'dob', 'Date Of Birth', 'Date of Birth');
    setIfMissing('stateIdNumber', 'stateIdNumber', 'State Issued ID #', 'stateId');
    setIfMissing('issuingState', 'issuingState');
    setIfMissing('ssn', 'ssn', 'SSN'); // full 9 if you captured it
    setIfMissing('mothersMaidenName', 'mothersMaidenName', "Mother's Maiden Name");
    setIfMissing('field5', 'field5');

    return out;
  }

  function wireAjaxSubmit() {
    const form = $('#applicationForm');
    // Only enhance if user opted-in
    if (!form || form.getAttribute('data-use-fetch') !== '1') return;

    if (form.__lgSubmitBound) return;
    form.__lgSubmitBound = true;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const payload = collectFormData(form);

      let res, text;
      try {
        await fetch(`${window.location.origin}/intake/record`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        text = await res.text();
      } catch (err) {
        console.error('Submit network error:', err);
        alert('Submission failed: network error');
        return;
      }

      const data = safeJSON(text);
      if (!res.ok || !data.ok) {
        console.error('Submit server error:', { status: res.status, data });
        alert(`Submission failed: ${data.error || res.status}`);
        return;
      }

      // Redirect on success if confirmation page exists
      try {
        window.location.href = '/application-saved.html';
      } catch (_) {
        alert('Application saved.');
      }
    });
  }

  // ====== Init ======
  function init() {
    wireUploads();     // safe, non-breaking
    wireAjaxSubmit();  // only activates if form has data-use-fetch="1"
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
// --- Kill auto-submit fallback in attachment uploaders (non-destructive) ---
(function () {
  // 1) Remove inline onchange="this.form.submit()" on file inputs inside uploader blocks
  document.querySelectorAll('.jv-attachment-uploader input[type="file"][onchange]')
    .forEach((inp) => { try { inp.removeAttribute('onchange'); } catch (_) {} });

  // 2) Intercept submit on any uploader fallback <form action="/upload...">
  document.querySelectorAll('.jv-attachment-uploader form[action*="/upload"]')
    .forEach((form) => {
      if (form.__lgBlockSubmit) return;
      form.__lgBlockSubmit = true;
      form.addEventListener('submit', (e) => {
        // Stop the page navigation; we'll upload via fetch instead
        e.preventDefault();
        e.stopPropagation();
      }, true);
    });

  // 3) Make sure the visible upload buttons never submit the main form
  [['btnUploadResume','resumeFile','resumeFileInput'],
   ['btnUploadCover','coverLetterFile','coverFile']].forEach(([btnId, ...inputIds]) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.type = 'button';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = inputIds.map(id => document.getElementById(id)).find(Boolean)
                 || btn.closest('.jv-attachment-uploader')?.querySelector('input[type="file"]');
      if (target) target.click();
    });
  });

  // 4) Keep the actual sumbit row visible
  const actions = document.querySelector('.submit-actions');
  if (actions) {
    actions.style.display = 'flex';
    actions.style.visibility = 'visible';
    actions.style.opacity = '1';
  }
})();
