// ================= KONFIGURASI =================
const AUTH_USER = "petugas";
const AUTH_PASS = "dermaga123";

const BOATS = [
    "Berkah Dua Putra",
    "Berkah Nur Anisah",
    "Berkah Tiga Saudara",
    "Berkah Doa Ibu",
    "Sb Kubarca",
    "Transs Sendawar",
    "Berkah Tiga Dara",
    "Berkah Bersaudara 02"
];

const BASE_TOPIC = "dermaga_mahakam/ticketing_sistem/";
const BASE_KEY = "speedboat_data_";
const HISTORY_KEY = "history_data_";
const MAX_SEATS = 28;
const PUBLIC_SCREENS = ['screen-home', 'screen-info', 'screen-about'];

const clientId = 'loket_' + Math.random().toString(16).substr(2, 8);
const client = mqtt.connect('wss://broker.emqx.io:8084/mqtt', { clientId: clientId });

let currentBoat = BOATS[0];
let seatsData = {};
let publicBoat = BOATS[0];
let publicSeatsData = {};
let historyData = [];
let currentlySelectedSeat = null;
let currentlySelectedSpeed = "";

// ================= TOAST NOTIFICATION =================
let toastTimer;
function showToast(msg, type = "") {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.className = "show " + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ""; }, 2600);
}

// ================= PERPINDAHAN HALAMAN PUBLIK (HOME, INFO, ABOUT) =================
function switchPublicPage(screenId) {
    showScreen(screenId);
    document.querySelectorAll('#publicHeader .lp-nav-btn[data-screen]').forEach(btn => {
        btn.classList.toggle('active-nav', btn.getAttribute('data-screen') === screenId);
    });
}

// ================= NAVIGASI LAYAR SPA + LOADING =================
function navigateWithLoading(id, label = "Memuat halaman...") {
    const loader = document.getElementById('pageLoader');
    const loaderText = document.getElementById('pageLoaderText');
    if (loaderText) loaderText.textContent = label;
    loader.classList.add('show');

    setTimeout(() => {
        showScreen(id);
        loader.classList.remove('show');
    }, 320);
}

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) {
        // Trigger ulang animasi lembut
        void target.offsetWidth;
        target.classList.add('active');
    }

    // Tampilkan header publik hanya di HOME, INFORMASI, ABOUT
    const pubHeader = document.getElementById('publicHeader');
    if (pubHeader) {
        pubHeader.classList.toggle('hidden', !PUBLIC_SCREENS.includes(id));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
}

function goHomeWithLoading() {
    switchPublicPage('screen-home');
}

function goToSeatMap() {
    const selectEl = document.getElementById('publicBoatSelect');
    if (selectEl.options.length === 0) {
        BOATS.forEach(boat => {
            const opt = document.createElement('option');
            opt.value = boat;
            opt.textContent = boat + " (Samarinda → Melak)";
            selectEl.appendChild(opt);
        });
    }
    switchPublicBoat(selectEl.value || BOATS[0]);
    navigateWithLoading('screen-public-seats', 'Memuat Denah Kursi...');
}

function switchPublicBoat(boatName) {
    if (publicBoat) client.unsubscribe(BASE_TOPIC + 'state/' + publicBoat);
    publicBoat = boatName;
    publicSeatsData = JSON.parse(localStorage.getItem(BASE_KEY + publicBoat) || "{}");
    renderPublicSeats();
    client.subscribe(BASE_TOPIC + 'state/' + publicBoat);
}

