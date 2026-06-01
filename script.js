const parseDateSafe = (d) => new Date(d.replace(/-/g, "/"));

// =======================================================
// CONFIGURAZIONE FIREBASE (Sostituisci con i tuoi dati)
// =======================================================
const firebaseConfig = {
  apiKey: "AIzaSyCJPTHhSz2eHQeA8dR7zP5gGxLLItJBw1U",
  authDomain: "didup-studio-7c63f.firebaseapp.com",
  databaseURL: "https://didup-studio-7c63f-default-rtdb.firebaseio.com",
  projectId: "didup-studio-7c63f",
  storageBucket: "didup-studio-7c63f.firebasestorage.app",
  messagingSenderId: "357679390384",
  appId: "1:357679390384:web:ee3b9de89f454a4c302575"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const provider = new firebase.auth.GoogleAuthProvider();

let currentUser = null;

// =======================================================
// 1. DATABASE E INIZIALIZZAZIONE
// =======================================================
const defaultSubjects = [
    { id: 9, name: "ARTE", target: 6, color: "#FF9500", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 2, name: "FISICA", target: 6, color: "#AF52DE", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 3, name: "INFORMATICA", target: 7, color: "#007AFF", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 4, name: "LINGUA E LETTERATURA INGLESE", target: 6, color: "#5856D6", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 5, name: "LINGUA E LETTERATURA ITALIANA", target: 6, color: "#FF3B30", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 6, name: "MATEMATICA", target: 6, color: "#34C759", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 7, name: "STORIA E GEOGRAFIA", target: 6, color: "#5AC8FA", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 8, name: "SCIENZE MOTORIE E SPORTIVE", target: 8, color: "#FF2D55", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
    { id: 1, name: "Scienze della Terra", target: 6, color: "#FFCC00", grades: [], scrutinio: { primo: { voto: '-', assenze: 0 }, secondo: { voto: '-', assenze: 0 } } },
];

// ========================================================
// 1.5 MOTORE DI CALCOLO (Spostato in alto per evitare ReferenceError)
// ========================================================
function recalculateDesktopSystem() {
    let grandTotal = 0, grandCount = 0, predTotal = 0, predCount = 0;
    let monthlyBucket = { 9:[], 10:[], 11:[], 12:[], 1:[], 2:[], 3:[], 4:[], 5:[], 6:[] };
    let hasAnyGradesInPeriod = false;

    schoolData.forEach(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || []);
        if (fGrades.length > 0) {
            const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
            if (totalWeight > 0) {
                let subAvg = weightedSum / totalWeight;
                grandTotal += subAvg; 
                grandCount++;
                let pAvg = simulatedValues[sub.id] ? (weightedSum + simulatedValues[sub.id]) / (totalWeight + 1) : subAvg;
                predTotal += pAvg; predCount++;
            } else if (simulatedValues[sub.id]) {
                predTotal += simulatedValues[sub.id]; predCount++;
            }
            fGrades.forEach(g => { 
                const val = parseFloat(g.value);
                if (!isNaN(val)) {
                    if (monthlyBucket[g.month]) monthlyBucket[g.month].push(val); 
                    hasAnyGradesInPeriod = true;
                }
            });
        } else if (simulatedValues[sub.id]) {
            predTotal += simulatedValues[sub.id]; predCount++;
        }
    });

    let numericAvg = grandCount > 0 ? grandTotal / grandCount : 0;
    updateGlobalAverageUI(numericAvg, grandCount);
    updatePredictedAverageUI(predTotal, predCount);
    renderAllDashboardSections(numericAvg, monthlyBucket, hasAnyGradesInPeriod);
    renderHomeDetailedAverages();
    renderHomeTimetable();
    renderHomePendingHomework();
}

let currentTredYear = localStorage.getItem('myDidupTredYear') || 1;
function getTredKey(key) { return `tred${currentTredYear}_${key}`; }

let schoolData = []; 
let cloudConnectionStatus = navigator.onLine ? 'online' : 'offline';
let homeworkTasks = [];
let reminderTasks = [];
let systemEvents = [];
let attendanceEvents = [];
let schoolTimetable = {};
let schoolVacations = [];

