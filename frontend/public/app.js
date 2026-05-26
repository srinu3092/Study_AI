// ===== DATA =====
const TOPICS = {
  1:'Python Syntax Basics',2:'Control Flow',3:'Functions Basics',4:'Functions Advanced',
  5:'Modules & Packages',6:'Lists & Tuples',7:'Dictionaries & Sets',8:'Advanced Data Structures',
  9:'Strings & Text Processing',10:'OOP - Classes Basics',11:'OOP - Methods & Inheritance',
  12:'OOP - Special Methods',13:'OOP - Advanced Concepts',14:'File Handling Basics',
  15:'Error Handling',16:'Iterators & Generators',17:'Context Managers',18:'Closures & Decorators',
  19:'Concurrency Basics',20:'Type Hints',21:'Virtual Environments',22:'Unit Testing',
  23:'Logging & Debugging',24:'Regular Expressions',25:'Data Classes',26:'Abstract Classes',
  27:'Design Patterns',28:'Python Packaging',
  29:'JavaScript ES6+',30:'Vanilla JS SPA',31:'Forms & Data Persistence',32:'Advanced SPA & Deployment',
  33:'Django Project Setup',34:'Apps & URL Routing',35:'Function-Based Views',36:'Class-Based Views',
  37:'Django ORM Basics',38:'ORM Relationships',39:'Template Inheritance',40:'Forms Basics',
  41:'User Authentication Setup',42:'Custom User Model',43:'Permissions & Groups',
  44:'Django REST Framework Intro',45:'API Serializers',46:'Authentication in APIs',
  47:'Advanced API Features',48:'Form Validation',49:'Model Validation',50:'File Uploads & Media',
  51:'Testing Basics',52:'Model & View Testing',53:'API Testing',54:'Signals & Middleware',55:'Deployment & Best Practices'
};

const MODULES = {
  python: { label:'Core Python', range:[1,28], tag:'tag-py', emoji:'🐍' },
  web:    { label:'Web Basics',  range:[29,32], tag:'tag-web', emoji:'🌐' },
  django: { label:'Django',      range:[33,55], tag:'tag-dj', emoji:'⚙️' }
};

// ===== STATE =====
let state = {
  user: null,
  done: new Set(),
  selectedDay: new Date().getDay(),
  activeModule: 'all',
  resources: [],
  schedules: [],
  currentPDF: null
};

// ===== API HELPER =====
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token && token !== 'null' && token !== 'undefined') {
    headers['Authorization'] = `Token ${token}`;
  }
  
  const res = await fetch(endpoint, {
    ...options,
    headers
  });
  
  if (res.status === 401) {
    doLogout();
    throw new Error('Unauthorized');
  }
  
  return res;
}

// ===== AUTH =====
function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

function togglePw(id, btn) {
  const inp = document.getElementById(id);
  if (inp.type === 'password') { inp.type = 'text'; btn.querySelector('i').className = 'ti ti-eye-off'; }
  else { inp.type = 'password'; btn.querySelector('i').className = 'ti ti-eye'; }
}

function checkStrength(val) {
  const bars = ['sbar1','sbar2','sbar3','sbar4'];
  const cols = ['#DC2626','#D97706','#16A34A','#16A34A'];
  const lbls = ['Too short','Fair','Good','Strong'];
  let score = 0;
  if (val.length >= 8) score++;
  if (val.length >= 12) score++;
  if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
  if (/[^A-Za-z0-9]/.test(val)) score++;
  bars.forEach((b, i) => {
    document.getElementById(b).style.background = i < score ? cols[Math.min(score-1, 3)] : 'var(--border)';
  });
  document.getElementById('strength-lbl').textContent = score === 0 ? 'Enter password' : lbls[Math.min(score-1, 3)];
}

function showFerr(id, show, msg = '') {
  const el = document.getElementById('ferr-' + id);
  if (!el) return;
  if (msg) el.textContent = msg;
  el.className = 'ferr' + (show ? ' show' : '');
  const inp = document.getElementById(id);
  if (inp) inp.className = (inp.className.replace(' error', '')) + (show ? ' error' : '');
}

async function doSignup() {
  const name  = document.getElementById('su-name').value.trim();
  const email = document.getElementById('su-email').value.trim().toLowerCase();
  const pass  = document.getElementById('su-pass').value;
  const conf  = document.getElementById('su-conf').value;
  let ok = true;
  showFerr('su-name',  !name);            if (!name) ok = false;
  showFerr('su-email', !isValidEmail(email)); if (!isValidEmail(email)) ok = false;
  showFerr('su-pass',  pass.length < 8);  if (pass.length < 8) ok = false;
  showFerr('su-conf',  pass !== conf);    if (pass !== conf) ok = false;
  if (!ok) return;

  try {
    const res = await apiFetch('/api/auth/register/', {
      method: 'POST',
      body: JSON.stringify({ name, email, password: pass })
    });

    if (!res.ok) {
      const errData = await res.json();
      const msg = Object.values(errData).flat().join(' ');
      showToast(msg || 'Signup failed', 'error');
      return;
    }

    const data = await res.json();
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    state.user = data.user;
    document.getElementById('user-display').textContent = data.user.name;
    document.getElementById('user-avatar').textContent  = data.user.name[0].toUpperCase();
    showToast('Account created! Welcome aboard 🎉', 'success');
    setTimeout(() => { showPage('page-dashboard'); initDash(); }, 400);
  } catch (err) {
    console.error(err);
    showToast('Signup failed. Backend connection error.', 'error');
  }
}