function renderPublicSeats() {
    let occupied = 0;
    const g = document.getElementById("publicSeatsGrid");
    g.innerHTML = "";

    const createReadOnlySeat = (i) => {
        const d = document.createElement("div");
        const sData = publicSeatsData[i];
        d.style.cursor = "default";
        if (sData && sData.status === "boarded") {
            d.className = "seat used";
            d.textContent = "✓ " + i;
            occupied++;
        } else if (sData && sData.status === "booked") {
            d.className = "seat booked";
            d.textContent = "• " + i;
            occupied++;
        } else {
            d.className = "seat";
            d.textContent = i;
        }
        return d;
    };

    const seat1 = createReadOnlySeat(1);
    seat1.style.gridColumn = "span 3";
    g.appendChild(seat1);

    const motoris = document.createElement("div");
    motoris.className = "seat motoris";
    motoris.style.gridColumn = "span 3";
    motoris.textContent = "Motoris";
    g.appendChild(motoris);

    for (let i = 2; i <= MAX_SEATS; i++) {
        const seatEl = createReadOnlySeat(i);
        seatEl.style.gridColumn = i <= 7 ? "span 3" : "span 2";
        g.appendChild(seatEl);
    }

    document.getElementById("publicAvailCount").textContent = (MAX_SEATS - occupied);
}

function toggleLpDrawer(force) {
    const overlay = document.getElementById('lpDrawerOverlay');
    if (typeof force === 'boolean') overlay.classList.toggle('open', force);
    else overlay.classList.toggle('open');
}

function togglePassword() {
    const pw = document.getElementById('password');
    pw.type = pw.type === 'password' ? 'text' : 'password';
}

document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value;
    const remember = document.getElementById('rememberMe').checked;
    const err = document.getElementById('loginError');

    if (u === AUTH_USER && p === AUTH_PASS) {
        err.style.display = 'none';
        sessionStorage.setItem('loggedIn', '1');
        if (remember) localStorage.setItem('loggedIn', '1');
        else localStorage.removeItem('loggedIn');
        renderBoatList();
        navigateWithLoading('screen-boats', 'Memuat daftar speedboat...');
        showToast("Berhasil masuk sebagai petugas", "success");
    } else {
        err.style.display = 'block';
    }
});

function logout() {
    sessionStorage.removeItem('loggedIn');
    localStorage.removeItem('loggedIn');
    goHomeWithLoading();
    showToast("Anda telah keluar");
}

function renderBoatList() {
    const container = document.getElementById('boatListContainer');
    container.innerHTML = '';
    BOATS.forEach(boat => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'boat-item';
        btn.innerHTML = `
            <div>
                <div class="boat-item-name">${escapeHtml(boat)}</div>
                <div class="boat-item-sub">Samarinda → Melak • 28 Kursi</div>
            </div>
            <span class="boat-arrow">→</span>
        `;
        btn.onclick = () => {
            switchBoat(boat);
            document.getElementById('opsBoatName').textContent = boat;
            navigateWithLoading('screen-ops', 'Memuat Operasional ' + boat + '...');
        };
        container.appendChild(btn);
    });
}

// ================= AUDIO FEEDBACK =================
function playAudioBeep(type) {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        if (type === 'success') {
            osc.frequency.setValueAtTime(880, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.15);
        } else {
            osc.frequency.setValueAtTime(220, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.35);
        }
    } catch (e) {}
}

// ================= KONEKSI MQTT =================
client.on('connect', () => {
    const statusEl = document.getElementById('db-status');
    const pubStatusEl = document.getElementById('public-db-status');
    statusEl.innerHTML = '<span class="status-dot"></span> ONLINE';
    statusEl.className = "status-pill online";
    pubStatusEl.innerHTML = '<span class="status-dot"></span> ONLINE';
    pubStatusEl.className = "status-pill online";

    client.subscribe(BASE_TOPIC + 'logs');
    client.subscribe(BASE_TOPIC + 'scan_iot');
    switchBoat(currentBoat);
    client.subscribe(BASE_TOPIC + 'state/' + publicBoat);
});

client.on('offline', () => {
    const statusEl = document.getElementById('db-status');
    const pubStatusEl = document.getElementById('public-db-status');
    statusEl.innerHTML = '<span class="status-dot"></span> OFFLINE';
    statusEl.className = "status-pill";
    pubStatusEl.innerHTML = '<span class="status-dot"></span> OFFLINE';
    pubStatusEl.className = "status-pill";
});