function initializeSchoolData() {
    // Inizializza il tema salvato
    const savedTheme = localStorage.getItem('didup-theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeUI(savedTheme);

    // Caricamento dati basato sull'anno corrente
    schoolData = JSON.parse(localStorage.getItem(getTredKey('myDidupDataDesktop'))) || [...defaultSubjects];
    homeworkTasks = JSON.parse(localStorage.getItem(getTredKey('myDidupHomeworkDesktop'))) || [];
    reminderTasks = JSON.parse(localStorage.getItem(getTredKey('myDidupRemindersDesktop'))) || [];
    systemEvents = JSON.parse(localStorage.getItem(getTredKey('myDidupEventsDesktop'))) || [];
    attendanceEvents = JSON.parse(localStorage.getItem(getTredKey('myDidupAttendanceDesktop'))) || [];
    schoolTimetable = JSON.parse(localStorage.getItem(getTredKey('myDidupTimetableDesktop'))) || {};
    schoolVacations = JSON.parse(localStorage.getItem(getTredKey('myDidupVacationsDesktop'))) || [];

    if (!localStorage.getItem(getTredKey('myDidupDataDesktop'))) {
        localStorage.setItem(getTredKey('myDidupDataDesktop'), JSON.stringify(schoolData));
    }

    // Carica impostazioni periodi
    const termSettings = JSON.parse(localStorage.getItem(getTredKey('myDidupTermDates'))) || {
        p1_start: '2025-09-12', p1_end: '2026-01-31', p2_end: '2026-06-08'
    };
    if(document.getElementById('term1-start')) document.getElementById('term1-start').value = termSettings.p1_start;
    if(document.getElementById('term1-end')) document.getElementById('term1-end').value = termSettings.p1_end;
    if(document.getElementById('term2-end')) document.getElementById('term2-end').value = termSettings.p2_end;
    updateTredYearUI();
}

document.addEventListener('DOMContentLoaded', () => {
    initializeSchoolData();

    // Configurazione PDF.js (spostato qui per assicurarsi che pdfjsLib sia caricato)
    if (typeof pdfjsLib !== 'undefined') {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    
    const today = new Date().toISOString().substring(0, 10);
    ['hw-date', 'rem-date', 'event-date', 'att-date', 'grade-date'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = today;
    });

    // Monitoraggio stato connessione
    window.addEventListener('online', () => updateCloudStatusUI('online'));
    window.addEventListener('offline', () => updateCloudStatusUI('offline'));
    updateCloudStatusUI(navigator.onLine ? 'online' : 'offline');

    setInterval(() => {
        const d = new Date();
        const ts = document.getElementById('live-timestamp-desktop');
        const statusText = cloudConnectionStatus === 'online' ? 'Sistema Online' : 'Sistema Offline';
        if(ts) ts.innerText = `${statusText} — ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
        
        if (d.getSeconds() === 0 && document.getElementById('tab-orario').classList.contains('active')) {
            renderTimetable();
        }
    }, 1000);

    document.addEventListener("keydown", (e) => {
        if (e.key === 'Escape') {
            const activeModal = document.querySelector('.modal.open');
            if (activeModal) closeModal(activeModal.id);
            document.getElementById('menu-overlay').classList.remove('open');
            document.getElementById('btn-nav-menu').classList.remove('active');
            document.body.classList.remove('sidebar-open');
        }
    });

    // Attacca l'event listener per il pulsante sidebar-toggle
    const sidebarToggleButton = document.getElementById('sidebar-toggle-btn');
    if (sidebarToggleButton) {
        sidebarToggleButton.addEventListener('click', toggleSidebar);
    }

    // Chiudi la sidebar cliccando fuori su desktop/mobile
    document.addEventListener('click', (e) => {
        const sidebar = document.querySelector('.sidebar');
        const toggle = document.querySelector('.sidebar-toggle');
        if (document.body.classList.contains('sidebar-open') && 
            !sidebar.contains(e.target) && 
            !toggle.contains(e.target)) {
            document.body.classList.remove('sidebar-open');
        }
    });

    // Gestione anteprima dinamica voti e annotazioni nel modale
    const gradeInp = document.getElementById('grade-value');
    const annoSel = document.getElementById('grade-annotation-select');
    const preview = document.getElementById('grade-graphic-display');

    const updatePreview = () => {
        const modal = document.getElementById('grade-modal');
        if (modal.classList.contains('annotation-mode')) {
            const val = annoSel.value;
            preview.innerText = val === '+' || val === '-' || val === 'G' ? val : val.charAt(0);
            preview.className = 'grade-bubble ' + (val === '+' ? 'g-green' : (val === '-' ? 'g-red' : 'g-grey'));
        } else {
            const val = parseFloat(gradeInp.value);
            preview.innerText = isNaN(val) ? '-' : val;
            preview.className = 'grade-bubble ' + (isNaN(val) ? 'g-grey' : (val >= 6 ? 'g-green' : (val >= 5 ? 'g-orange' : 'g-red')));
        }
    };

    if (gradeInp) gradeInp.addEventListener('input', updatePreview);
    if (annoSel) annoSel.addEventListener('change', updatePreview);

    auth.onAuthStateChanged(user => {
        currentUser = user;
        const authBox = document.getElementById('auth-box');
        const profileBox = document.getElementById('user-profile-box');
        const logoutBtn = document.getElementById('btn-logout');
        
        if (user) {
            if(authBox) authBox.style.display = 'none';
            if(profileBox) profileBox.style.display = 'flex';
            if(logoutBtn) logoutBtn.style.display = 'block';
            const name = user.displayName.toUpperCase();
            const initial = user.displayName.charAt(0);
            
            if(document.getElementById('display-name')) document.getElementById('display-name').innerText = name;
            if(document.getElementById('user-avatar')) document.getElementById('user-avatar').innerText = initial;
            
            updateUserUI(user.displayName, localStorage.getItem('myDidupUserClass') || "");
        } else {
            if(authBox) authBox.style.display = 'block';
            if(profileBox) profileBox.style.display = 'none';
            if(logoutBtn) logoutBtn.style.display = 'none';
        }
    });
    loadDataFromCloud();
});

// ========================================================
// 2. STATO APPLICAZIONE E FUNZIONI
// ========================================================

async function handleAuth() {
    if (!currentUser) {
        try {
            await auth.signInWithPopup(provider);
            showToast("Account collegato con successo!");
        } catch (error) {
            console.error("Dettaglio Errore Firebase:", error);
            
            if (window.location.protocol === 'file:') {
                showToast("Errore: Usa Live Server invece del file locale.", "error");
            } else if (error.code === 'auth/configuration-not-found' || error.code === 'auth/operation-not-allowed' || error.message.includes('CONFIGURATION_NOT_FOUND')) {
                showToast("Errore configurazione: abilita Identity Toolkit API e aggiungi 127.0.0.1 ai domini autorizzati.", "error");
            } else if (error.code === 'auth/api-key-not-valid' || error.message.includes('API key not valid')) {
                showToast("Errore: La Chiave API (apiKey) non è valida. Copia quella corretta dalle impostazioni di Firebase.", "error");
            } else {
                showToast("Errore: " + (error.message || "Accesso fallito"), "error");
            }
        }
    }
}

async function logout() {
    await auth.signOut();
    showToast("Disconnesso. I dati locali rimarranno salvati.");
    location.reload();
}

let currentPeriod = 'intero';
let currentDiarioView = 'giorno'; 
let currentScrutinioPeriod = 'primo';
let simulatedValues = {}; 
let editingSubId = null;
let editingSubjectId = null;
let editingGradeId = null;
let openAccordionId = null; 
let currentSubjectDetailId = null;
let lastAvg = 0; 
let mainChartInstance = null;
let subjectChartInstance = null;
let gradeDistributionChartInstance = null; // Nuova istanza per il grafico a barre
let subjectGradeDistributionChartInstance = null; // Istanza per la distribuzione specifica della materia

function renderTimetable() {
    const grid = document.getElementById('timetable-grid-hook');
    if (!grid) return;
    
    const days = ["LUN", "MAR", "MER", "GIO", "VEN","SAB"];
    const hours = 7;
    
    let html = '<div class="timetable-header">Ora</div>';
    days.forEach(d => html += `<div class="timetable-header">${d}</div>`);
    
    for (let h = 1; h <= hours; h++) {
        html += `<div class="timetable-hour-label">${h}° Ora</div>`;
        for (let d = 0; d < days.length; d++) {
            const cellId = `${d}-${h}`;
            const cellData = schoolTimetable[cellId] || null;
            const currentInfo = isCurrentLesson(d, h);
            
            let styleAttr = "";
            if (cellData) {
                const subObj = schoolData.find(s => s.name === cellData.subject);
                if (subObj) styleAttr = `--sub-color: ${subObj.color};`;
            }
            
            html += `
                <div class="timetable-cell ${cellData ? 'filled' : ''} ${currentInfo.active ? 'current-hour' : ''}" 
                     style="${styleAttr}"
                     onclick="launchTimetableModal(${d}, ${h})">
                    ${cellData ? `
                        <div class="timetable-subject-name">${cellData.subject}</div>
                        <div class="timetable-teacher">${cellData.teacher || ''}</div>
                        <div class="timetable-room">${cellData.room || ''}</div>
                        ${currentInfo.active ? `<div class="lesson-progress-bar" style="width: ${currentInfo.progress}%"></div>` : ''}
                    ` : '<span style="color:#cbd5e0; font-size:18px;">+</span>'}
                </div>
            `;
        }
    }
    grid.innerHTML = html;
}

function isCurrentLesson(dayIdx, hourIdx) {
    const now = new Date();
    const day = now.getDay();
    if (day < 1 || day > 6) return { active: false };
    if ((day - 1) !== dayIdx) return { active: false };

    const timeInMin = now.getHours() * 60 + now.getMinutes();
    const startHour = 8 * 60 + (hourIdx - 1) * 60;
    const endHour = startHour + 60;

    if (timeInMin >= startHour && timeInMin < endHour) {
        const progress = ((timeInMin - startHour) / 60) * 100;
        return { active: true, progress: progress };
    }
    return { active: false };
}

function launchTimetableModal(day, hour) {
    document.getElementById('tt-day-idx').value = day;
    document.getElementById('tt-hour-idx').value = hour;
    const cellId = `${day}-${hour}`;
    const data = schoolTimetable[cellId] || { subject: '', room: '', teacher: '' };
    const sel = document.getElementById('tt-subject-select');
    if(sel) sel.value = data.subject || (schoolData[0]?.name || '');
    const roomInput = document.getElementById('tt-room');
    if(roomInput) roomInput.value = data.room || '';
    const teacherInput = document.getElementById('tt-teacher');
    if(teacherInput) teacherInput.value = data.teacher || '';
    openModal('timetable-modal');
}

function saveTimetableCell() {
    const day = document.getElementById('tt-day-idx').value;
    const hour = document.getElementById('tt-hour-idx').value;
    const subject = document.getElementById('tt-subject-select').value;
    const room = document.getElementById('tt-room').value;
    const teacher = document.getElementById('tt-teacher').value;
    schoolTimetable[`${day}-${hour}`] = { subject, room, teacher };
    updateStorage('myDidupTimetableDesktop', schoolTimetable);
    closeModal('timetable-modal');
    renderTimetable();
}

function clearTimetableCell() {
    const day = document.getElementById('tt-day-idx').value;
    const hour = document.getElementById('tt-hour-idx').value;
    delete schoolTimetable[`${day}-${hour}`];
    updateStorage('myDidupTimetableDesktop', schoolTimetable);
    closeModal('timetable-modal');
    renderTimetable();
}

function switchDesktopTab(tabId) {
    document.querySelectorAll('.desktop-tab-page').forEach(page => page.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    
    const page = document.getElementById('tab-' + tabId);
    if(page) page.classList.add('active');
    
    const navBtn = document.getElementById('btn-nav-' + tabId);
    if(navBtn) navBtn.classList.add('active');
    
    recalculateDesktopSystem();
    document.getElementById('menu-overlay').classList.remove('open'); // Chiude il menu overlay
}

async function updateStorage(key, data) {
    localStorage.setItem(getTredKey(key), JSON.stringify(data));
    if (currentUser) {
        await saveDataToCloud();
    }
    recalculateDesktopSystem();
}

async function saveDataToCloud() {
    if (!currentUser) return;
    try {
        const yearKey = `tred${currentTredYear}`;
        const updateData = {
            [yearKey]: {
                schoolData, homeworkTasks, reminderTasks, systemEvents, 
                attendanceEvents, schoolTimetable, schoolVacations
            },
            lastUpdated: new Date().toISOString(),
            userName: localStorage.getItem('myDidupUserName'),
            userClass: localStorage.getItem('myDidupUserClass'),
        };
        await db.collection("users").doc(currentUser.uid).set(updateData, { merge: true });
        console.log("Cloud Sync: Success");
    } catch (error) {
        console.error("Errore durante il salvataggio cloud:", error);
        if (error.code === 'permission-denied' || error.message.includes("API has not been used")) {
            updateCloudStatusUI('offline');
            showToast("Configurazione incompleta: abilita l'API di Firestore nel link della console Google Cloud.", "error");
        } else if (error.code === 'permission-denied') {
            showToast("Errore Cloud: Crea il database Firestore in modalità test.", "error");
        }
    }
}

async function loadDataFromCloud() {
    try {
        const doc = await db.collection("users").doc(currentUser.uid).get();
        if (doc.exists) {
            const d = doc.data();
            const yearKey = `tred${currentTredYear}`;
            const yd = d[yearKey];
            console.log("Dati recuperati dal Cloud:", d);

            // Ripristina preferenze profilo
            if(d.userName) {
                localStorage.setItem('myDidupUserName', d.userName);
                updateUserUI(d.userName, d.userClass || "");
            }
            if(d.userClass) localStorage.setItem('myDidupUserClass', d.userClass);
            
            if (yd) {
                if(yd.schoolData) schoolData = yd.schoolData;
                if(yd.homeworkTasks) homeworkTasks = yd.homeworkTasks;
                if(yd.reminderTasks) reminderTasks = yd.reminderTasks;
                if(yd.systemEvents) systemEvents = yd.systemEvents;
                if(yd.attendanceEvents) attendanceEvents = yd.attendanceEvents;
                if(yd.schoolTimetable) schoolTimetable = yd.schoolTimetable;

                // Sincronizza il database locale per i caricamenti futuri
                localStorage.setItem(getTredKey('myDidupDataDesktop'), JSON.stringify(schoolData));
                localStorage.setItem(getTredKey('myDidupHomeworkDesktop'), JSON.stringify(homeworkTasks));
                localStorage.setItem(getTredKey('myDidupRemindersDesktop'), JSON.stringify(reminderTasks));
                localStorage.setItem(getTredKey('myDidupEventsDesktop'), JSON.stringify(systemEvents));
                localStorage.setItem(getTredKey('myDidupAttendanceDesktop'), JSON.stringify(attendanceEvents));
                localStorage.setItem(getTredKey('myDidupTimetableDesktop'), JSON.stringify(schoolTimetable));
            }

            recalculateDesktopSystem();
            updateTredYearUI();
            showToast("Dati sincronizzati dal cloud!");
        } else {
            // Se il documento non esiste ma non abbiamo errori di connessione, 
            // significa che l'utente è nuovo: salviamo i dati locali correnti sul cloud.
            saveDataToCloud();
        }
    } catch (error) {
        console.error("Errore durante il caricamento cloud:", error);
        
        if (error.code === 'not-found') {
            showToast("Database non trovato! Crealo nella console Firebase.", "error");
            console.error("DEVI CREARE IL DATABASE FIRESTORE: Vai su console.firebase.google.com -> Firestore Database -> Create Database");
        } else if (error.code === 'permission-denied') {
            showToast("Accesso negato al Cloud. Controlla le regole di Firestore.", "error");
        } else if (error.message.includes("offline") || error.code === 'unavailable') {
            updateCloudStatusUI('offline');
            console.log("Sistema in modalità offline. I dati verranno sincronizzati appena torni online.");
        } else {
            showToast("Errore durante il recupero dei dati dal cloud", "error");
        }
    }
}

function updateUserUI(name, uClass) {
    const initial = name ? name.charAt(0).toUpperCase() : "?";
    const formattedName = name ? name.toUpperCase() : "STUDENTE";
    
    if(document.getElementById('display-name')) document.getElementById('display-name').innerText = formattedName; // Sidebar
    if(document.getElementById('display-name-welcome')) document.getElementById('display-name-welcome').innerText = formattedName; // Home Welcome
    if(document.getElementById('user-avatar')) document.getElementById('user-avatar').innerText = initial;
    if(document.getElementById('display-name-menu')) document.getElementById('display-name-menu').innerText = formattedName; // Full Menu
    if(document.getElementById('user-avatar-menu')) document.getElementById('user-avatar-menu').innerText = initial; // Full Menu
    if(document.getElementById('display-class')) document.getElementById('display-class').innerText = uClass || "Classe non impostata";
}

function setTredYear(year) {
    currentTredYear = year;
    localStorage.setItem('myDidupTredYear', year);
    initializeSchoolData();
    recalculateDesktopSystem();
    renderTimetable();
    showToast(`Passato all'anno ${year} TrED`, "success");
    loadDataFromCloud(); // Prova a scaricare i dati dell'anno dal cloud se esistono
}

function updateTredYearUI() {
    const btns = document.querySelectorAll('#tred-year-selector .segment-btn');
    btns.forEach(btn => {
        const year = btn.innerText;
        if (year == currentTredYear) btn.classList.add('active');
        else btn.classList.remove('active');
    });
}

function toggleSidebar() {
    document.body.classList.toggle('sidebar-open');
}

function updateHomeHeaderTimestamp() {
    const now = new Date();
    const timeStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const dateStr = now.toLocaleDateString('it-IT');
    const subEl = document.getElementById('home-subtitle-display');
    if (subEl) {
        subEl.innerText = `Dati aggiornati alle ${timeStr} del ${dateStr}`;
    }
}

function toggleFullMenu() { 
    const menu = document.getElementById('menu-overlay');
    const btn = document.getElementById('btn-nav-menu');

    if (menu.classList.contains('open')) {
        // Menu is open, so close it
        menu.classList.remove('open');
        btn.classList.remove('active');
        // Quando si chiude il menu, riattiva la tab Home per default
        switchDesktopTab('home'); // Riattiva la tab Home per default
    } else {
        // Menu is closed, so open it
        // Prima di aprire il menu, disattiva tutti gli altri pulsanti di navigazione
        document.querySelectorAll('.nav-btn').forEach(navBtn => navBtn.classList.remove('active'));

        menu.classList.add('open');
        btn.classList.add('active');
    }
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if(!container) return;
    const existing = container.querySelector('.toast');
    if(existing) existing.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✅' : '❌';
    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('hide'); setTimeout(() => toast.remove(), 300); }, 3000);
}

function openModal(id) { 
    document.getElementById(id).classList.add('open'); 
    // Chiude il menu overlay se è aperto, per mostrare subito il modale
    const menu = document.getElementById('menu-overlay');
    if (menu && menu.classList.contains('open')) {
        menu.classList.remove('open');
        // Disattiva anche il pulsante "Menu" nella bottom-nav
        const btn = document.getElementById('btn-nav-menu');
        if (btn) btn.classList.remove('active');
    }
    if (id === 'vacations-modal') {
        resetVacationForm();
        renderVacationsList();
    }
}
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function updateCloudStatusUI(status) {
    cloudConnectionStatus = status;
    const dot = document.querySelector('.pulse-dot');
    const ts = document.getElementById('live-timestamp-desktop');
    if (dot) {
        dot.classList.remove('online', 'offline');
        dot.classList.add(status);
    }
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('didup-theme', target);
    updateThemeUI(target);
    recalculateDesktopSystem(); // Forza il ricaricamento del grafico con i nuovi colori
}

function updateThemeUI(theme) {
    const icon = document.getElementById('theme-toggle-icon');
    const text = document.getElementById('theme-toggle-text');
    if (icon) icon.innerText = theme === 'dark' ? '☀️' : '🌙';
    if (text) text.innerText = theme === 'dark' ? 'Modalità Chiara' : 'Modalità Scura';
}

function filterGradesBySpecificPeriod(grades, period) {
    const termSettings = JSON.parse(localStorage.getItem(getTredKey('myDidupTermDates'))) || {
        p1_start: '2025-09-12', p1_end: '2026-01-31', p2_end: '2026-06-08'
    };
    return grades.filter(g => {
        const gradeTime = new Date(g.date).setHours(0,0,0,0);
        if(period === 'primo') {
            const start = new Date(termSettings.p1_start).setHours(0,0,0,0);
            const end = new Date(termSettings.p1_end).setHours(23,59,59,999);
            return gradeTime >= start && gradeTime <= end;
        }
        if(period === 'secondo') {
            const start = new Date(termSettings.p1_end).setHours(23,59,59,999);
            const end = new Date(termSettings.p2_end).setHours(23,59,59,999);
            return gradeTime > start && gradeTime <= end;
        }
        return true; // intero
    });
}

function renderHomeDetailedAverages() {
    const avgs = { primo: null, secondo: null, intero: null };
    ['primo', 'secondo', 'intero'].forEach(p => {
        let total = 0, count = 0;
        schoolData.forEach(sub => {
            const fGrades = filterGradesBySpecificPeriod(sub.grades || [], p);
            if (fGrades.length > 0) {
                const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
                if (totalWeight > 0) { total += (weightedSum / totalWeight); count++; }
            }
        });
        avgs[p] = count > 0 ? (total / count) : null;
    });

    const hook = document.getElementById('home-averages-period-breakdown');
    if (!hook) return;

    let periodName = currentPeriod === 'primo' ? '1° Quadrimestre' : (currentPeriod === 'secondo' ? '2° Quadrimestre' : 'Intero Anno');
    let html = `<div>Periodo Attivo: <b>${periodName}</b></div>`;
    
    if (currentPeriod === 'secondo' && avgs.primo) {
        html += `<div>Precedente (1° Quad): <b>${avgs.primo.toFixed(2)}</b></div>`;
    } else if (currentPeriod === 'intero') {
        html += `<div>1° Quad: <b>${avgs.primo?.toFixed(2) || '--'}</b> | 2° Quad: <b>${avgs.secondo?.toFixed(2) || '--'}</b></div>`;
    }
    
    html += `<div style="margin-top:4px; font-weight:800; color:var(--argo-teal);">Media Totale: ${avgs.intero?.toFixed(2) || '--'}</div>`;
    hook.innerHTML = html;
}

function renderHomeTimetable() {
    const hook = document.getElementById('home-today-timetable-hook');
    if (!hook) return;
    const dayOfWeek = new Date().getDay(); // 0=Dom, 1=Lun...
    if (dayOfWeek === 0) return hook.innerHTML = '<p class="empty-placeholder">Oggi è Domenica! Riposo.</p>';
    
    const lessons = [];
    for (let h = 1; h <= 7; h++) {
        const cell = schoolTimetable[`${dayOfWeek - 1}-${h}`];
        if (cell) {
            const subObj = schoolData.find(s => s.name === cell.subject);
            lessons.push({ hour: h, color: subObj?.color || 'var(--argo-blue-text)', ...cell });
        }
    }
    hook.innerHTML = lessons.map(l => `
        <div class="scroll-card" style="min-width:160px; border-left: 4px solid ${l.color};">
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-size:10px; font-weight:800; color:#64748b;">${l.hour}° ORA</div>
                <div style="font-size:9px; background:rgba(0,0,0,0.05); padding:2px 5px; border-radius:4px;">${l.room || ''}</div>
            </div>
            <div style="font-size:14px; font-weight:800; margin-top:8px; color:var(--text-main);">${l.subject}</div>
            <div style="font-size:11px; color:var(--text-sub); margin-top:2px;">${l.teacher || ''}</div>
        </div>
    `).join('') || '<p class="empty-placeholder">Nessuna lezione oggi.</p>';
}

function renderHomePendingHomework() {
    const hook = document.getElementById('home-pending-hw-hook');
    if (!hook) return;
    const now = new Date().setHours(0,0,0,0);
    const pending = homeworkTasks.filter(t => new Date(t.expiry).getTime() >= now).sort((a,b) => new Date(a.expiry) - new Date(b.expiry));
    hook.innerHTML = pending.map(t => `
        <div class="scroll-card">
            <div class="card-meta-row"><div class="mini-icon i-blue">📖</div><span class="subj-tag">${t.subject}</span></div>
            <p class="task-title" style="margin-bottom:8px;">${t.title}</p>
            <div class="diario-card-footer"><span>📅 ${t.expiry}</span></div>
        </div>
    `).join('') || '<p class="empty-placeholder">Nessun compito in sospeso.</p>';
    updateHomeHeaderTimestamp();
}

function filterGradesByPeriod(grades) {
    const termSettings = JSON.parse(localStorage.getItem(getTredKey('myDidupTermDates'))) || {
        p1_start: '2025-09-12', p1_end: '2026-01-31', p2_end: '2026-06-08'
    };
    
    return grades.filter(g => {
        // Usiamo un confronto basato su stringhe o timestamp puliti per evitare bug di fuso orario
        const gradeTime = new Date(g.date).setHours(0,0,0,0);
        if(currentPeriod === 'primo') {
            const start = new Date(termSettings.p1_start).setHours(0,0,0,0);
            const end = new Date(termSettings.p1_end).setHours(23,59,59,999);
            return gradeTime >= start && gradeTime <= end;
        }
        if(currentPeriod === 'secondo') {
            const start = new Date(termSettings.p1_end).setHours(23,59,59,999); // Inizia subito dopo il 1°
            const end = new Date(termSettings.p2_end).setHours(23,59,59,999);
            return gradeTime > start && gradeTime <= end;
        }
        return true;
    });
}

function calculateWeightedMetrics(grades) {
    return grades.reduce((acc, g) => {
        const val = parseFloat(g.value);
        if (isNaN(val)) return acc; // Salta annotazioni e giudizi non numerici nei calcoli
        const weight = (g.weight === 0 ? 0 : (parseFloat(g.weight) || 100)) / 100;
        acc.weightedSum += (val * weight);
        acc.totalWeight += weight;
        return acc;
    }, { weightedSum: 0, totalWeight: 0 });
}

function updateGlobalAverageUI(numericAvg, grandCount) {
    const avgDisplay = document.getElementById('global-average-display');
    const border = document.getElementById('circle-border');
    if (avgDisplay && lastAvg > 0 && Math.abs(numericAvg - lastAvg) > 0.001) {
        const isUp = numericAvg > lastAvg;
        toggleAvgAnimation(avgDisplay, border, isUp);
    }
    lastAvg = numericAvg;
    if(avgDisplay) avgDisplay.innerText = grandCount > 0 ? numericAvg.toFixed(2) : "--";
    if(border) {
        border.style.setProperty('--percent', (numericAvg * 10).toFixed(1) + '%');
        border.style.setProperty('--progress-color', numericAvg >= 6 ? "#10b981" : (numericAvg >= 5 ? "#f59e0b" : "#ef4444"));
    }
}

function toggleAvgAnimation(display, border, isUp) {
    display.classList.remove('avg-up', 'avg-down');
    if (border) border.classList.remove('circle-up', 'circle-down');
    void display.offsetWidth;
    display.classList.add(isUp ? 'avg-up' : 'avg-down');
    if (border) border.classList.add(isUp ? 'circle-up' : 'circle-down');
}

function updatePredictedAverageUI(predTotal, predCount) {
    const predDisp = document.getElementById('predicted-avg-display');
    if(predDisp) predDisp.innerText = predCount > 0 ? `Prev: ${(predTotal / predCount).toFixed(2)}` : "Prev: --";
}

function renderAllDashboardSections(numericAvg, monthlyBucket, hasData) {
    // Aggiorna il quadratino (rettangolino) nel grafico
    const badge = document.getElementById('voti-period-average-badge');
    if(badge) badge.innerText = hasData ? `Media Periodo: ${numericAvg.toFixed(2)}` : "Media Periodo: N.D.";

    const bannerCont = document.getElementById('tab-voti-header-info');
    if(bannerCont) {
        const periodName = currentPeriod === 'primo' ? '1° Quadrimestre' : (currentPeriod === 'secondo' ? '2° Quadrimestre' : 'Intero Anno');
        bannerCont.innerHTML = `
            <div class="registry-summary-banner">
                <h3>La tua media è ${hasData ? numericAvg.toFixed(2) : '--'}</h3>
                <p>Calcolata nel periodo: <b>${periodName}</b></p>
            </div>
        `;
    }
    
    populateSubjectSelects();
    renderHomeScrollSections();
    renderDiarioSection();
    renderRemindersSection();
    renderEventsSection();
    renderAppelloSection();
    renderScrutinioTable();
    renderSubjectsAccordion();
    renderTimetable();
    populateTimetableSelects();
    renderAttendancePieChart();
    drawAreaChart(monthlyBucket, hasData);
    renderTargetAnalysis(numericAvg);
    renderGradeDistributionBarChart(calculateGradeDistribution(currentPeriod)); // Aggiunto il rendering del grafico a barre
    renderStudyAdvisor();
    renderWeeklyGoals();
}

function renderWeeklyGoals() {
    const items = getWeeklyStudyPlan(); // Usa la nuova funzione per il piano di studio settimanale
    const hook = document.getElementById('weekly-goals-hook');
    const sec = document.getElementById('weekly-goals-section');

    if (items.length > 0) {
        let html = `<h4 style="margin-bottom:10px; font-size:14px; color:var(--argo-blue-text);">Obiettivi della Settimana:</h4>`;
        items.forEach(item => {
            const prioClass = item.priority === 'Alta' ? 'p-high' : 'p-med';
            html += `
                <div class="diario-card" style="margin-bottom:8px; padding:10px;">
                    <div class="card-prio-indicator ${prioClass}"></div>
                    <div style="flex:1">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span class="subj-tag">${item.name}</span>
                            <span style="font-size:10px; color:#64748b;">${item.hours}</span>
                        </div>
                        <p style="font-size:12px; margin-top:4px; font-weight:500;">${item.reason} <br> <span style="font-weight:700;">Studia ${item.studyDay}!</span></p>
                    </div>
                </div>
            `;
        });
        if (hook) hook.innerHTML = html;
        if (sec) sec.style.display = 'block';
    } else {
        if (hook) hook.innerHTML = '<p class="empty-placeholder">Nessun obiettivo di studio per questa settimana. Ottimo lavoro!</p>';
        if (sec) sec.style.display = 'none';
    }
}

function renderStudyAdvisor() {
    const items = getGeneralStudyRecommendations(3); // Questa funzione rimane invariata per l'advisor generale
    const planHTML = generateStudyPlanHTML(items, "Analisi per oggi:");

    const homeCont = document.getElementById('study-advisor-home-container');
    const homeHook = document.getElementById('study-plan-hook-home');
    const diarioHook = document.getElementById('study-plan-hook-diario');

    if (homeHook) homeHook.innerHTML = planHTML;
    if (diarioHook) diarioHook.innerHTML = planHTML;
    
    if (homeCont) {
        homeCont.style.display = items.length > 0 ? 'block' : 'none';
    }
}

function renderHomeScrollSections() {
    const counts = attendanceEvents.reduce((acc, curr) => {
        if(curr.type === 'Assenza') acc.a++;
        if(curr.type === 'Ritardo') acc.r++;
        if(curr.type === 'Uscita') acc.u++;
        return acc;
    }, {a:0, r:0, u:0});

    if(document.getElementById('stat-assenze')) document.getElementById('stat-assenze').innerText = counts.a;
    if(document.getElementById('stat-ritardi')) document.getElementById('stat-ritardi').innerText = counts.r;
    if(document.getElementById('stat-uscite')) document.getElementById('stat-uscite').innerText = counts.u;

    const justCont = document.getElementById('home-justifications-scroll');
    if(justCont) {
        const pending = attendanceEvents.filter(e => !e.justified);
        justCont.innerHTML = pending.map(j => `
            <div class="scroll-card just-card">
                <div class="card-meta-row"><div class="mini-icon i-red">🚩</div><span class="prio-tag p-high">Azione</span></div>
                <p class="task-title">${j.type} (${j.hours || '-'}): ${j.reason || 'Nessuna nota'}</p>
                <div class="diario-card-footer"><span>📅 ${j.date}</span><button class="btn-primary" style="padding:4px 8px; font-size:10px;" onclick="justifyEvent(${j.id})">Giustifica</button></div>
            </div>
        `).join('') || '<p class="empty-placeholder">Nulla da giustificare.</p>';
    }

    const hwCont = document.getElementById('home-homework-scroll');
    if(hwCont) {
        hwCont.innerHTML = homeworkTasks.map(t => `<div class="scroll-card"><div class="card-meta-row"><div class="mini-icon i-blue">📝</div><span class="subj-tag">${t.subject}</span></div><p class="task-title">${t.title}</p><div class="diario-card-footer"><span>📅 ${t.expiry}</span></div></div>`).join('') || '<p class="empty-placeholder">Nessun compito.</p>';
    }

    const evCont = document.getElementById('home-events-scroll');
    if(evCont) {
        evCont.innerHTML = systemEvents.map(e => `<div class="scroll-card event-card"><div class="card-meta-row"><div class="mini-icon i-teal">🗓️</div><span class="subj-tag">${e.category}</span></div><p class="task-title">${e.title}</p><div class="diario-card-footer"><span>📅 ${e.date}</span></div></div>`).join('') || '<p class="empty-placeholder">Nessun evento.</p>';
    }

    const gradesCont = document.getElementById('home-grades-scroll');
    if(gradesCont) {
        let allGrades = [];
        schoolData.forEach(sub => (sub.grades || []).forEach(g => allGrades.push({...g, subjectName: sub.name})));
        allGrades.sort((a,b) => new Date(b.date) - new Date(a.date));
        gradesCont.innerHTML = allGrades.slice(0, 6).map(g => `
            <div class="scroll-card">
                <div class="card-meta-row"><div class="mini-icon i-gold">🌟</div><strong>${g.subjectName}</strong>
                <div class="grade-bubble ${
                    !isNaN(parseFloat(g.value)) 
                        ? (parseFloat(g.value) >= 6 ? 'g-green' : 'g-red') 
                        : (g.value === '+' ? 'g-green' : (g.value === '-' ? 'g-red' : 'g-grey'))
                }">${g.value}</div>
                </div>
                <p style="font-size:11px; margin-top:8px;">${g.desc}</p>
            </div>
        `).join('') || '<p class="empty-placeholder">Nessun voto.</p>';
    }

    const remCont = document.getElementById('home-reminders-scroll');
    if(remCont) {
        remCont.innerHTML = reminderTasks.map(r => `<div class="scroll-card"><div class="card-meta-row"><div class="mini-icon i-purple">🔔</div><span class="rem-type-tag">${r.type}</span></div><p class="task-title">${r.title}</p><div class="diario-card-footer"><span>📅 ${r.date}</span></div></div>`).join('') || '<p class="empty-placeholder">Nessuna prova.</p>';
    }
}
function renderDiarioSection() {
    const container = document.getElementById('diario-cards-hook');
    if(!container) return;
    if(document.getElementById('homework-counter-badge')) document.getElementById('homework-counter-badge').innerText = `${homeworkTasks.length} Compiti`;
    const now = new Date();
    container.innerHTML = homeworkTasks.map(t => {
        const expiryDate = parseDateSafe(t.expiry);
        const isUrgent = (expiryDate.getTime() - now.getTime()) <= 86400000;
        const urgentClass = isUrgent ? 'urgent-red' : '';
        
        return `<div class="diario-card ${urgentClass}"><div class="card-prio-indicator ${t.priority === 'Alta' ? 'p-high' : 'p-med'}"></div><div class="diario-card-body"><span class="subj-tag">${t.subject}</span><p class="task-title">${t.title}</p><div class="diario-card-footer"><span>📅 ${t.expiry}</span> <button class="btn-delete-task" onclick="removeHomework(${t.id})">Elimina</button></div></div></div>`;
    }).join('') || '<p class="empty-placeholder">Nessun compito registrato.</p>';
}

function renderRemindersSection() {
    const container = document.getElementById('reminders-cards-hook');
    if(!container) return;
    container.innerHTML = reminderTasks.map(r => `
        <div class="diario-card">
            <div class="card-prio-indicator p-high"></div>
            <div class="diario-card-body">
                <div class="card-meta-row">
                    <div>
                        <input type="checkbox" ${r.completed ? 'checked' : ''} onclick="toggleReminder(${r.id})" style="margin-right: 8px; cursor:pointer;">
                        <span class="rem-type-tag">${r.type}</span>
                    </div>
                    <span class="subj-tag">${r.subject}</span>
                </div>
                <p class="task-title ${r.completed ? 'completed' : ''}">${r.title}</p>
                <div class="diario-card-footer">
                    <span> ${r.date}</span>
                    <button class="btn-delete-task" onclick="removeReminder(${r.id})">Elimina</button>
                </div>
            </div>
        </div>
    `).join('') || '<p class="empty-placeholder">Nessun promemoria.</p>';
}

function renderEventsSection() {
    const container = document.getElementById('events-management-hook');
    if(!container) return;
    container.innerHTML = systemEvents.map(e => `<div class="diario-card"><div class="diario-card-body"><span class="subj-tag">${e.category}</span><p class="task-title">${e.title}</p><div class="diario-card-footer"><span>📅 ${e.date}</span><button class="btn-delete-task" onclick="removeEvent(${e.id})">Elimina</button></div></div></div>`).join('') || '<p class="empty-placeholder">Nessun evento.</p>';
}

function renderAppelloSection() {
    const container = document.getElementById('attendance-list-hook');
    if(!container) return;
    container.innerHTML = attendanceEvents.map(e => `
        <div class="diario-card">
            <div class="card-prio-indicator ${e.justified ? 'p-low' : 'p-high'}"></div>
            <div class="diario-card-body">
                <div class="card-meta-row"><b>${e.type}</b> <span>${e.hours ? '🕒 ' + e.hours : ''} ${e.justified ? '✅' : ''}</span></div>
                <p class="task-title">${e.reason || 'Nessuna nota'}</p>
                <div class="diario-card-footer"><span>📅 ${e.date}</span> <div>
                ${e.justified ? '' : `<button class="btn-primary" style="padding:4px 8px; font-size:10px;" onclick="justifyEvent(${e.id})">Giustifica</button>`}
                <button class="btn-delete-task" onclick="removeAttendance(${e.id})">Elimina</button></div></div>
            </div>
        </div>
    `).join('') || '<p class="empty-placeholder">Nessun evento registrato.</p>';
}

function renderScrutinioTable() {
    const hook = document.getElementById('scrutinio-tbody-hook');
    if(!hook) return;
    hook.innerHTML = schoolData.length ? schoolData.map(s => {
        const voto = s.scrutinio[currentScrutinioPeriod].voto;
        let colorClass = 'g-grey';
        if (voto !== '-') {
            const v = parseFloat(voto);
            if (v >= 6) colorClass = 'g-green';
            else colorClass = 'g-red';
        }
        return `
        <tr>
            <td class="bold-text-blue">${s.name}</td>
            <td class="text-center">${s.scrutinio[currentScrutinioPeriod].assenze}</td>
            <td class="text-center"><span class="scrutinio-pill-box ${colorClass}">${voto}</span></td>
            <td class="text-right"><button class="btn-edit-scrutinio" onclick="launchScrutinioModal(${s.id})">Modifica</button></td>
        </tr>
    `}).join('') : '<tr><td colspan="4" class="text-center">Nessuna materia registrata</td></tr>';
}

function renderSubjectsAccordion() {
    const container = document.getElementById('desktop-subjects-accordion-container');
    if (!container) return;
    container.innerHTML = '';

    schoolData.forEach(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || []);
        const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
        const avg = totalWeight > 0 ? (weightedSum / totalWeight).toFixed(2) : '--';
        const lastGrade = fGrades.length > 0 ? fGrades[fGrades.length - 1].value : '-';
        
        let avgColor = "#94a3b8"; // grigio
        if(avg !== '--') {
            avgColor = avg >= 6 ? "#10b981" : (avg >= 5 ? "#f59e0b" : "#ef4444");
        }

        container.innerHTML += `
            <div class="subject-list-item" onclick="openSubjectDetail(${sub.id})">
                <div class="avg-circle-small" style="background-color: ${avgColor}">${avg}</div>
                <div class="subject-info-main">
                    <div class="sub-title-row">${sub.name}</div>
                    <div class="sub-meta-row">Ultimo voto: <b>${lastGrade}</b> | Totale voti: <b>${fGrades.length}</b></div>
                </div>
                <div class="arrow-icon">❯</div>
            </div>
        `;
    });
}