async function doLogin() {
  const email = document.getElementById('li-email').value.trim().toLowerCase();
  const pass  = document.getElementById('li-pass').value;
  let ok = true;
  showFerr('li-email', !isValidEmail(email)); if (!isValidEmail(email)) ok = false;
  showFerr('li-pass',  pass.length < 8);      if (pass.length < 8) ok = false;
  if (!ok) return;

  try {
    const res = await apiFetch('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password: pass })
    });

    if (!res.ok) {
      const errData = await res.json();
      showToast(errData.error || 'Login failed', 'error');
      return;
    }

    const data = await res.json();
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    state.user = data.user;
    document.getElementById('user-display').textContent = data.user.name;
    document.getElementById('user-avatar').textContent  = data.user.name[0].toUpperCase();
    showToast('Welcome back!', 'success');
    setTimeout(() => { showPage('page-dashboard'); initDash(); }, 400);
  } catch (err) {
    console.error(err);
    showToast('Login failed. Backend connection error.', 'error');
  }
}

function doLogout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  state.user = null;
  state.done = new Set();
  state.resources = [];
  state.schedules = [];
  showPage('page-login');
  showToast('Signed out.', 'success');
}

// ===== PAGE & TAB NAVIGATION =====
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => { p.style.display = 'none'; p.classList.remove('show'); });
  const pg = document.getElementById(id);
  pg.style.display = 'flex';
  pg.classList.add('show');
}

function setTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.navlink').forEach(n => n.classList.remove('active'));
  document.getElementById(tabId).classList.remove('hidden');
  const titles = { 'tab-schedule':'Schedule', 'tab-resources':'Resources', 'tab-progress':'Progress' };
  const subs   = { 'tab-schedule':'Plan and track your lectures', 'tab-resources':'Add links and files → get AI notes + PDF', 'tab-progress':'Track your completion' };
  document.getElementById('topbar-title').textContent = titles[tabId];
  document.getElementById('topbar-sub').textContent   = subs[tabId];
  const navMap = { 'tab-schedule':'nav-schedule', 'tab-resources':'nav-resources', 'tab-progress':'nav-progress' };
  document.getElementById(navMap[tabId]).classList.add('active');

  if (tabId === 'tab-schedule') {
    renderBoards();
  }
}

// ===== SCHEDULE BOARD SYSTEM =====
function getModuleForLec(n) {
  if (n <= 28) return 'python';
  if (n <= 32) return 'web';
  return 'django';
}

function filterModule(mod) {
  state.activeModule = mod;
  document.querySelectorAll('.mod-pill').forEach(p => p.classList.remove('active'));
  document.getElementById('pill-' + mod).classList.add('active');
  renderBoards();
}

async function scheduleLecture(lecNo, targetSched) {
  try {
    const res = await apiFetch('/api/schedules/', {
      method: 'POST',
      body: JSON.stringify({ lecture_number: lecNo, scheduled_for: targetSched })
    });

    if (res.ok) {
      const data = await res.json();
      const idx = state.schedules.findIndex(s => s.lecture_number === lecNo);
      if (idx !== -1) {
        state.schedules[idx] = data;
      } else {
        state.schedules.push(data);
      }
      showToast(`Lecture ${lecNo} scheduled for ${targetSched.charAt(0).toUpperCase() + targetSched.slice(1)}`, 'success');
      renderBoards();
    }
  } catch (err) {
    console.error(err);
    showToast("Failed to update schedule.", "error");
  }
}