client.on('message', (topic, message) => {
    const payload = message.toString();

    if (topic === BASE_TOPIC + 'scan_iot') {
        const iotBadge = document.getElementById('iotStatusBadge');
        const iotText = document.getElementById('iotStatusText');
        const iotDot = document.getElementById('iotDot');
        iotBadge.textContent = "Terhubung";
        iotBadge.className = "iot-badge connected";
        if (iotDot) iotDot.className = "iot-indicator-circle online";
        iotText.textContent = "Aktivitas terakhir dari ESP32 + GM66 pada " + new Date().toLocaleTimeString('id-ID');
        checkTicket(payload, "Scanner IoT (ESP32 + GM66)");
        return;
    }

    if (topic === BASE_TOPIC + 'state/' + currentBoat) {
        seatsData = JSON.parse(payload);
        localStorage.setItem(BASE_KEY + currentBoat, payload);
        render();
    }

    if (topic === BASE_TOPIC + 'state/' + publicBoat) {
        publicSeatsData = JSON.parse(payload);
        localStorage.setItem(BASE_KEY + publicBoat, payload);
        renderPublicSeats();
    }

    if (topic === BASE_TOPIC + 'history/' + currentBoat) {
        historyData = JSON.parse(payload);
        localStorage.setItem(HISTORY_KEY + currentBoat, payload);
        renderHistoryUI();
    }

    if (topic === BASE_TOPIC + 'logs') {
        renderLog(JSON.parse(payload));
    }
});

function broadcastState() {
    const payload = JSON.stringify(seatsData);
    client.publish(BASE_TOPIC + 'state/' + currentBoat, payload, { retain: true });
    localStorage.setItem(BASE_KEY + currentBoat, payload);
}

function pushLog(pesan, metode, tipe) {
    const log = {
        waktu: new Date().toLocaleTimeString('id-ID'),
        pesan: pesan,
        metode: metode,
        tipe: tipe
    };
    client.publish(BASE_TOPIC + 'logs', JSON.stringify(log));
}

function renderLog(log) {
    const container = document.getElementById("liveLogs");
    if (container.innerHTML.includes("Menunggu aktivitas")) container.innerHTML = "";
    const color = log.tipe === 'success' ? '#34d399' : (log.tipe === 'error' ? '#f87171' : '#38bdf8');
    const logHtml = `
        <div class="log-item">
            <span style="color:#64748b;">[${log.waktu}]</span>
            <span style="color:${color}; font-weight:600;">${escapeHtml(log.pesan)}</span><br>
            <span style="color:#cbd5e1; font-size:11px;">Perangkat: <b style="color:#fbbf24;">${escapeHtml(log.metode)}</b></span>
        </div>`;
    container.innerHTML = logHtml + container.innerHTML;
}

function switchBoat(boatName) {
    if (currentBoat) {
        client.unsubscribe(BASE_TOPIC + 'state/' + currentBoat);
        client.unsubscribe(BASE_TOPIC + 'history/' + currentBoat);
    }
    currentBoat = boatName;
    seatsData = JSON.parse(localStorage.getItem(BASE_KEY + currentBoat) || "{}");
    historyData = JSON.parse(localStorage.getItem(HISTORY_KEY + currentBoat) || "[]");
    render();
    renderHistoryUI();

    client.subscribe(BASE_TOPIC + 'state/' + currentBoat);
    client.subscribe(BASE_TOPIC + 'history/' + currentBoat);
}

// ================= DENAH KURSI OPERASIONAL =================
function render() {
    let boardedCount = 0;
    const g = document.getElementById("seats");
    g.innerHTML = "";

    const createSeat = (i) => {
        const d = document.createElement("div");
        const sData = seatsData[i];
        if (sData && sData.status === "boarded") {
            d.className = "seat used";
            d.textContent = "✓ " + i;
            boardedCount++;
        } else if (sData && sData.status === "booked") {
            d.className = "seat booked";
            d.textContent = "• " + i;
        } else {
            d.className = "seat";
            d.textContent = i;
        }
        d.onclick = () => toggleSeat(i);
        return d;
    };

    const seat1 = createSeat(1);
    seat1.style.gridColumn = "span 3";
    g.appendChild(seat1);

    const motoris = document.createElement("div");
    motoris.className = "seat motoris";
    motoris.style.gridColumn = "span 3";
    motoris.textContent = "Motoris";
    g.appendChild(motoris);

    for (let i = 2; i <= MAX_SEATS; i++) {
        const seatEl = createSeat(i);
        seatEl.style.gridColumn = i <= 7 ? "span 3" : "span 2";
        g.appendChild(seatEl);
    }

    document.getElementById("count").textContent = `${boardedCount} / ${MAX_SEATS}`;
    document.getElementById("progressFill").style.width = `${Math.round((boardedCount / MAX_SEATS) * 100)}%`;
}