function openSubjectDetail(subId) {
    const sub = schoolData.find(s => s.id === subId);
    if(!sub) return;
    currentSubjectDetailId = subId;
    
    const fGrades = filterGradesByPeriod(sub.grades || []);
    
    // Elementi del dettaglio materia con controllo di esistenza
    const nameEl = document.getElementById('detail-sub-name');
    if (nameEl) nameEl.innerText = sub.name;

    const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
    const avg = totalWeight > 0 ? (weightedSum / totalWeight).toFixed(2) : '--';
    const avgEl = document.getElementById('detail-subject-avg');
    if (avgEl) avgEl.innerText = `Media Generale: ${avg}`;

    // Calcolo medie specifiche
    const typeAvgs = calculateTypeAverages(fGrades);
    if (document.getElementById('avg-scritti')) document.getElementById('avg-scritti').innerText = typeAvgs.scritto;
    if (document.getElementById('avg-orali')) document.getElementById('avg-orali').innerText = typeAvgs.orale;
    if (document.getElementById('avg-pratici')) document.getElementById('avg-pratici').innerText = typeAvgs.pratico;

    // Lista Voti con nuovo stile
    const listCont = document.getElementById('detail-grades-list');
    if (listCont) {
        listCont.innerHTML = fGrades.map(g => {
            const num = parseFloat(g.value);
            let colorClass = "g-grey";
            if (!isNaN(num)) {
                colorClass = num >= 6 ? "g-green" : (num >= 5 ? "g-orange" : "g-red");
            } else if (g.value === '+') {
                colorClass = "g-green";
            } else if (g.value === '-') {
                colorClass = "g-red";
            }
            return `
                <div class="detail-grade-row">
                    <div class="grade-circle-detail ${colorClass}">${g.value}</div>
                    <div class="grade-info-block">
                        <span>${new Date(g.date).toLocaleDateString('it-IT')}</span>
                        <small>${g.type} • ${g.desc}</small>
                    </div>
                    <div class="grade-actions">
                        <button class="btn-inline-del" onclick="launchEditGradeModal(${sub.id}, ${g.id})" style="color: var(--argo-blue-text)">✏️</button>
                        <button class="btn-inline-del" onclick="deleteGrade(${sub.id}, ${g.id})">🗑️</button>
                    </div>
                </div>
            `;
        }).join('') || '<p class="empty-placeholder">Nessun voto in questo periodo.</p>';
    }

    openModal('subject-detail-modal');
    // Disegna grafico specifico materia
    renderSubjectLineChart(subId, fGrades);
    renderSubjectGradeDistributionBarChart(subId, fGrades);

    // Ripristina la visualizzazione della simulazione se presente
    if (simulatedValues[subId]) {
        updatePredictionUI(subId);
    } else {
        document.getElementById('prediction-info-box').style.display = 'none';
    }
}