async function scheduleResource(resourceId, targetSched) {
  try {
    const res = await apiFetch(`/api/resources/${resourceId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ scheduled_for: targetSched })
    });

    if (res.ok) {
      const data = await res.json();
      const idx = state.resources.findIndex(r => r.id === resourceId);
      if (idx !== -1) {
        state.resources[idx] = {
          ...data,
          favicon: data.file ? '📄' : getFavicon(data.url)
        };
      }
      showToast(`Resource scheduled for ${targetSched.charAt(0).toUpperCase() + targetSched.slice(1)}`, 'success');
      renderResources();
      renderBoards();
    }
  } catch (err) {
    console.error(err);
    showToast("Failed to schedule resource.", "error");
  }
}

function renderBoards() {
  const listToday = document.getElementById('list-today');
  const listTomorrow = document.getElementById('list-tomorrow');
  const listRemaining = document.getElementById('list-remaining');

  if (!listToday) return;

  listToday.innerHTML = '';
  listTomorrow.innerHTML = '';
  listRemaining.innerHTML = '';

  const schedMap = {};
  state.schedules.forEach(s => {
    schedMap[s.lecture_number] = s.scheduled_for;
  });

  let allowedLectures = [];
  if (state.activeModule === 'all') {
    for (let i = 1; i <= 55; i++) allowedLectures.push(i);
  } else {
    const r = MODULES[state.activeModule].range;
    for (let i = r[0]; i <= r[1]; i++) allowedLectures.push(i);
  }

  const allowedSet = new Set(allowedLectures);
  let countToday = 0;
  let countTomorrow = 0;
  let countRemaining = 0;

  function getLectureCardHTML(n, timeframe) {
    const mod = getModuleForLec(n);
    const done = state.done.has(n);
    
    // Find resources attached to this lecture
    const attached = state.resources.filter(r => r.lec_no === n && r.status === 'done');
    let resourcesHTML = '';
    if (attached.length > 0) {
      resourcesHTML = `<div class="bi-resources">` + attached.map(r => {
        const labelText = r.title || r.label;
        const linkHTML = r.file 
          ? `<a href="${r.file}" class="bi-res-link" target="_blank"><i class="ti ti-file-text"></i> Open File</a>` 
          : `<a href="${r.url}" class="bi-res-link" target="_blank"><i class="ti ti-external-link"></i> Link</a>`;
        
        return `<div class="bi-res-item">
          <span class="bi-res-title" title="${labelText}">${r.favicon} ${labelText}</span>
          <div class="bi-res-actions">
            ${linkHTML}
            <span class="bi-res-link" onclick="viewNotes(${r.id})">Notes</span>
            <span class="bi-res-link" onclick="generatePDF(${r.id})">PDF</span>
          </div>
        </div>`;
      }).join('') + `</div>`;
    }

    let buttonsHTML = '';
    if (timeframe === 'remaining') {
      buttonsHTML = `
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'today')">☀️ Today</button>
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'tomorrow')">🌅 Tomorrow</button>
      `;
    } else if (timeframe === 'today') {
      buttonsHTML = `
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'tomorrow')">🌅 Tomorrow</button>
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'remaining')">📚 Remove</button>
      `;
    } else {
      buttonsHTML = `
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'today')">☀️ Today</button>
        <button class="bi-btn" onclick="scheduleLecture(${n}, 'remaining')">📚 Remove</button>
      `;
    }

    return `<div class="board-item">
      <div class="bi-header">
        <div class="lec-check${done ? ' done' : ''}" onclick="toggleLec(${n})" title="${done ? 'Mark incomplete' : 'Mark complete'}">
          ${done ? '<i class="ti ti-check"></i>' : ''}
        </div>
        <div style="flex:1;">
          <div class="bi-title${done ? ' done' : ''}">Lec ${n}: ${TOPICS[n]}</div>
          <div class="bi-meta">${MODULES[mod].emoji} ${MODULES[mod].label}</div>
        </div>
      </div>
      ${resourcesHTML}
      <div class="bi-controls">
        <span class="lec-tag ${MODULES[mod].tag}">${MODULES[mod].label}</span>
        <div class="bi-buttons">${buttonsHTML}</div>
      </div>
    </div>`;
  }

  // Render Lectures
  for (let n = 1; n <= 55; n++) {
    if (!allowedSet.has(n)) continue;

    const timeframe = schedMap[n] || 'remaining';
    const done = state.done.has(n);

    if (timeframe === 'today') {
      listToday.innerHTML += getLectureCardHTML(n, 'today');
      countToday++;
    } else if (timeframe === 'tomorrow') {
      listTomorrow.innerHTML += getLectureCardHTML(n, 'tomorrow');
      countTomorrow++;
    } else {
      if (!done) {
        listRemaining.innerHTML += getLectureCardHTML(n, 'remaining');
        countRemaining++;
      }
    }
  }

  // Render Standalone Scheduled Resources (files/links not attached to an active board lecture)
  state.resources.forEach(r => {
    if (r.status !== 'done' || !r.scheduled_for || r.scheduled_for === 'remaining') return;

    if (r.lec_no && allowedSet.has(r.lec_no)) {
      const parentTimeframe = schedMap[r.lec_no] || 'remaining';
      if (parentTimeframe !== 'remaining' || state.done.has(r.lec_no)) {
        return; // Already attached to active lecture
      }
    }

    const labelText = r.title || r.label;
    const linkHTML = r.file 
      ? `<a href="${r.file}" class="bi-res-link" target="_blank"><i class="ti ti-file-text"></i> Open File</a>` 
      : `<a href="${r.url}" class="bi-res-link" target="_blank"><i class="ti ti-external-link"></i> Link</a>`;

    const cardHTML = `<div class="board-item" style="border-left: 3px solid var(--brand);">
      <div class="bi-header">
        <span style="font-size: 16px;">${r.favicon}</span>
        <div style="flex:1;">
          <div class="bi-title" style="font-weight: 600;">Resource: ${labelText}</div>
          <div class="bi-meta">Standalone scheduled file/link</div>
        </div>
      </div>
      <div class="bi-resources" style="background: transparent; padding: 0;">
        <div class="bi-res-item">
          <div class="bi-res-actions" style="margin-left: 0;">
            ${linkHTML}
            <span class="bi-res-link" onclick="viewNotes(${r.id})">Notes</span>
            <span class="bi-res-link" onclick="generatePDF(${r.id})">PDF</span>
          </div>
        </div>
      </div>
      <div class="bi-controls">
        <span class="lec-tag tag-web">Resource</span>
        <div class="bi-buttons">
          <button class="bi-btn" onclick="scheduleResource(${r.id}, 'remaining')">📚 Remove Plan</button>
        </div>
      </div>
    </div>`;

    if (r.scheduled_for === 'today') {
      listToday.innerHTML += cardHTML;
      countToday++;
    } else if (r.scheduled_for === 'tomorrow') {
      listTomorrow.innerHTML += cardHTML;
      countTomorrow++;
    }
  });

  // Update Board Badges
  document.getElementById('count-today').textContent = countToday;
  document.getElementById('count-tomorrow').textContent = countTomorrow;
  document.getElementById('count-remaining').textContent = countRemaining;

  // Empty states
  if (countToday === 0) {
    listToday.innerHTML = `<div style="text-align:center;padding:1.5rem;color:var(--text-faint);font-size:12px;border: 1px dashed var(--border);border-radius:var(--radius-sm);">No plan for today.</div>`;
  }
  if (countTomorrow === 0) {
    listTomorrow.innerHTML = `<div style="text-align:center;padding:1.5rem;color:var(--text-faint);font-size:12px;border: 1px dashed var(--border);border-radius:var(--radius-sm);">No plan for tomorrow.</div>`;
  }
  if (countRemaining === 0) {
    listRemaining.innerHTML = `<div style="text-align:center;padding:1.5rem;color:var(--text-faint);font-size:12px;border: 1px dashed var(--border);border-radius:var(--radius-sm);">All lectures completed! 🎉</div>`;
  }
}

async function toggleLec(n) {
  try {
    const res = await apiFetch('/api/lectures/', {
      method: 'POST',
      body: JSON.stringify({ lecture_number: n })
    });

    if (res.ok) {
      const data = await res.json();
      state.done = new Set(data.done);
      if (data.completed) {
        showToast(`Lecture ${n} complete ✓`, 'success');
      } else {
        showToast(`Lecture ${n} marked incomplete`, 'success');
      }
      updateStats();
      renderBoards();
    } else {
      showToast("Failed to update lecture status.", "error");
    }
  } catch (err) {
    console.error(err);
    showToast("Error connecting to server.", "error");
  }
}

function updateStats() {
  const total = state.done.size;
  document.getElementById('st-done').textContent = total;
  document.getElementById('st-pct').textContent  = Math.round(total / 55 * 100) + '%';

  const pyDone  = [...state.done].filter(n => n <= 28).length;
  const webDone = [...state.done].filter(n => n >= 29 && n <= 32).length;
  const djDone  = [...state.done].filter(n => n >= 33).length;

  document.getElementById('prog-py').style.width   = (pyDone / 28 * 100) + '%';
  document.getElementById('prog-web').style.width  = (webDone / 4 * 100) + '%';
  document.getElementById('prog-dj').style.width   = (djDone / 23 * 100) + '%';
  document.getElementById('prog-total').style.width = (total / 55 * 100) + '%';
  document.getElementById('prog-py-txt').textContent  = `${pyDone} / 28`;
  document.getElementById('prog-web-txt').textContent = `${webDone} / 4`;
  document.getElementById('prog-dj-txt').textContent  = `${djDone} / 23`;
  document.getElementById('big-pct').textContent = Math.round(total / 55 * 100) + '%';
}

// ===== RESOURCES & FILE UPLOADS =====
function openAddResource() {
  document.getElementById('modal-title').textContent = 'Add Resource Link';
  document.getElementById('modal-body').innerHTML = `
    <div class="field">
      <label>Resource URL</label>
      <input type="url" id="res-url" placeholder="https://docs.python.org/..." style="margin-bottom:.5rem;">
      <span class="ferr" id="ferr-res-url">Please enter a valid URL.</span>
    </div>
    <div class="field">
      <label>Topic / Label <span style="color:var(--text-faint);font-weight:400;">(optional)</span></label>
      <input type="text" id="res-label" placeholder="e.g. Django ORM Guide">
    </div>
    <div class="field">
      <label>Related lecture <span style="color:var(--text-faint);font-weight:400;">(optional)</span></label>
      <input type="number" id="res-lec" placeholder="e.g. 37" min="1" max="55">
    </div>
    <div style="display:flex;gap:8px;margin-top:.5rem;">
      <button class="btn-primary sm" onclick="analyzeResource()" style="flex:1;">
        <i class="ti ti-brain"></i> Analyze & Save
      </button>
      <button class="btn-outline" onclick="closeModal()" style="flex:1;">Cancel</button>
    </div>
  `;
  openModal();
}

function openAddFile() {
  document.getElementById('modal-title').textContent = 'Upload PDF File';
  document.getElementById('modal-body').innerHTML = `
    <div class="field">
      <label>Choose File (PDF, TXT, images, etc.)</label>
      <input type="file" id="res-file" accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg" style="margin-bottom:.5rem;">
    </div>
    <div class="field">
      <label>Topic / Label <span style="color:var(--text-faint);font-weight:400;">(optional)</span></label>
      <input type="text" id="res-label" placeholder="e.g. Django ORM Guide">
    </div>
    <div class="field">
      <label>Related lecture <span style="color:var(--text-faint);font-weight:400;">(optional)</span></label>
      <input type="number" id="res-lec" placeholder="e.g. 37" min="1" max="55">
    </div>
    <div style="display:flex;gap:8px;margin-top:.5rem;">
      <button class="btn-primary sm" onclick="uploadFile()" style="flex:1;">
        <i class="ti ti-upload"></i> Upload & Save
      </button>
      <button class="btn-outline" onclick="closeModal()" style="flex:1;">Cancel</button>
    </div>
  `;
  openModal();
}

function openAddScheduleModal(timeframe) {
  const title = timeframe === 'today' ? "Schedule for Today" : "Schedule for Tomorrow";
  document.getElementById('modal-title').textContent = title;
  
  document.getElementById('modal-body').innerHTML = `
    <input type="text" id="sched-modal-search" class="sched-modal-search" placeholder="Search syllabus lectures..." oninput="filterSchedLectures(this.value, '${timeframe}')">
    <div id="sched-modal-list" class="sched-modal-list"></div>
  `;
  
  filterSchedLectures('', timeframe);
  openModal();
}

function filterSchedLectures(query, timeframe) {
  const listContainer = document.getElementById('sched-modal-list');
  if (!listContainer) return;
  
  listContainer.innerHTML = '';
  const queryLower = query.toLowerCase().trim();
  
  // Find currently scheduled lectures to exclude them
  const schedMap = {};
  state.schedules.forEach(s => {
    schedMap[s.lecture_number] = s.scheduled_for;
  });
  
  let count = 0;
  for (let n = 1; n <= 55; n++) {
    const isDone = state.done.has(n);
    const scheduledTimeframe = schedMap[n] || 'remaining';
    
    // Only show lectures that are incomplete AND not currently scheduled in Today or Tomorrow
    if (isDone || scheduledTimeframe === 'today' || scheduledTimeframe === 'tomorrow') {
      continue;
    }
    
    const topic = TOPICS[n] || '';
    const mod = getModuleForLec(n);
    const matchesQuery = !queryLower || `lec ${n} ${topic}`.toLowerCase().includes(queryLower);
    
    if (matchesQuery) {
      const item = document.createElement('div');
      item.className = 'sched-modal-item';
      item.onclick = () => confirmAddSchedule(n, timeframe);
      
      item.innerHTML = `
        <div class="sched-modal-item-title">Lec ${n}: ${topic}</div>
        <span class="lec-tag ${MODULES[mod].tag} sched-modal-item-tag">${MODULES[mod].label}</span>
      `;
      
      listContainer.appendChild(item);
      count++;
    }
  }
  
  if (count === 0) {
    listContainer.innerHTML = `<div style="text-align:center;padding:1.5rem;color:var(--text-faint);font-size:12px;">No matching remaining lectures found.</div>`;
  }
}

function confirmAddSchedule(lecNo, timeframe) {
  closeModal();
  scheduleLecture(lecNo, timeframe);
}

async function uploadFile() {
  const fileInput = document.getElementById('res-file');
  const labelInput = document.getElementById('res-label');
  const lecInput = document.getElementById('res-lec');
  
  if (!fileInput.files || fileInput.files.length === 0) {
    showToast("Please choose a file to upload.", "error");
    return;
  }
  
  const file = fileInput.files[0];
  const label = labelInput.value.trim();
  const lecNo = lecInput.value ? parseInt(lecInput.value) : '';
  
  closeModal();
  showToast("Uploading file and preparing notes...", "success");
  
  const formData = new FormData();
  formData.append('file', file);
  if (label) formData.append('label', label);
  if (lecNo) formData.append('lec_no', lecNo);
  
  const tempId = Date.now();
  const tempResource = {
    id: tempId, url: '', label: label || file.name,
    lec_no: lecNo || null, status: 'analyzing',
    title: '', summary: '', tags: [], notes: null, favicon: '📄'
  };
  state.resources.unshift(tempResource);
  renderResources();
  
  try {
    const token = localStorage.getItem('token');
    const headers = {};
    if (token) {
      headers['Authorization'] = `Token ${token}`;
    }
    
    const res = await fetch('/api/resources/', {
      method: 'POST',
      headers,
      body: formData
    });
    
    state.resources = state.resources.filter(r => r.id !== tempId);
    
    if (res.ok) {
      const data = await res.json();
      state.resources.unshift({
        ...data,
        favicon: data.file ? '📄' : getFavicon(data.url)
      });
      showToast("File uploaded & notes generated!", "success");
    } else {
      const data = await res.json();
      showToast(data.error || "File upload failed.", "error");
    }
  } catch (err) {
    console.error(err);
    state.resources = state.resources.filter(r => r.id !== tempId);
    showToast("Error connecting to server.", "error");
  }
  renderResources();
  renderBoards();
}

async function analyzeResource() {
  const url   = document.getElementById('res-url').value.trim();
  const label = document.getElementById('res-label').value.trim();
  const lecNo = parseInt(document.getElementById('res-lec').value) || null;

  if (!url || !/^https?:\/\/.+/.test(url)) {
    document.getElementById('ferr-res-url').classList.add('show');
    return;
  }

  closeModal();
  showToast('Analyzing resource with AI…', 'success');

  const tempId = Date.now();
  const tempResource = {
    id: tempId, url, label: label || url,
    lec_no: lecNo, status: 'analyzing',
    title: '', summary: '', tags: [], notes: null, favicon: getFavicon(url)
  };
  state.resources.unshift(tempResource);
  renderResources();

  try {
    const res = await apiFetch('/api/resources/', {
      method: 'POST',
      body: JSON.stringify({ url, label, lec_no: lecNo })
    });

    state.resources = state.resources.filter(r => r.id !== tempId);

    if (res.ok) {
      const data = await res.json();
      state.resources.unshift({
        ...data,
        favicon: getFavicon(data.url)
      });
      showToast('Resource analyzed! Notes ready.', 'success');
    } else {
      const data = await res.json();
      if (data.resource) {
        state.resources.unshift({
          ...data.resource,
          favicon: getFavicon(data.resource.url)
        });
      }
      showToast(data.error || 'Analysis failed. Check backend configuration.', 'error');
    }
  } catch (err) {
    console.error(err);
    state.resources = state.resources.filter(r => r.id !== tempId);
    showToast('Analysis failed. Connection error.', 'error');
  }
  renderResources();
  renderBoards();
}

function getFavicon(url) {
  try {
    const h = new URL(url).hostname;
    if (h.includes('github'))    return '🐙';
    if (h.includes('youtube'))   return '▶️';
    if (h.includes('medium'))    return '📝';
    if (h.includes('docs.'))     return '📄';
    if (h.includes('python'))    return '🐍';
    if (h.includes('django'))    return '⚙️';
    if (h.includes('mdn') || h.includes('mozilla')) return '🌐';
    if (h.includes('stackoverflow')) return '💬';
    if (h.includes('wikipedia')) return '📚';
    if (h.includes('geeksfor'))  return '🖥️';
    if (h.includes('realpython')) return '🐍';
    return '🔗';
  } catch { return '🔗'; }
}

function renderResources() {
  const grid  = document.getElementById('resources-grid');
  const empty = document.getElementById('resources-empty');
  if (!state.resources.length) {
    empty.style.display = 'block';
    while (grid.children.length > 1) grid.removeChild(grid.lastChild);
    return;
  }
  empty.style.display = 'none';

  // Rebuild cards
  state.resources.forEach(r => {
    const old = grid.querySelector(`[data-id="${r.id}"]`);
    if (old) old.remove();
    grid.appendChild(buildResourceCard(r));
  });

  const validIds = new Set(state.resources.map(r => String(r.id)));
  grid.querySelectorAll('.resource-card').forEach(c => {
    if (!validIds.has(c.dataset.id)) {
      c.remove();
    }
  });
}

function buildResourceCard(r) {
  const card = document.createElement('div');
  card.className = 'resource-card';
  card.dataset.id = r.id;

  let statusHTML = '';
  if (r.status === 'analyzing') {
    statusHTML = `<div class="rc-status analyzing"><div class="spinner"></div> Analyzing with AI…</div>`;
  } else if (r.status === 'done') {
    statusHTML = `<div class="rc-status done"><i class="ti ti-circle-check"></i> Notes ready</div>`;
  } else {
    statusHTML = `<div class="rc-status err"><i class="ti ti-alert-circle"></i> Analysis failed</div>`;
  }

  const tagsHTML = (r.tags || []).slice(0, 4).map(t => `<span class="rc-tag">${t}</span>`).join('');
  const shortURL = (() => {
    if (r.file) return "Uploaded PDF File";
    try { return new URL(r.url).hostname.replace('www.',''); } catch { return r.url; }
  })();
  const lecBadge = r.lec_no ? `<span class="lec-tag tag-py" style="margin-left:4px;">Lec ${r.lec_no}</span>` : '';

  const todayActive = r.scheduled_for === 'today' ? 'active' : '';
  const tomorrowActive = r.scheduled_for === 'tomorrow' ? 'active' : '';
  const remainingActive = (!r.scheduled_for || r.scheduled_for === 'remaining') ? 'active' : '';

  const openBtnHTML = r.file 
    ? `<button class="rc-btn" onclick="window.open('${r.file}','_blank')"><i class="ti ti-file-text"></i> View File</button>`
    : `<button class="rc-btn" onclick="window.open('${r.url}','_blank')"><i class="ti ti-external-link"></i> Open link</button>`;

  card.innerHTML = `
    <div class="rc-header">
      <div class="rc-favicon">${r.favicon}</div>
      <div style="flex:1;">
        <div class="rc-title">${r.title || r.label}</div>
        ${lecBadge}
      </div>
      <button class="icon-btn" onclick="deleteResource(${r.id})" title="Delete"><i class="ti ti-trash" style="font-size:15px;"></i></button>
    </div>
    <div class="rc-url">${shortURL}</div>
    ${r.summary ? `<div class="rc-summary">${r.summary}</div>` : ''}
    ${tagsHTML ? `<div class="rc-tags">${tagsHTML}</div>` : ''}
    ${statusHTML}
    ${r.status === 'done' ? `
    <div class="rc-actions">
      ${openBtnHTML}
      <button class="rc-btn" onclick="viewNotes(${r.id})"><i class="ti ti-notes"></i> View notes</button>
      <button class="rc-btn pdf-btn" onclick="generatePDF(${r.id})"><i class="ti ti-file-text"></i> PDF</button>
    </div>
    <div style="display:flex;align-items:center;gap:4px;margin-top:6px;border-top:1px solid var(--border);padding-top:6px;">
      <span style="font-size:11px;color:var(--text-muted);font-weight:500;">Plan:</span>
      <button class="bi-btn ${todayActive}" onclick="scheduleResource(${r.id}, 'today')">Today</button>
      <button class="bi-btn ${tomorrowActive}" onclick="scheduleResource(${r.id}, 'tomorrow')">Tomorrow</button>
      <button class="bi-btn ${remainingActive}" onclick="scheduleResource(${r.id}, 'remaining')">None</button>
    </div>
    ` : ''}
  `;
  return card;
}

async function deleteResource(id) {
  try {
    const res = await apiFetch(`/api/resources/${id}/`, {
      method: 'DELETE'
    });
    if (res.ok) {
      state.resources = state.resources.filter(r => r.id !== id);
      renderResources();
      renderBoards();
      showToast('Resource removed.', 'success');
    } else {
      showToast('Failed to delete resource.', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Error connecting to server.', 'error');
  }
}

function viewNotes(id) {
  const r = state.resources.find(x => x.id === id);
  if (!r || !r.notes) return;
  const n = r.notes;
  document.getElementById('modal-title').textContent = '📄 ' + (n.title || r.label);
  let html = `<div style="font-size:13px;line-height:1.65;color:var(--text-muted);margin-bottom:1rem;">${n.summary || ''}</div>`;
  if (n.sections?.length) {
    n.sections.forEach(s => {
      html += `<h3 style="font-size:14px;font-weight:600;margin:.75rem 0 .4rem;color:var(--brand);">${s.heading}</h3>`;
      html += `<p style="font-size:13px;margin-bottom:.5rem;">${s.content}</p>`;
      if (s.keyPoints?.length) {
        html += '<ul style="margin-left:1rem;margin-bottom:.75rem;">' + s.keyPoints.map(p => `<li style="font-size:13px;margin-bottom:3px;">${p}</li>`).join('') + '</ul>';
      }
    });
  }
  if (n.keyTerms?.length) {
    html += `<h3 style="font-size:14px;font-weight:600;margin:.75rem 0 .4rem;color:var(--brand);">Key Terms</h3>`;
    html += n.keyTerms.map(t => `<div style="margin-bottom:.5rem;font-size:13px;"><strong>${t.term}:</strong> ${t.definition}</div>`).join('');
  }
  if (n.practiceIdeas?.length) {
    html += `<h3 style="font-size:14px;font-weight:600;margin:.75rem 0 .4rem;color:var(--brand);">Practice Ideas</h3>`;
    html += '<ul style="margin-left:1rem;">' + n.practiceIdeas.map(p => `<li style="font-size:13px;margin-bottom:3px;">${p}</li>`).join('') + '</ul>';
  }
  document.getElementById('modal-body').innerHTML = html;
  openModal();
}

function generatePDF(id) {
  const r = state.resources.find(x => x.id === id);
  if (!r || !r.notes) return;
  const n = r.notes;
  state.currentPDF = r;

  const now = new Date().toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' });
  let html = `<div class="pdf-sheet" id="pdf-content">
    <h1>${n.title || r.label}</h1>
    <div class="pdf-meta">
      Source: ${r.file ? `<a href="${r.file}" style="color:#1D4ED8;">Uploaded PDF File</a>` : `<a href="${r.url}" style="color:#1D4ED8;">${r.url}</a>`} &nbsp;|&nbsp; 
      Generated: ${now} &nbsp;|&nbsp; 
      StudyAI — Smart Study Scheduler
      ${r.lec_no ? ` &nbsp;|&nbsp; Lecture ${r.lec_no}: ${TOPICS[r.lec_no] || ''}` : ''}
    </div>
    <div class="highlight-box">📋 <strong>Summary:</strong> ${n.summary || ''}</div>`;

  if (n.sections?.length) {
    n.sections.forEach(s => {
      html += `<h2>${s.heading}</h2><p>${s.content}</p>`;
      if (s.keyPoints?.length) {
        html += '<ul>' + s.keyPoints.map(p => `<li>${p}</li>`).join('') + '</ul>';
      }
    });
  }
  if (n.keyTerms?.length) {
    html += '<h2>📘 Key Terms</h2><ul>';
    n.keyTerms.forEach(t => { html += `<li><span class="key-term">${t.term}</span> — ${t.definition}</li>`; });
    html += '</ul>';
  }
  if (n.practiceIdeas?.length) {
    html += '<h2>🛠 Practice Ideas</h2><ul>';
    n.practiceIdeas.forEach(p => { html += `<li>${p}</li>`; });
    html += '</ul>';
  }
  if (n.relatedTopics?.length) {
    html += `<h2>🔗 Related Topics</h2><p>${n.relatedTopics.join(' · ')}</p>`;
  }
  html += `<div class="footer">Generated by StudyAI · ${now}</div></div>`;

  document.getElementById('pdf-title').textContent = '📄 ' + (n.title || r.label);
  document.getElementById('pdf-preview-body').innerHTML = html;
  document.getElementById('pdf-overlay').classList.add('show');
  document.body.classList.add('modal-open');
}

function downloadPDF() {
  const r = state.currentPDF;
  if (!r) return;
  const content = document.getElementById('pdf-content');
  if (!content) return;

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>${r.notes?.title || 'Study Notes'}</title>
    <style>
      body{font-family:Georgia,serif;max-width:760px;margin:2rem auto;padding:2rem 3rem;color:#111;line-height:1.75;}
      h1{font-size:24px;color:#1E3A8A;margin-bottom:.3rem;}
      .pdf-meta{font-size:12px;color:#666;margin-bottom:1.5rem;border-bottom:2px solid #1E3A8A;padding-bottom:.75rem;}
      h2{font-size:17px;color:#1E3A8A;margin:1.5rem 0 .5rem;border-left:4px solid #3B82F6;padding-left:.75rem;}
      p{font-size:14px;margin-bottom:.75rem;}
      ul{margin-left:1.5rem;margin-bottom:.75rem;}
      li{font-size:14px;margin-bottom:.3rem;}
      .key-term{font-weight:bold;color:#1D4ED8;}
      .highlight-box{background:#EFF6FF;border:1px solid #BFDBFE;border-radius:6px;padding:.75rem 1rem;margin:1rem 0;font-size:13px;}
      .footer{margin-top:2rem;padding-top:1rem;border-top:1px solid #ddd;font-size:11px;color:#999;text-align:center;}
      a{color:#1D4ED8;}
      @media print{body{margin:0;padding:1rem 2rem;}}
    </style></head><body>${content.outerHTML}
    <script>window.onload=function(){window.print();}<\/script></body></html>`);
  w.document.close();
  showToast('PDF opened — use Ctrl+P to save!', 'success');
}