function renderHistoryUI() {
    const container = document.getElementById("historyList");
    if (historyData.length === 0) {
        container.innerHTML = '<p class="small" style="margin:0 0 12px;">Belum ada riwayat keberangkatan.</p>';
        return;
    }
    let html = '<table class="history-table"><tr><th>Waktu</th><th>Total Penumpang</th></tr>';
    for (let i = historyData.length - 1; i >= 0; i--) {
        html += `<tr><td>${historyData[i].waktu}</td><td><b>${historyData[i].jumlah}</b> Orang</td></tr>`;
    }
    html += '</table>';
    container.innerHTML = html;
}

function clearHistory() {
    if (confirm("Yakin hapus riwayat " + currentBoat + "?")) {
        historyData = [];
        client.publish(BASE_TOPIC + 'history/' + currentBoat, JSON.stringify(historyData), { retain: true });
        localStorage.removeItem(HISTORY_KEY + currentBoat);
        renderHistoryUI();
        showToast("Riwayat keberangkatan dihapus");
    }
}

// ================= EXPORT EXCEL PER 1 HARI =================
document.addEventListener("DOMContentLoaded", () => {
    const dateInput = document.getElementById("exportDate");
    if (dateInput) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        dateInput.value = `${yyyy}-${mm}-${dd}`;
    }
});

function isSameDay(waktuStr, selectedDate) {
    if (!selectedDate) return true;
    const [y, m, d] = selectedDate.split('-').map(Number);
    const parts = waktuStr.split(/[,\s]+/)[0].split(/[\/\-]/).map(Number);
    if (parts.length === 3) {
        return parts[0] === d && parts[1] === m && parts[2] === y;
    }
    return waktuStr.includes(`${d}/${m}/${y}`);
}

function exportDailyExcel() {
    const dateInput = document.getElementById("exportDate").value;
    if (!dateInput) {
        showToast("Pilih tanggal terlebih dahulu", "error");
        return;
    }

    const filtered = historyData.filter(item => isSameDay(item.waktu, dateInput));
    if (filtered.length === 0) {
        showToast("Tidak ada data keberangkatan di tanggal tersebut", "error");
        return;
    }

    const rows = filtered.map((item, idx) => ({
        "No": idx + 1,
        "Nama Speedboat": currentBoat,
        "Rute": "Samarinda - Melak",
        "Waktu Keberangkatan": item.waktu,
        "Total Penumpang": item.jumlah
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 20 }, { wch: 22 }, { wch: 16 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Riwayat Harian");

    const fileName = `Riwayat_${currentBoat.replace(/\s+/g, '_')}_${dateInput}.xlsx`;
    XLSX.writeFile(wb, fileName);
    showToast(`Berhasil export ${filtered.length} data`, "success");
}

function toggleSeat(seatNumber) {
    const sData = seatsData[seatNumber];
    if (!sData) {
        seatsData[seatNumber] = { status: "booked", speed: currentBoat };
        broadcastState();
        pushLog(`Tiket Kursi ${seatNumber} (${currentBoat}) dibuat.`, "Loket Tiket", "info");
        showPrintModal(seatNumber, currentBoat);
        showToast(`Tiket Kursi ${seatNumber} dibuat`, "success");
    } else {
        showPrintModal(seatNumber, sData.speed);
    }
}

function showPrintModal(seat, speed) {
    currentlySelectedSeat = seat;
    currentlySelectedSpeed = speed;
    document.getElementById("p-speed").textContent = speed;
    document.getElementById("p-seat").textContent = seat;

    const qrText = "SPEEDBOAT-" + speed + "|KURSI-" + seat;
    const qrContainer = document.getElementById("p-qrcode");
    qrContainer.innerHTML = "";

    new QRCode(qrContainer, {
        text: qrText,
        width: 110,
        height: 110,
        colorDark: "#082f35",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H
    });

    document.getElementById("printModal").style.display = "flex";
}

function cancelSelectedSeat() {
    if (currentlySelectedSeat && seatsData[currentlySelectedSeat]) {
        if (confirm("Batalkan tiket kursi " + currentlySelectedSeat + "?")) {
            delete seatsData[currentlySelectedSeat];
            broadcastState();
            pushLog(`Tiket Kursi ${currentlySelectedSeat} dibatalkan.`, "Loket Tiket", "info");
            closePrint();
            showToast(`Tiket Kursi ${currentlySelectedSeat} dibatalkan`);
        }
    }
}

function closePrint() { document.getElementById("printModal").style.display = "none"; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m])); }