function calculateTypeAverages(grades) {
    const types = { 'Scritto': [], 'Orale': [], 'Pratico': [] };
    grades.forEach(g => {
        if(types[g.type]) types[g.type].push(g.value);
        else if(g.type === 'Grafico') types['Pratico'].push(g.value);
    });
    
    const getAvg = (arr) => arr.length ? (arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(2) : '--';
    return { scritto: getAvg(types.Scritto), orale: getAvg(types.Orale), pratico: getAvg(types.Pratico) };
}

// Plugin per la linea verticale che segue il mouse nei grafici
const verticalLinePlugin = {
    id: 'verticalLine',
    afterDraw: (chart) => {
        if (chart.tooltip?._active?.length) {
            const activePoint = chart.tooltip._active[0];
            const { ctx } = chart;
            const { x } = activePoint.element;
            const topY = chart.scales.y.top;
            const bottomY = chart.scales.y.bottom;

            ctx.save();
            ctx.beginPath();
            ctx.setLineDash([5, 5]); // Linea tratteggiata stile iOS
            ctx.moveTo(x, topY);
            ctx.lineTo(x, bottomY);
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(142, 142, 147, 0.5)'; // Colore neutro semi-trasparente
            ctx.stroke();
            ctx.restore();
        }
    }
};

function renderSubjectLineChart(subId, grades) {
    const canvas = document.getElementById('single-subject-chart-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (subjectChartInstance) subjectChartInstance.destroy();

    // Filtra solo i voti numerici per il grafico
    const numericGrades = grades.filter(g => !isNaN(parseFloat(g.value)));

    if (numericGrades.length < 2) {
        const parent = canvas.parentElement;
        if(parent) parent.innerHTML = '<canvas id="single-subject-chart-canvas"></canvas><div class="empty-placeholder" style="padding:20px;">Dati insufficienti per il grafico</div>';
        return;
    }

    // Ordina i voti per data per il grafico
    const sortedGrades = [...numericGrades].sort((a, b) => new Date(a.date) - new Date(b.date));
    const labels = sortedGrades.map(g => new Date(g.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }));
    const dataValues = sortedGrades.map(g => parseFloat(g.value));

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--argo-blue-text').trim() || '#007AFF';
    const secondaryColor = getComputedStyle(document.documentElement).getPropertyValue('--argo-teal').trim() || '#34C759';
    const textColor = isDark ? '#f1f5f9' : '#1e293b';

    // Gradiente vibrante per la materia
    const fillGradient = ctx.createLinearGradient(0, 0, 0, 200);
    // Gestione sicura del colore (sia hex che rgb) per l'opacità
    const startColor = primaryColor.includes('rgb') ? primaryColor.replace('rgb', 'rgba').replace(')', ', 0.4)') : primaryColor + '66';
    const endColor = secondaryColor.includes('rgb') ? secondaryColor.replace('rgb', 'rgba').replace(')', ', 0)') : secondaryColor + '00';
    
    fillGradient.addColorStop(0, startColor);
    fillGradient.addColorStop(1, endColor);

    subjectChartInstance = new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                borderColor: primaryColor,
                backgroundColor: fillGradient,
                fill: true,
                tension: 0.3,
                borderWidth: 4,
                pointRadius: 6,
                pointBackgroundColor: '#FFFFFF',
                pointBorderColor: primaryColor,
                pointBorderWidth: 3,
                pointHoverRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: { 
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    backgroundColor: primaryColor,
                    titleFont: { family: 'Inter', weight: 'bold' },
                    bodyFont: { family: 'Inter', weight: 'bold' },
                    padding: 12,
                    cornerRadius: 10,
                    displayColors: false,
                    callbacks: {
                        label: (context) => `Voto: ${context.parsed.y}`
                    }
                }
            },
            scales: {
                y: { min: 2, max: 10, ticks: { stepSize: 1, color: textColor }, grid: { display: false } },
                x: { ticks: { color: textColor }, grid: { display: false } }
            }
        },
        plugins: [verticalLinePlugin]
    });
}