function closePDFModal() {
  document.getElementById('pdf-overlay').classList.remove('show');
  document.body.classList.remove('modal-open');
}

// ===== MODAL =====
function openModal()  {
  document.getElementById('modal-overlay').classList.add('show');
  document.body.classList.add('modal-open');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.remove('show');
  document.body.classList.remove('modal-open');
}
document.getElementById('modal-overlay').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

document.getElementById('pdf-overlay').addEventListener('click', function(e) {
  if (e.target === this) closePDFModal();
});

// ===== TOAST =====
function showToast(msg, type = 'success') {
  const t   = document.getElementById('toast');
  const ico = document.getElementById('toast-icon');
  document.getElementById('toast-msg').textContent = msg;
  t.className = 'toast show ' + type;
  ico.className = type === 'error' ? 'ti ti-alert-circle' : 'ti ti-circle-check';
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, 3500);
}

// ===== INIT =====
async function initDash() {
  await loadUserData();
  updateStats();
  renderResources();
  renderBoards();
}

async function loadUserData() {
  try {
    const compRes = await apiFetch('/api/lectures/');
    if (compRes.ok) {
      const data = await compRes.json();
      state.done = new Set(data.done);
    }

    const schedRes = await apiFetch('/api/schedules/');
    if (schedRes.ok) {
      state.schedules = await schedRes.json();
    }

    const resRes = await apiFetch('/api/resources/');
    if (resRes.ok) {
      const data = await resRes.json();
      state.resources = data.map(r => ({
        ...r,
        favicon: r.file ? '📄' : getFavicon(r.url)
      }));
    }
  } catch (err) {
    console.error("Failed to load user data from backend:", err);
    showToast("Failed to load data from server.", "error");
  }
}

// Start
const token = localStorage.getItem('token');
const userStr = localStorage.getItem('user');
if (token && userStr) {
  try {
    state.user = JSON.parse(userStr);
    document.getElementById('user-display').textContent = state.user.name;
    document.getElementById('user-avatar').textContent  = state.user.name[0].toUpperCase();
    showPage('page-dashboard');
    initDash();
  } catch (e) {
    doLogout();
  }
} else {
  showPage('page-signup');
}