function downloadTicket() {
    const printArea = document.getElementById("printArea");
    setTimeout(() => {
        html2canvas(printArea, { scale: 1.5, backgroundColor: "#ffffff", logging: false }).then(canvas => {
            const link = document.createElement('a');
            link.download = 'Tiket_' + currentlySelectedSpeed.replace(/\s+/g, '_') + '_Kursi_' + currentlySelectedSeat + '.jpg';
            link.href = canvas.toDataURL("image/jpeg", 0.85);
            link.click();
            showToast("Tiket berhasil disimpan", "success");
        });
    }, 100);
}

function copyTicketText() {
    const qrText = "SPEEDBOAT-" + currentlySelectedSpeed + "|KURSI-" + currentlySelectedSeat;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(qrText).then(() => showToast("Kode tiket tersalin: " + qrText, "success"));
    } else {
        const t = document.createElement("input");
        t.value = qrText;
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        document.body.removeChild(t);
        showToast("Kode tiket tersalin", "success");
    }
}

function resetData() {
    if (confirm("Berangkatkan Speedboat " + currentBoat + "?\nData penumpang akan direset dan disimpan ke riwayat.")) {
        const boardedCount = Object.values(seatsData).filter(s => s.status === 'boarded').length;
        if (Object.keys(seatsData).length > 0 || boardedCount > 0) {
            historyData.push({ waktu: new Date().toLocaleString('id-ID'), jumlah: boardedCount });
            client.publish(BASE_TOPIC + 'history/' + currentBoat, JSON.stringify(historyData), { retain: true });
            localStorage.setItem(HISTORY_KEY + currentBoat, JSON.stringify(historyData));
        }
        seatsData = {};
        broadcastState();
        pushLog(`Speedboat ${currentBoat} telah diberangkatkan!`, "Sistem Pusat", "info");
        document.getElementById("result").innerHTML = '<strong>Status pengecekan</strong><br><span id="cameraStatus" class="small">Arahkan kamera atau scanner ke kode QR tiket.</span>';
        showToast(`${currentBoat} diberangkatkan & direset`, "success");
    }
}