function calculateGradeDistribution(period) {
    const gradeCounts = {};
    for (let i = 1; i <= 10; i++) {
        gradeCounts[i] = 0;
    }

    schoolData.forEach(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || [], period);
        fGrades.forEach(g => {
            const val = parseFloat(g.value);
            if (!isNaN(val) && val >= 1 && val <= 10) {
                const roundedGrade = Math.round(val);
                gradeCounts[roundedGrade]++;
            }
        });
    });
    return gradeCounts;
}

function renderGradeDistributionBarChart(gradeCounts) {
    const canvas = document.getElementById('grade-distribution-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (gradeDistributionChartInstance) gradeDistributionChartInstance.destroy();

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#f1f5f9' : '#1e293b';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    const labels = Object.keys(gradeCounts);
    const dataValues = Object.values(gradeCounts);

    const backgroundColors = labels.map(grade => {
        const g = parseInt(grade);
        if (g >= 6) return '#34C759'; // Verde
        if (g >= 5) return '#FF9500'; // Arancio
        return '#FF3B30'; // Rosso
    });

    gradeDistributionChartInstance = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                backgroundColor: backgroundColors,
                borderColor: backgroundColors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: true }
            },
            scales: {
                y: { beginAtZero: true, ticks: { color: textColor, precision: 0 }, grid: { color: gridColor } },
                x: { ticks: { color: textColor }, grid: { display: false } }
            }
        },
        plugins: [verticalLinePlugin] // Manteniamo il plugin della linea verticale anche qui
    });
}

function calculateSingleSubjectGradeDistribution(grades) {
    const gradeCounts = {};
    for (let i = 1; i <= 10; i++) gradeCounts[i] = 0;
    
    grades.forEach(g => {
        const val = parseFloat(g.value);
        if (!isNaN(val) && val >= 1 && val <= 10) {
            const roundedGrade = Math.round(val);
            gradeCounts[roundedGrade]++;
        }
    });
    return gradeCounts;
}

function renderSubjectGradeDistributionBarChart(subId, grades) {
    const canvas = document.getElementById('subject-grade-distribution-chart-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (subjectGradeDistributionChartInstance) subjectGradeDistributionChartInstance.destroy();

    const gradeCounts = calculateSingleSubjectGradeDistribution(grades);
    const labels = Object.keys(gradeCounts);
    const dataValues = Object.values(gradeCounts);

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#f1f5f9' : '#1e293b';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    const backgroundColors = labels.map(grade => {
        const g = parseInt(grade);
        if (g >= 6) return '#34C759'; 
        if (g >= 5) return '#FF9500';
        return '#FF3B30';
    });

    subjectGradeDistributionChartInstance = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                backgroundColor: backgroundColors,
                borderColor: backgroundColors,
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: true }
            },
            scales: {
                y: { 
                    beginAtZero: true, 
                    ticks: { color: textColor, precision: 0 }, 
                    grid: { color: gridColor } 
                },
                x: { ticks: { color: textColor }, grid: { display: false } }
            }
        }
    });
}

function populateSubjectSelects() {
    const ids = ['hw-subject-select', 'rem-subject-select'];
    ids.forEach(id => {
        if (id === 'tt-subject-select') return;
        const sel = document.getElementById(id);
        if(!sel) return;
        sel.innerHTML = schoolData.length ? schoolData.map(s => `<option value="${s.name}">${s.name}</option>`).join('') : '<option value="">Crea prima una materia</option>';
    });
}

function populateTimetableSelects() {
    const sel = document.getElementById('tt-subject-select');
    if(!sel) return;
    sel.innerHTML = schoolData.map(s => `<option value="${s.name}">${s.name}</option>`).join('') + '<option value="Altro">Altro / Libero</option>';
}

function renderAttendancePieChart() {
    const chart = document.getElementById('attendance-pie-chart');
    if(!chart) return;
    
    const totalHoursAbs = attendanceEvents
        .filter(e => e.type === 'Assenza')
        .reduce((sum, e) => sum + (parseFloat(e.hours) || 0), 0);
    
    const maxHours = 206 * 6;
    const perc = ((totalHoursAbs / maxHours) * 100).toFixed(1);
    
    chart.style.setProperty('--p-perc', (100 - perc) + '%');
    if(document.getElementById('total-hours-abs')) document.getElementById('total-hours-abs').innerText = totalHoursAbs;
    const pAbs = document.getElementById('perc-assenze'); if(pAbs) pAbs.innerText = perc;
    const pPre = document.getElementById('perc-presenze'); if(pPre) pPre.innerText = (100-perc).toFixed(1);
}
function renderTargetAnalysis(currentAvg) {
    const hook = document.getElementById('target-analysis-hook');
    if (!hook) return;

    const targetInput = document.getElementById('target-avg-input');
    const targetValue = targetInput ? targetInput.value : "";

    if (!targetValue) {
        hook.innerHTML = '<p class="empty-placeholder" style="padding: 10px 0; margin: 0;">Imposta un obiettivo per vedere l\'analisi.</p>';
        return;
    }

    const target = parseFloat(targetValue);
    if(isNaN(target) || isNaN(currentAvg) || currentAvg === 0) return;
    if(currentAvg >= target) { hook.innerHTML = "✨ <b>Obiettivo raggiunto!</b>"; return; }
    
    let subData = schoolData.filter(s => s.grades.length > 0).map(s => {
        let sum = s.grades.reduce((a,b)=>a+b.value,0);
        return { name: s.name, avg: sum/s.grades.length, count: s.grades.length, sum: sum };
    }).sort((a,b) => a.avg - b.avg);
    
    let html = `<div style="font-weight:700; margin-bottom:5px">Obiettivo ${target}:</div>`;
    subData.slice(0, 2).forEach(s => {
        let needed = (target * (s.count + 1)) - s.sum;
        html += `<div class="target-advice-item"><span>${s.name}</span> <b>${needed > 10 ? 'N.P.' : needed.toFixed(1)}</b></div>`;
    });
    hook.innerHTML = html;
}
function drawAreaChart(bucket, has) {
    const canvas = document.getElementById('main-grades-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Distruggi il grafico precedente se esiste per evitare sovrapposizioni
    if (mainChartInstance) mainChartInstance.destroy();

    if (!has) {
        const parent = canvas.parentElement;
        if(parent) parent.innerHTML = '<canvas id="main-grades-chart"></canvas><div class="empty-placeholder">Nessun dato per il grafico</div>';
        return;
    }

    // Rilevamento colori tema
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--argo-blue-text').trim() || '#007AFF';
    const secondaryColor = getComputedStyle(document.documentElement).getPropertyValue('--argo-teal').trim() || '#34C759';
    const textColor = isDark ? '#f1f5f9' : '#1e293b';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    // Creazione Gradiente Vibrante per il grafico generale
    const fillGradient = ctx.createLinearGradient(0, 0, 0, 250);
    const startColor = primaryColor.includes('rgb') ? primaryColor.replace('rgb', 'rgba').replace(')', ', 0.5)') : primaryColor + '80';
    const endColor = secondaryColor.includes('rgb') ? secondaryColor.replace('rgb', 'rgba').replace(')', ', 0)') : secondaryColor + '00';

    fillGradient.addColorStop(0, startColor);
    fillGradient.addColorStop(1, endColor);
    
    // Default font e stili per Chart.js
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = textColor;

    let activeMonths;
    if (currentPeriod === 'primo') activeMonths = [9, 10, 11, 12, 1];
    else if (currentPeriod === 'secondo') activeMonths = [2, 3, 4, 5];
    else activeMonths = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

    let labelMap = { 9: "SET", 10: "OTT", 11: "NOV", 12: "DIC", 1: "GEN", 2: "FEB", 3: "MAR", 4: "APR", 5: "MAG", 6: "GIU" };
    
    const labels = activeMonths.map(m => labelMap[m]);
    const dataValues = activeMonths.map(m => {
        const vList = bucket[m] || [];
        return vList.length > 0 ? (vList.reduce((a,b)=>a+b, 0) / vList.length).toFixed(2) : null;
    });

    mainChartInstance = new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                borderColor: primaryColor,
                backgroundColor: fillGradient, 
                fill: true,
                tension: 0.4,
                borderWidth: 4,
                pointRadius: 6,
                pointBackgroundColor: '#FFFFFF',
                pointBorderColor: primaryColor,
                pointBorderWidth: 3,
                pointHoverRadius: 8,
                spanGaps: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: { 
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    backgroundColor: primaryColor,
                    titleFont: { family: 'Inter', weight: 'bold' },
                    bodyFont: { family: 'Inter', weight: 'bold' },
                    padding: 12,
                    cornerRadius: 10,
                    displayColors: false,
                    callbacks: {
                        label: (context) => `Media: ${context.parsed.y}`
                    }
                }
            },
            scales: {
                y: {
                    min: 0, max: 10,
                    grid: { color: gridColor },
                    ticks: { color: textColor, stepSize: 2 }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: textColor }
                }
            }
        },
        plugins: [verticalLinePlugin]
    });
}

function launchSubjectModal() {
    editingSubjectId = null;
    document.getElementById('subject-modal-title').innerText = "Nuova Disciplina Scolastica";
    document.getElementById('btn-save-subject').innerText = "Registra Materia";
    document.getElementById('subject-name').value = '';
    openModal('subject-modal');
}

function saveSubject() {
    const name = document.getElementById('subject-name').value.trim();
    const color = document.getElementById('subject-color')?.value || "#59beba";
    if(!name) return showToast("Inserisci il nome della materia", "error");
    
    if (editingSubjectId) {
        const sub = schoolData.find(s => s.id === editingSubjectId);
        if (sub) {
            sub.name = name;
            sub.color = color;
        }
        editingSubjectId = null;
    } else {
        schoolData.push({ id: Date.now(), name, color, grades: [], scrutinio: { primo:{voto:'-', assenze:0}, secondo:{voto:'-', assenze:0} } });
    }

    updateStorage('myDidupDataDesktop', schoolData);
    document.getElementById('subject-name').value = '';
    closeModal('subject-modal');
    showToast("Dati materia salvati!");
}

function launchEditSubjectModal(id) {
    const sub = schoolData.find(s => s.id === id);
    if (!sub) return;

    editingSubjectId = id;
    document.getElementById('subject-modal-title').innerText = "Modifica Disciplina Scolastica";
    document.getElementById('btn-save-subject').innerText = "Aggiorna Materia";
    document.getElementById('subject-name').value = sub.name;
    document.getElementById('subject-color').value = sub.color || "#59beba";
    
    openModal('subject-modal');
}

function generateStudyPlanHTML(items, title) {
    if (items.length === 0) return `<p class="empty-placeholder">Nessun consiglio di studio al momento.</p>`;
    let html = `<h4 style="margin-bottom:10px; font-size:14px; color:var(--argo-blue-text);">${title}</h4>`;
    items.forEach(item => {
        const prioClass = item.priority === 'Alta' ? 'p-high' : 'p-med';
        html += `
            <div class="diario-card" style="margin-bottom:8px; padding:10px;">
                <div class="card-prio-indicator ${prioClass}"></div>
                <div style="flex:1">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span class="subj-tag">${item.name}</span>
                        <span style="font-size:10px; color:#64748b;">${item.hours}</span>
                    </div>
                    <p style="font-size:12px; margin-top:4px; font-weight:500;">${item.reason}</p>
                </div>
            </div>
        `;
    });
    return html;
}

function saveGrade() {
    const isSimulation = document.getElementById('is-simulation-flag')?.value === "true";
    const modal = document.getElementById('grade-modal');
    const isAnnotation = modal.classList.contains('annotation-mode');
    const subId = parseInt(document.getElementById('current-subject-id').value);

    let val;
    if (isAnnotation) {
        val = document.getElementById('grade-annotation-select').value;
    } else {
        val = parseFloat(document.getElementById('grade-value').value);
    }

    const type = document.getElementById('grade-type').value;
    const date = document.getElementById('grade-date').value;
    // Fallback per il mese se l'input non è presente o vuoto
    let month = parseInt(document.getElementById('grade-month')?.value);
    if (isNaN(month) && date) month = new Date(date).getMonth() + 1;

    const weightVal = document.getElementById('grade-weight').value;
    const weight = weightVal === "0" ? 0 : (parseInt(weightVal) || 100);
    const comment = document.getElementById('grade-comment').value.trim();
    const desc = document.getElementById('grade-desc').value.trim() || "Verifica";

    if (isSimulation && !isNaN(parseFloat(val))) {
        simulateSubjectAvg(subId, val);
        closeModal('grade-modal');
        return;
    }

    if (editingGradeId) {
        const sub = schoolData.find(s => s.id === editingSubId);
        const grade = sub.grades.find(g => g.id === editingGradeId);
        Object.assign(grade, { value: val, month, type, date, desc, weight, comment });
        editingGradeId = null; editingSubId = null;
    } else {
        const sub = schoolData.find(s => s.id === subId);
        if(sub) {
            sub.grades.push({ id: Date.now(), value: val, month, type, date, desc, weight, comment });
        }
    }

    updateStorage('myDidupDataDesktop', schoolData);
    closeModal('grade-modal');
    showToast("Voto salvato!");

    if (currentSubjectDetailId === subId) {
        openSubjectDetail(subId);
    }
}

function convertPredictionToOfficial() {
    const val = simulatedValues[currentSubjectDetailId];
    // Reset flag simulazione prima di aprire il modale
    const simFlag = document.getElementById('is-simulation-flag');
    if(simFlag) simFlag.value = "false";
    document.getElementById('grade-modal').classList.remove('simulation-mode');

    if (val === undefined || val === null) return;

    // Apriamo il modale di inserimento voto
    launchGradeModal(currentSubjectDetailId);
    
    // Pre-compiliamo il valore numerico con quello simulato
    const gradeInput = document.getElementById('grade-value');
    if (gradeInput) gradeInput.value = val;

    // Rimuoviamo la simulazione ora che sta diventando ufficiale
    clearSimulationFromDetail();
}

function launchEditGradeModal(subId, gradeId) {
    const sub = schoolData.find(s => s.id === subId);
    const grade = sub.grades.find(g => g.id === gradeId);
    
    editingSubId = subId;
    editingGradeId = gradeId;

    const num = parseFloat(grade.value);
    const modal = document.getElementById('grade-modal');

    if (isNaN(num)) {
        modal.classList.add('annotation-mode');
        modal.classList.remove('simulation-mode');
        document.getElementById('grade-value').style.display = 'none';
        document.getElementById('grade-annotation-select').style.display = 'block';
        document.getElementById('grade-annotation-select').value = grade.value;
        document.getElementById('grade-label').innerText = "Annotazione / Giudizio";
    } else {
        modal.classList.remove('annotation-mode', 'simulation-mode');
        document.getElementById('grade-value').style.display = 'block';
        document.getElementById('grade-annotation-select').style.display = 'none';
        document.getElementById('grade-value').value = grade.value;
        document.getElementById('grade-label').innerText = "Voto Numerico (1 - 10)";
    }
    
    document.getElementById('current-subject-id').value = subId;
    document.getElementById('grade-type').value = grade.type;
    document.getElementById('grade-date').value = grade.date;
    document.getElementById('grade-month').value = grade.month;
    document.getElementById('grade-desc').value = grade.desc;
    document.getElementById('grade-weight').value = grade.weight === 0 ? 0 : (grade.weight || 100);
    document.getElementById('grade-comment').value = grade.comment || "";
    
    openModal('grade-modal');
}

function commitHomework() {
    const title = document.getElementById('hw-title').value.trim();
    const subj = document.getElementById('hw-subject-select')?.value;
    const date = document.getElementById('hw-date').value;
    const prio = document.getElementById('hw-priority').value;
    if(!title || !subj) return showToast("Dati mancanti", "error");
    homeworkTasks.push({ id: Date.now(), title, subject: subj, expiry: date, priority: prio });
    updateStorage('myDidupHomeworkDesktop', homeworkTasks);
    document.getElementById('hw-title').value = '';
    closeModal('homework-modal');
    showToast("Compito salvato!");
}

function commitReminder() {
    const title = document.getElementById('rem-title').value.trim();
    const subj = document.getElementById('rem-subject-select')?.value;
    const date = document.getElementById('rem-date').value;
    const type = document.getElementById('rem-type').value;
    if(!title || !subj) return showToast("Dati mancanti", "error");
    reminderTasks.push({ id: Date.now(), title, subject: subj, date, type });
    updateStorage('myDidupRemindersDesktop', reminderTasks);
    document.getElementById('rem-title').value = '';
    closeModal('reminder-modal');
    showToast("Promemoria aggiunto!");
}

function commitEvent() {
    const title = document.getElementById('event-title').value.trim();
    const date = document.getElementById('event-date').value;
    const cat = document.getElementById('event-category').value;
    
    if(!title) return showToast("Inserisci un oggetto", "error");
    systemEvents.push({ id: Date.now(), title, date, category: cat });
    updateStorage('myDidupEventsDesktop', systemEvents);
    document.getElementById('event-title').value = '';
    closeModal('event-modal');
    showToast("Comunicazione pubblicata!");
}

function commitAttendance() {
    const type = document.getElementById('att-type').value;
    const date = document.getElementById('att-date').value;
    const hours = parseFloat(document.getElementById('att-hours').value) || 0;
    const reason = document.getElementById('att-reason').value.trim();
    attendanceEvents.push({ id: Date.now(), type, date, hours: hours, reason: reason || "Nota non inserita", justified: false });
    updateStorage('myDidupAttendanceDesktop', attendanceEvents);
    document.getElementById('att-reason').value = '';
    document.getElementById('att-hours').value = '';
    closeModal('attendance-modal');
    showToast("Evento appello registrato!");
}

function justifyEvent(id) {
    const e = attendanceEvents.find(x => x.id === id);
    if(e) { e.justified = true; updateStorage('myDidupAttendanceDesktop', attendanceEvents); }
}

function toggleReminder(id) {
    const rem = reminderTasks.find(r => r.id === id);
    if(rem) {
        rem.completed = !rem.completed;
        updateStorage('myDidupRemindersDesktop', reminderTasks);
    }
}

function simulateSubjectAvg(subId, val) {
    const res = document.getElementById(`sim-res-${subId}`);
    if(!val) { 
        delete simulatedValues[subId]; 
        if(res) res.innerText = "--";
        recalculateDesktopSystem(); 
        return; 
    }
    const num = parseFloat(val);
    simulatedValues[subId] = num;
    const sub = schoolData.find(s => s.id === subId);
    const sum = sub.grades.reduce((a,b)=>a+b.value, 0);
    if(res) res.innerText = ((sum + num) / (sub.grades.length + 1)).toFixed(2);
    recalculateDesktopSystem();
    updatePredictionUI(subId);
}

function updatePredictionUI(subId) {
    const sub = schoolData.find(s => s.id === subId);
    if(!sub || !simulatedValues[subId]) return;

    const fGrades = filterGradesByPeriod(sub.grades || []);
    const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
    const newSubAvg = ((weightedSum + simulatedValues[subId]) / (totalWeight + 1)).toFixed(2);

    const infoBox = document.getElementById('prediction-info-box');
    const text = document.getElementById('pred-averages-text');
    if(infoBox && text) {
        infoBox.style.display = 'flex';
        text.innerText = `Simulazione: con un ${simulatedValues[subId]} la media di ${sub.name} diventerebbe ${newSubAvg}`;
    }
}

function saveScrutinioChanges() {
    const id = parseInt(document.getElementById('scrutinio-edit-sub-id').value);
    const v = document.getElementById('scrutinio-input-voto').value;
    const a = document.getElementById('scrutinio-input-assenze').value;
    const sub = schoolData.find(s => s.id === id);
    if(sub) {
        sub.scrutinio[currentScrutinioPeriod] = { voto: v || '-', assenze: a ? parseInt(a) : 0 };
        updateStorage('myDidupDataDesktop', schoolData);
        showToast("Scrutinio aggiornato!");
    }
    closeModal('scrutinio-modal');
}

function deleteSubject(id) { if (confirm("Eliminare la materia e tutti i voti?")) { schoolData = schoolData.filter(s => s.id !== id); updateStorage('myDidupDataDesktop', schoolData); } }

function removeHomework(id) { homeworkTasks = homeworkTasks.filter(x => x.id !== id); updateStorage('myDidupHomeworkDesktop', homeworkTasks); }
function removeReminder(id) { reminderTasks = reminderTasks.filter(x => x.id !== id); updateStorage('myDidupRemindersDesktop', reminderTasks); }
function removeEvent(id) { systemEvents = systemEvents.filter(x => x.id !== id); updateStorage('myDidupEventsDesktop', systemEvents); showToast("Evento eliminato"); }
function removeAttendance(id) { attendanceEvents = attendanceEvents.filter(x => x.id !== id); updateStorage('myDidupAttendanceDesktop', attendanceEvents); }

function deleteGrade(subId, gradeId) { 
    const s = schoolData.find(x => x.id === subId); 
    if(s && confirm("Eliminare il voto?")) { 
        s.grades = s.grades.filter(x => x.id !== gradeId); 
        updateStorage('myDidupDataDesktop', schoolData);
        // Refresh immediato del dettaglio se aperto
        openSubjectDetail(subId);
    } 
}