// ================= VALIDASI TIKET =================
function checkTicket(text, sumberAlat) {
    const p = text.trim().split("|");
    const seatMatch = text.match(/KURSI-(\d+)/i);
    const seat = seatMatch ? parseInt(seatMatch[1]) : NaN;
    const speedName = p[0] ? p[0].replace("SPEEDBOAT-", "") : "Tidak diketahui";

    if (!seatMatch || isNaN(seat) || seat < 1 || seat > MAX_SEATS) {
        playAudioBeep('error');
        document.getElementById("result").innerHTML = '<span class="warn">QR Code Tidak Dikenali.</span>';
        pushLog(`Gagal: QR Code tidak valid (${text}).`, sumberAlat, "error");
        showToast("QR Code tidak valid", "error");
        return;
    }

    let targetData = seatsData;
    if (speedName !== currentBoat) {
        targetData = JSON.parse(localStorage.getItem(BASE_KEY + speedName) || "{}");
    }

    const sData = targetData[seat];
    if (sData && sData.status === "boarded") {
        playAudioBeep('error');
        document.getElementById("result").innerHTML = `<span class="warn">TIKET TELAH DIGUNAKAN!</span><br>Speed: ${escapeHtml(speedName)}<br>Kursi: <b>${seat}</b>`;
        pushLog(`DITOLAK: Kursi ${seat} (${speedName}) sudah di dalam kapal!`, sumberAlat, "error");
        showToast(`Kursi ${seat} sudah check-in`, "error");
        return;
    }

    playAudioBeep('success');
    targetData[seat] = { status: "boarded", speed: speedName };
    document.getElementById("result").innerHTML = `<span class="ok">TIKET BERHASIL DIPERIKSA</span><br>Speed: <b>${escapeHtml(speedName)}</b> | Kursi: <b>${seat}</b>`;
    pushLog(`BERHASIL: Kursi ${seat} (${speedName}) telah boarding.`, sumberAlat, "success");
    showToast(`Check-in berhasil: Kursi ${seat}`, "success");

    if (speedName === currentBoat) {
        seatsData = targetData;
        broadcastState();
        render();
    } else {
        localStorage.setItem(BASE_KEY + speedName, JSON.stringify(targetData));
        client.publish(BASE_TOPIC + 'state/' + speedName, JSON.stringify(targetData), { retain: true });
    }
}

// ================= BARCODE USB =================
let barcodeBuffer = "";
let barcodeTimeout;
document.addEventListener("keydown", function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === "Enter") {
        if (barcodeBuffer !== "") {
            checkTicket(barcodeBuffer, "Scanner Barcode USB");
            barcodeBuffer = "";
        }
    } else {
        if (e.key.length === 1) barcodeBuffer += e.key;
        clearTimeout(barcodeTimeout);
        barcodeTimeout = setTimeout(() => { barcodeBuffer = ""; }, 150);
    }
});

// ================= KAMERA & UPLOAD QR =================
let html5QrCode;
let isScanning = false;
function initQrCodeObj() { if (!html5QrCode) html5QrCode = new Html5Qrcode("reader"); }

document.getElementById("fileScan").addEventListener("change", function(e) {
    if (e.target.files.length === 0) return;
    const file = e.target.files[0];
    initQrCodeObj();
    html5QrCode.scanFile(file, true).then(decodedText => {
        checkTicket(decodedText, "Upload Gambar/File");
        e.target.value = "";
    }).catch(() => {
        playAudioBeep('error');
        showToast("QR Code tidak jelas / tidak ditemukan", "error");
        e.target.value = "";
    });
});

function toggleCamera() {
    const button = document.getElementById("startCamera");
    if (isScanning && html5QrCode) {
        html5QrCode.stop().then(() => {
            isScanning = false;
            button.textContent = "Mulai kamera HP";
        }).catch(() => {});
        return;
    }

    initQrCodeObj();
    Html5Qrcode.getCameras().then(devices => {
        if (devices && devices.length) {
            let cameraId = devices[0].id;
            const backCamera = devices.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('rear') || d.label.toLowerCase().includes('environment'));
            if (backCamera) cameraId = backCamera.id;

            html5QrCode.start(
                cameraId,
                { fps: 10, qrbox: { width: 220, height: 220 } },
                (decodedText) => checkTicket(decodedText, "Kamera Lensa HP"),
                () => {}
            ).then(() => {
                isScanning = true;
                button.textContent = "Hentikan kamera";
            }).catch(() => showToast("Akses kamera ditolak", "error"));
        } else {
            showToast("Kamera tidak terdeteksi", "error");
        }
    }).catch(() => showToast("Akses kamera diblokir browser", "error"));
}

document.getElementById("startCamera").addEventListener("click", toggleCamera);

// ================= COPYRIGHT OTOMATIS DI SETIAP HALAMAN =================
document.querySelectorAll('#screen-public-seats .app-shell, #screen-boats .app-shell-wide, #screen-ops .app-shell-wide').forEach(shell => {
    const cr = document.createElement('p');
    cr.className = 'global-copyright';
    cr.textContent = '© Uswatun Hasanah 2027. All rights reserved.';
    shell.appendChild(cr);
});

// ================= INISIALISASI AWAL =================
renderBoatList();
render();
renderHistoryUI();