function toggleAccordion(id) { openAccordionId = (openAccordionId === id) ? null : id; renderSubjectsAccordion(); }
function launchGradeModal(id) { document.getElementById('current-subject-id').value = id; openModal('grade-modal'); }
function launchScrutinioModal(id) { const s = schoolData.find(x => x.id === id); if(s) { document.getElementById('scrutinio-edit-sub-id').value = id; document.getElementById('scrutinio-edit-sub-name').value = s.name; document.getElementById('scrutinio-input-voto').value = s.scrutinio[currentScrutinioPeriod].voto !== '-' ? s.scrutinio[currentScrutinioPeriod].voto : ''; document.getElementById('scrutinio-input-assenze').value = s.scrutinio[currentScrutinioPeriod].assenze; openModal('scrutinio-modal'); } }
function setDiarioView(m) { currentDiarioView = m; document.querySelectorAll('#tab-diario .segment-btn').forEach(b => b.classList.remove('active')); document.getElementById('view-' + m).classList.add('active'); renderDiarioSection(); }
function filterPeriod(p) { currentPeriod = p; document.querySelectorAll('#tab-voti .segment-btn').forEach(b => b.classList.remove('active')); if(document.getElementById('btn-p-' + p)) document.getElementById('btn-p-' + p).classList.add('active'); recalculateDesktopSystem(); }
function switchScrutinioPeriod(p) { currentScrutinioPeriod = p; document.querySelectorAll('.scrutinio-nav-block').forEach(b => b.classList.remove('active')); if(document.getElementById('scrut-menu-' + p)) document.getElementById('scrut-menu-' + p).classList.add('active'); renderScrutinioTable(); }
function downloadPDFReport() {
    if(!window.jspdf) return showToast("Libreria PDF mancante", "error");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const periodName = currentPeriod === 'primo' ? '1° Quadrimestre' : (currentPeriod === 'secondo' ? '2° Quadrimestre' : 'Intero Anno');
    const userName = localStorage.getItem('myDidupUserName') || "STUDENTE";

    // Header Estetico
    doc.setFontSize(22);
    doc.setTextColor(43, 76, 126); // argo-blue-text
    doc.text("VOTI GIORNALIERI", 15, 20);
    doc.setFontSize(10);
    doc.setTextColor(89, 190, 186); // argo-teal
    doc.text("didUP FAMIGLIA • REGISTRO PERSONALE", 15, 26);

    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Studente: ${userName.toUpperCase()}`, 15, 38);
    doc.text(`Periodo: ${periodName}`, 15, 44);
    doc.text(`Data Generazione: ${new Date().toLocaleDateString('it-IT')}`, 140, 44);
    
    doc.setDrawColor(89, 190, 186);
    doc.setLineWidth(0.5);
    doc.line(15, 48, 195, 48);
    
    let y = 60;

    schoolData.forEach(s => {
        const fGrades = filterGradesByPeriod(s.grades || []);
        if (fGrades.length === 0) return;

        // Controllo spazio per header materia prima di stampare
        if (y > 240) { doc.addPage(); y = 20; }

        // Box Header Materia
        doc.setFillColor(241, 245, 249);
        doc.rect(15, y, 180, 10, 'F');
        doc.setFont("helvetica", "bold");
        doc.setTextColor(43, 76, 126);
        doc.setFontSize(12);
        doc.text(s.name.toUpperCase(), 18, y + 7);

        const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
        const avg = totalWeight > 0 ? (weightedSum / totalWeight).toFixed(2) : "--";
        doc.setFontSize(10);
        doc.text(`MEDIA: ${avg}`, 165, y + 7);
        y += 18;

        // Intestazione Tabella Materia
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text("DATA", 18, y);
        doc.text("TIPO", 45, y);
        doc.text("VOTO", 75, y);
        doc.text("DESCRIZIONE / ARGOMENTO", 95, y);
        y += 4;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.1);
        doc.line(15, y, 195, y);
        y += 8;

        // Ordina voti per data decrescente
        fGrades.sort((a,b) => new Date(b.date) - new Date(a.date)).forEach(g => {
            if (y > 275) { doc.addPage(); y = 20; }
            
            doc.setFont("helvetica", "normal");
            doc.setTextColor(50);
            doc.text(new Date(g.date).toLocaleDateString('it-IT'), 18, y);
            doc.text(g.type, 45, y);
            
            const num = parseFloat(g.value);
            if (!isNaN(num)) {
                if (num >= 6) doc.setTextColor(16, 185, 129); // Verde
                else if (num >= 5) doc.setTextColor(245, 158, 11); // Arancio
                else doc.setTextColor(239, 68, 68); // Rosso
            } else if (g.value === '+') {
                doc.setTextColor(16, 185, 129);
            } else if (g.value === '-') {
                doc.setTextColor(239, 68, 68);
            } else {
                doc.setTextColor(100); // Grigio per annotazioni
            }
            
            doc.setFont("helvetica", "bold");
            doc.text(g.value.toString(), 75, y);
            
            doc.setFont("helvetica", "normal");
            doc.setTextColor(100);
            doc.setFontSize(8);
            const desc = g.desc || "Voto registrato";
            doc.text(desc.length > 65 ? desc.substring(0, 62) + "..." : desc, 95, y);
            doc.setFontSize(9);
            
            y += 8;
        });

        y += 12; // Spazio tra una materia e l'altra
    });

    doc.save(`Voti_Giornalieri_${new Date().toISOString().slice(0,10)}.pdf`);
    showToast("Documento PDF generato!");
}

async function handlePDFImport() {
    const fileInput = document.getElementById('pdf-file-input');
    const status = document.getElementById('pdf-import-status');
    const btn = document.getElementById('btn-start-pdf-import');
    const spinner = document.getElementById('pdf-loading-spinner');

    if (!fileInput.files.length) return showToast("Seleziona un file", "error");

    const file = fileInput.files[0];
    btn.disabled = true;
    spinner.style.display = 'inline-block'; // Mostra lo spinner
    status.innerText = "⏳ Lettura file in corso...";
    status.style.color = "var(--argo-blue-text)";

    try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        let fullText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            let lastY;
            let pageText = "";
            
            for (let item of textContent.items) {
                if (lastY !== undefined && Math.abs(item.transform[5] - lastY) > 2) {
                    pageText += "\n";
                }
                pageText += item.str + " ";
                lastY = item.transform[5];
            }
            fullText += pageText + "\n";
        }

        parseAndInjectGrades(fullText);
        
        status.innerText = "✅ Importazione completata con successo!";
        if (currentUser) saveDataToCloud(); // Sincronizza subito i nuovi voti sul cloud
        status.style.color = "#10b981";
        spinner.style.display = 'none'; // Nasconde lo spinner
        setTimeout(() => {
            closeModal('pdf-import-modal');
            btn.disabled = false;
            status.innerText = "";
            fileInput.value = "";
        }, 2000);

    } catch (error) {
        console.error(error);
        status.innerText = "❌ Errore durante l'importazione.";
        status.style.color = "#ef4444";
        spinner.style.display = 'none'; // Nasconde lo spinner in caso di errore
        btn.disabled = false;
    }
}

function parseAndInjectGrades(text) {
    const lines = text.split('\n');
    let importedCount = 0;

    lines.forEach(line => {
        const cleanLine = line.trim();
        if (!cleanLine) return;

        const dateMatches = [...cleanLine.matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)];
        const gradeMatches = [...cleanLine.matchAll(/\b([1-9]([.,]\d{1,2})?|10)\b/g)];

        if (dateMatches.length > 0 && gradeMatches.length > 0) {
            let targetSubject = schoolData.find(s => cleanLine.toUpperCase().includes(s.name.toUpperCase()));

            if (targetSubject) {
                const pairCount = Math.min(dateMatches.length, gradeMatches.length);
                
                for (let i = 0; i < pairCount; i++) {
                    const dMatch = dateMatches[i];
                    const gMatch = gradeMatches[i];

                    const day = dMatch[1];
                    const month = parseInt(dMatch[2]);
                    const year = dMatch[3];
                    const gradeValue = parseFloat(gMatch[1].replace(',', '.'));
                    const dateStr = `${year}-${dMatch[2]}-${day}`;

                    const isDuplicate = targetSubject.grades.some(g => g.date === dateStr && g.value === gradeValue);
                    
                    if (!isDuplicate) {
                        targetSubject.grades.push({
                            id: Date.now() + Math.random(),
                            value: gradeValue,
                            month: month,
                            type: "Importato",
                            date: dateStr,
                            desc: "Voto importato da PDF",
                            weight: 100,
                            comment: ""
                        });
                        importedCount++;
                    }
                }
            }
        }
    });

    if (importedCount > 0) {
        localStorage.setItem('myDidupDataDesktop', JSON.stringify(schoolData));
        recalculateDesktopSystem();
        showToast(`Importati ${importedCount} nuovi voti!`);
    } else {
        showToast("Nessun nuovo voto trovato nel PDF", "error");
    }
}

function exportDatabase() {
    const data = {
        schoolData: JSON.parse(localStorage.getItem('myDidupDataDesktop')) || [],
        homework: JSON.parse(localStorage.getItem('myDidupHomeworkDesktop')) || [],
        reminders: JSON.parse(localStorage.getItem('myDidupRemindersDesktop')) || [],
        events: JSON.parse(localStorage.getItem('myDidupEventsDesktop')) || [],
        attendance: JSON.parse(localStorage.getItem('myDidupAttendanceDesktop')) || [],
        timetable: JSON.parse(localStorage.getItem('myDidupTimetableDesktop')) || {}
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `didup_backup_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Backup creato! Invialo all'iPhone per sincronizzare.");
}

// ========================================================
// NUOVE FUNZIONI PER OBIETTIVI SETTIMANALI
// ========================================================

function getWeeklyStudyPlan() {
    const studyPlan = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalizza la data di oggi

    // 1. Identifica le materie insufficienti (media < 6)
    const insufficientSubjects = schoolData.map(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || []);
        const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
        const avg = totalWeight > 0 ? (weightedSum / totalWeight) : null;
        if (avg !== null && avg < 6) { // Solo materie con media inferiore a 6
            let hours = '1.5h';
            if (avg < 5) hours = '2h+'; // Più ore se la media è molto bassa
            return { name: sub.name, avg: avg.toFixed(2), hours: hours, id: sub.id };
        }
        return null;
    }).filter(Boolean); // Rimuovi le voci nulle

    if (insufficientSubjects.length === 0) {
        return []; // Nessuna materia insufficiente, nessun piano di studio
    }

    // Nomi dei giorni della settimana per visualizzazione
    const daysOfWeekNames = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];

    // Mappa per una ricerca rapida delle materie nell'orario, mappando il nome della materia a un Set di indici del giorno dell'orario (0=Lun, 1=Mar, ..., 5=Sab)
    const timetableSubjectDays = {};
    for (const cellId in schoolTimetable) {
        const [timetableDayIdx, hourIdx] = cellId.split('-').map(Number); // timetableDayIdx è 0-5 (Lun-Sab)
        const subjectName = schoolTimetable[cellId].subject;
        if (!timetableSubjectDays[subjectName]) {
            timetableSubjectDays[subjectName] = new Set();
        }
        timetableSubjectDays[subjectName].add(timetableDayIdx);
    }

    insufficientSubjects.forEach(sub => {
        let recommendedStudyDayName = null;
        let classDayName = null;

        // Itera attraverso i prossimi 7 giorni (partendo da domani) per trovare la prossima lezione per questa materia
        for (let i = 1; i <= 7; i++) { // Inizia da domani (i=1)
            const currentDay = new Date(today);
            currentDay.setDate(today.getDate() + i);
            const currentDayOfWeek = currentDay.getDay(); // 0=Dom, 1=Lun, ..., 6=Sab

            // Converti currentDayOfWeek (0-6) in timetableDayIdx (0-5 per Lun-Sab)
            let timetableDayIdxForCurrentDay = -1;
            if (currentDayOfWeek >= 1 && currentDayOfWeek <= 6) { // Dal Lunedì al Sabato
                timetableDayIdxForCurrentDay = currentDayOfWeek - 1;
            }

            if (timetableDayIdxForCurrentDay !== -1 && timetableSubjectDays[sub.name] && timetableSubjectDays[sub.name].has(timetableDayIdxForCurrentDay)) {
                // Trovata una lezione per questa materia in currentDay
                classDayName = daysOfWeekNames[currentDayOfWeek];

                // Raccomanda di studiare il giorno prima
                const studyDayOfWeek = (currentDayOfWeek === 0) ? 6 : currentDayOfWeek - 1; // Se la lezione è Lunedì (1), studia Domenica (0). Se la lezione è Domenica (0), studia Sabato (6).
                recommendedStudyDayName = daysOfWeekNames[studyDayOfWeek];
                break; // Trovata la prossima lezione, smetti di cercare per questa materia
            }
        }

        if (recommendedStudyDayName) {
            studyPlan.push({
                name: sub.name,
                reason: `Media: ${sub.avg}. Prepara la lezione di ${classDayName}.`,
                priority: sub.avg < 5 ? 'Alta' : 'Media',
                hours: sub.hours,
                studyDay: recommendedStudyDayName
            });
        } else {
            // Se non è stata trovata nessuna lezione nei prossimi 7 giorni, raccomanda di studiare in generale
            studyPlan.push({
                name: sub.name,
                reason: `Media: ${sub.avg}. Nessuna lezione in programma a breve.`,
                priority: sub.avg < 5 ? 'Alta' : 'Media',
                hours: sub.hours,
                studyDay: 'Qualsiasi giorno'
            });
        }
    });

    // Ordina il piano di studio per priorità (Alta per prima)
    return studyPlan.sort((a, b) => (a.priority === 'Alta' ? -1 : 1));
}

function getGeneralStudyRecommendations(lookAheadDays) {
    const subjectsToStudy = [];
    const now = new Date().setHours(0,0,0,0);
    const targetInput = document.getElementById('target-avg-input');
    const target = (targetInput && targetInput.value) ? parseFloat(targetInput.value) : null;

    schoolData.forEach(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || []);
        const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
        const avg = totalWeight > 0 ? (weightedSum / totalWeight) : null;
        
        if (avg !== null) {
            const isSottoSei = avg < 6;
            const isSottoTarget = target !== null && avg < (target - 0.3);

            if (isSottoSei || isSottoTarget) {
                const reason = isSottoSei ? `Sotto il 6 (${avg.toFixed(2)})` : `Sotto target (${avg.toFixed(2)})`;
                const priority = isSottoSei ? 'Alta' : 'Media';
                subjectsToStudy.push({ name: sub.name, reason, priority, hours: '1.5h' });
            }
        }
    });

    reminderTasks.forEach(rem => {
        const remTime = new Date(rem.date).setHours(0,0,0,0);
        const diffDays = Math.ceil((remTime - now) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays <= lookAheadDays) {
            subjectsToStudy.push({ name: rem.subject, reason: `Verifica il ${rem.date}`, priority: 'Alta', hours: '2h+' });
        }
    });
    return subjectsToStudy.sort((a, b) => (a.priority === 'Alta' ? -1 : 1));
}

function commitVacation() {
    const desc = document.getElementById('vac-desc').value.trim();
    const start = document.getElementById('vac-start').value;
    const end = document.getElementById('vac-end').value;
    const editId = document.getElementById('vac-edit-id').value;

    if (!desc || !start || !end) return showToast("Dati mancanti", "error");

    if (editId) {
        const vac = schoolVacations.find(v => v.id == editId);
        if (vac) {
            vac.desc = desc;
            vac.start = start;
            vac.end = end;
            showToast("Periodo vacanza aggiornato!");
        }
    } else {
        schoolVacations.push({ id: Date.now(), desc, start, end });
        showToast("Periodo vacanza aggiunto!");
    }

    updateStorage('myDidupVacationsDesktop', schoolVacations);
    resetVacationForm();
    renderVacationsList();
}

function editVacation(id) {
    const v = schoolVacations.find(vac => vac.id === id);
    if (!v) return;
    document.getElementById('vac-edit-id').value = v.id;
    document.getElementById('vac-desc').value = v.desc;
    document.getElementById('vac-start').value = v.start;
    document.getElementById('vac-end').value = v.end;
    const btn = document.getElementById('btn-commit-vacation');
    if (btn) btn.innerText = "Aggiorna Periodo";
}

function resetVacationForm() {
    document.getElementById('vac-edit-id').value = '';
    document.getElementById('vac-desc').value = '';
    document.getElementById('vac-start').value = '';
    document.getElementById('vac-end').value = '';
    const btn = document.getElementById('btn-commit-vacation');
    if (btn) btn.innerText = "Aggiungi Periodo";
}

function renderVacationsList() {
    const hook = document.getElementById('vacations-list-hook');
    if (!hook) return;
    hook.innerHTML = schoolVacations.map(v => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:var(--argo-body-bg); padding:8px; border-radius:8px; margin-bottom:5px; font-size:12px;">
            <div>
                <div style="font-weight:700;">${v.desc}</div>
                <div style="font-size:10px; color:#64748b;">Dal ${v.start} al ${v.end}</div>
            </div>
            <div style="display:flex; gap:8px;">
                <button class="btn-inline-del" onclick="editVacation(${v.id})" style="color: var(--argo-blue-text)">✏️</button>
                <button class="btn-delete-task" onclick="removeVacation(${v.id})">🗑️</button>
            </div>
        </div>`).join('') || '<p class="empty-placeholder">Nessun periodo inserito.</p>';
}

function removeVacation(id) {
    schoolVacations = schoolVacations.filter(v => v.id !== id);
    updateStorage('myDidupVacationsDesktop', schoolVacations);
    renderVacationsList();
}

function importDatabase(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const d = JSON.parse(e.target.result);
            
            // Aggiorna variabili globali e localStorage
            if(d.schoolData) {
                schoolData = d.schoolData;
                localStorage.setItem(getTredKey('myDidupDataDesktop'), JSON.stringify(schoolData));
            }
            if(d.homework) {
                homeworkTasks = d.homework;
                localStorage.setItem(getTredKey('myDidupHomeworkDesktop'), JSON.stringify(homeworkTasks));
            }
            if(d.reminders) {
                reminderTasks = d.reminders;
                localStorage.setItem(getTredKey('myDidupRemindersDesktop'), JSON.stringify(reminderTasks));
            }
            if(d.events) {
                systemEvents = d.events;
                localStorage.setItem(getTredKey('myDidupEventsDesktop'), JSON.stringify(systemEvents));
            }
            if(d.attendance) {
                attendanceEvents = d.attendance;
                localStorage.setItem(getTredKey('myDidupAttendanceDesktop'), JSON.stringify(attendanceEvents));
            }
            if(d.timetable) {
                schoolTimetable = d.timetable;
                localStorage.setItem(getTredKey('myDidupTimetableDesktop'), JSON.stringify(schoolTimetable));
            }

            // Se l'utente è loggato, forza il salvataggio sul cloud prima del refresh
            if (currentUser) {
                await saveDataToCloud();
            }

            showToast("Dati sincronizzati! Riavvio...", "success");
            setTimeout(() => location.reload(), 1500);
        } catch(err) { showToast("Errore: il file non è valido", "error"); }
    };
    reader.readAsText(file);
}

function resetToDefaultSubjects() {
    if(confirm("Sei sicuro di voler resettare tutti i dati?")) {
        localStorage.clear();
        location.reload();
    }
}

// ========================================================
// FUNZIONI AGGIUNTIVE MANCANTI
// ========================================================

function saveUserSettings() {
    const name = document.getElementById('input-user-name').value.trim();
    const uClass = document.getElementById('input-user-class').value.trim();
    
    // Salva date periodi se presenti
    const t1s = document.getElementById('term1-start')?.value;
    const t1e = document.getElementById('term1-end')?.value;
    const t2e = document.getElementById('term2-end')?.value;

    if (t1s || t1e || t2e) {
        const existing = JSON.parse(localStorage.getItem(getTredKey('myDidupTermDates'))) || {};
        const termSettings = { ...existing, p1_start: t1s || existing.p1_start, p1_end: t1e || existing.p1_end, p2_end: t2e || existing.p2_end };
        localStorage.setItem(getTredKey('myDidupTermDates'), JSON.stringify(termSettings));
    }
    
    if(name) {
        localStorage.setItem('myDidupUserName', name);
        if(document.getElementById('display-name')) document.getElementById('display-name').innerText = name.toUpperCase();
        if(document.getElementById('user-avatar')) document.getElementById('user-avatar').innerText = name.charAt(0).toUpperCase();
    }
    if(uClass) {
        localStorage.setItem('myDidupUserClass', uClass);
        if(document.getElementById('display-class')) document.getElementById('display-class').innerText = uClass;
    }
    
    closeModal('user-settings-modal');
    showToast("Profilo aggiornato!");
}

function clearLocalCache() {
    const btn = document.querySelector('.header-reset-btn');
    if (btn) btn.classList.add('animating');

    // Diamo tempo all'animazione di completarsi prima del dialog bloccante
    setTimeout(() => {
        if(confirm("Vuoi davvero svuotare la cache locale? Questo forzerà la pagina a ricaricarsi e pulirà la memoria del browser temporanea.")) {
            localStorage.clear();
            location.reload();
        } else {
            // Se annulla, rimuoviamo la classe per permettere una nuova animazione al prossimo click
            if (btn) btn.classList.remove('animating');
        }
    }, 550);
}

function openOfficialGrade() {
    if (currentSubjectDetailId) {
        document.getElementById('grade-modal').classList.remove('simulation-mode', 'annotation-mode');
        document.getElementById('grade-value').style.display = 'block';
        document.getElementById('grade-annotation-select').style.display = 'none';
        document.getElementById('grade-label').innerText = "Voto Numerico (1 - 10)";
        document.getElementById('grade-modal-title').innerText = "Registra Valutazione";
        document.getElementById('btn-save-grade').innerText = "Salva nel Registro";
        launchGradeModal(currentSubjectDetailId);
    }
}

function promptPrediction() {
    const modal = document.getElementById('grade-modal');
    modal.classList.add('simulation-mode');
    modal.classList.remove('annotation-mode');
    document.getElementById('grade-value').style.display = 'block';
    document.getElementById('grade-annotation-select').style.display = 'none';
    document.getElementById('grade-label').innerText = "Voto Numerico (1 - 10)";
    document.getElementById('grade-modal-title').innerText = "Simula Valutazione (Previsione)";
    document.getElementById('btn-save-grade').innerText = "Applica ai Calcoli";
    document.getElementById('is-simulation-flag').value = "true";
    document.getElementById('current-subject-id').value = currentSubjectDetailId;
    openModal('grade-modal');
}

function openAnnotationModal() {
    const modal = document.getElementById('grade-modal');
    modal.classList.add('annotation-mode');
    modal.classList.remove('simulation-mode');
    document.getElementById('grade-value').style.display = 'none';
    document.getElementById('grade-annotation-select').style.display = 'block';
    document.getElementById('grade-graphic-display').style.display = 'flex';
    document.getElementById('grade-graphic-display').innerText = '-';
    document.getElementById('grade-graphic-display').className = 'grade-bubble g-red';
    document.getElementById('grade-annotation-select').value = '-';
    document.getElementById('grade-label').innerText = "Annotazione / Giudizio";
    document.getElementById('grade-modal-title').innerText = "Aggiungi Nota o Giudizio";
    document.getElementById('btn-save-grade').innerText = "Salva Nota";
    document.getElementById('is-simulation-flag').value = "false";
    document.getElementById('current-subject-id').value = currentSubjectDetailId;
    openModal('grade-modal');
}

function clearSimulationFromDetail() {
    simulateSubjectAvg(currentSubjectDetailId, null);
    const infoBox = document.getElementById('prediction-info-box');
    if(infoBox) infoBox.style.display = 'none';
    showToast("Simulazione rimossa.");
}
function openMediaCalculationModal() {
    const body = document.getElementById('media-breakdown-body');
    const formulaCont = document.getElementById('media-formula-summary');
    if (!body || !formulaCont) return;

    let rowsHtml = '';
    let sumOfAvgs = 0;
    let subjectCount = 0;
    let chartData = [];

    schoolData.forEach(sub => {
        const fGrades = filterGradesByPeriod(sub.grades || []);
        const isPredicted = simulatedValues[sub.id] !== undefined;
        
        if (fGrades.length > 0 || isPredicted) {
            const { weightedSum, totalWeight } = calculateWeightedMetrics(fGrades);
            let subAvg = totalWeight > 0 ? (weightedSum / totalWeight) : 0;
            
            // Se c'è una simulazione, calcoliamo la media prevista per quella materia
            if (isPredicted) {
                subAvg = (weightedSum + simulatedValues[sub.id]) / (totalWeight + 1);
            }

            if (subAvg > 0) {
                sumOfAvgs += subAvg;
                subjectCount++;

                chartData.push({ name: sub.name, avg: subAvg, isPredicted });

                rowsHtml += `
                    <tr>
                        <td>
                            <div class="bold-text-blue">${sub.name}</div>
                            <span class="breakdown-math">${totalWeight > 0 ? `Σ(voti*peso) / ${totalWeight.toFixed(1)}` : 'Simulazione pura'}</span>
                        </td>
                        <td class="text-center">${fGrades.length}</td>
                        <td class="text-center">
                            <span class="scrutinio-pill-box ${subAvg >= 6 ? 'g-green' : (subAvg >= 5 ? 'g-orange' : 'g-red')}">
                                ${subAvg.toFixed(2)}
                            </span>
                        </td>
                        <td class="text-right">
                            <span class="status-pill ${isPredicted ? 'predicted' : 'actual'}">
                                ${isPredicted ? '📡 Simulato' : '✅ Reale'}
                            </span>
                        </td>
                    </tr>
                `;
            }
        }
    });

    body.innerHTML = rowsHtml || '<tr><td colspan="4" class="text-center">Nessun dato disponibile per il calcolo</td></tr>';
    
    if (subjectCount > 0) {
        const finalAvg = (sumOfAvgs / subjectCount).toFixed(2);
        formulaCont.innerHTML = `
            Media Totale = ${sumOfAvgs.toFixed(2)} (Somma Medie) / ${subjectCount} (Materie) = <span style="font-size: 18px; color: var(--argo-teal);">${finalAvg}</span>
        `;
        renderMediaBarChart(chartData);
    } else {
        formulaCont.innerHTML = "Dati insufficienti per generare la media.";
        const barCont = document.getElementById('media-bars-container');
        if (barCont) barCont.innerHTML = '';
    }
    openModal('media-calculation-modal');
}

function renderMediaBarChart(data) {
    const container = document.getElementById('media-bars-container');
    if (!container) return;
    
    // Ordiniamo le materie dalla media più alta alla più bassa per il grafico
    const sorted = [...data].sort((a, b) => b.avg - a.avg);
    
    let html = '<div class="bar-chart-wrapper">';
    sorted.forEach(item => {
        const color = item.avg >= 6 ? "#10b981" : (item.avg >= 5 ? "#f59e0b" : "#ef4444");
        const width = (item.avg / 10) * 100;
        
        html += `
            <div class="bar-row">
                <div class="bar-label" title="${item.name}">${item.name}</div>
                <div class="bar-track">
                    <div class="bar-target-line" style="left: 60%;"></div> <!-- Linea della sufficienza -->
                    <div class="bar-fill" style="width: ${width}%; background-color: ${color}; ${item.isPredicted ? 'opacity: 0.7; border: 1px dashed #fff;' : ''}"></div>
                </div>
                <div class="bar-value">${item.avg.toFixed(2)}</div>
            </div>
        `;
    });
    html += '</div>';
    
    container.innerHTML = `<h4 style="font-size:11px; color:#64748b; margin-bottom:12px; text-transform:uppercase;">Confronto Medie Materie</h4>` + html;
}

// Registrazione Service Worker per funzionalità App
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('Service Worker registrato!', reg))
            .catch(err => console.log('Errore SW:', err));
    });
}