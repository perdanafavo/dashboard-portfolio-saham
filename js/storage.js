// =========================================================================
// Portfolio NAV Tracker — WIB Timezone, localStorage, Backup Crypto & Cloud Sync
// Native ES Module (relative imports only for GitHub Pages & Vercel)
// =========================================================================

import {
  STORAGE_KEY,
  TEMPLATE_REV_KEY,
  TEMPLATE_REV,
  EMITEN_PALETTE,
  getInitialTemplateData,
  mergeWithDefaults
} from "./state.js";

export function getEmitenColorFromHoldings(ticker, holdings = []) {
  const idx = Array.isArray(holdings) ? holdings.findIndex((h) => h.ticker === ticker) : -1;
  if (idx >= 0) return EMITEN_PALETTE[idx % EMITEN_PALETTE.length];
  let hash = 0;
  const sym = String(ticker || "");
  for (let i = 0; i < sym.length; i++) hash = sym.charCodeAt(i) + ((hash << 5) - hash);
  return EMITEN_PALETTE[Math.abs(hash) % EMITEN_PALETTE.length];
}

// =========================================================================
// TIMEZONE (WIB) & PRICE FRESHNESS HELPERS
// =========================================================================

export function getJakartaTimeInfo() {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    weekday: "short"
  }).format(now);

  const [yr, mo] = dateStr.split("-").map(Number);
  const [hr, min] = timeStr.split(":").map(Number);
  const isWeekend = weekday === "Sat" || weekday === "Sun";
  const isAfterMarketClose = isWeekend || hr > 16 || (hr === 16 && min >= 15);

  return {
    dateStr,
    timeStr,
    year: yr,
    monthIndex: Math.max(0, Math.min(11, (mo || 1) - 1)),
    isWeekend,
    isAfterMarketClose
  };
}

export function getTodayISO() {
  return getJakartaTimeInfo().dateStr;
}

export function getLatestTradingDateWIB() {
  const d = new Date();
  for (let i = 0; i < 7; i++) {
    const probe = new Date(d.getTime() - i * 86400000);
    const wd = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }).format(probe);
    if (wd !== "Sat" && wd !== "Sun") {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(probe);
    }
  }
  return getTodayISO();
}

export function getPriceFreshnessInfo(h) {
  const cur = Number(h.currentPrice) || 0;
  const prev = Number(h.prevClose) || 0;
  const changePct = prev > 0 ? ((cur - prev) / prev) * 100 : null;
  const latestSession = getLatestTradingDateWIB();

  if (h.priceSource === "SYNC") {
    const isFresh = h.marketDateWIB === latestSession || h.priceUpdatedDateWIB === getTodayISO();
    const dateTag = h.marketDateLabel || h.priceUpdatedDateWIB || "Bursa";
    return {
      status: isFresh ? "VERIFIED_SYNC" : "STALE_SYNC",
      label: `Real ${dateTag}`,
      tooltip: `Harga terverifikasi dari bursa (${dateTag})`,
      changePct
    };
  }
  if (h.priceSource === "MANUAL" || h.priceSource === "TRX") {
    return {
      status: "MANUAL",
      label: h.priceSource === "TRX" ? "Harga Trx" : `Manual ${h.priceUpdatedDateWIB || ""}`,
      tooltip: "Harga diperbarui manual / dari transaksi terakhir",
      changePct: null
    };
  }
  return {
    status: "UNVERIFIED",
    label: "Belum Sync Real",
    tooltip: "Klik Sync Harga & IHSG untuk memverifikasi harga penutupan bursa",
    changePct: null
  };
}

// =========================================================================
// LOCAL STORAGE & OPTIONAL FIREBASE CLOUD SYNC
// =========================================================================

export function loadInitialState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const merged = mergeWithDefaults(JSON.parse(saved), getTodayISO());
      if (localStorage.getItem(TEMPLATE_REV_KEY) !== TEMPLATE_REV) {
        localStorage.setItem(TEMPLATE_REV_KEY, TEMPLATE_REV);
      }
      return merged;
    }
    const fresh = getInitialTemplateData();
    localStorage.setItem(TEMPLATE_REV_KEY, TEMPLATE_REV);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  } catch (e) {
    console.warn("Gagal membaca localStorage:", e);
  }
  return getInitialTemplateData();
}

export function saveStateToLocalStorage(portfolioState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolioState));
    return true;
  } catch (e) {
    console.warn("Gagal menyimpan ke localStorage:", e);
    return false;
  }
}

export function createCloudSyncController({ getState, setState, onRemoteUpdate, onConnected }) {
  let isCloudConnected = false;
  let cloudUserId = "local-browser";
  let db = null;
  let cloudDocRef = null;
  let setDocFn = null;

  async function save() {
    if (!isCloudConnected || !cloudDocRef || !setDocFn) return;
    try {
      await setDocFn(
        cloudDocRef,
        { payload: JSON.stringify(getState()), updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (e) {
      console.warn("Gagal sinkronisasi ke cloud:", e);
    }
  }

  async function init() {
    try {
      const firebaseConfig = globalThis.__firebase_config;
      if (typeof firebaseConfig === "undefined" || !firebaseConfig) return;
      const cfg = typeof firebaseConfig === "string" ? JSON.parse(firebaseConfig) : firebaseConfig;
      const [
        { initializeApp },
        { getAuth, signInAnonymously, signInWithCustomToken },
        { getFirestore, doc, setDoc, onSnapshot }
      ] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js")
      ]);
      setDocFn = setDoc;
      const app = initializeApp(cfg);
      const auth = getAuth(app);
      const initialAuthToken = globalThis.__initial_auth_token;
      if (typeof initialAuthToken !== "undefined" && initialAuthToken) {
        await signInWithCustomToken(auth, initialAuthToken);
      } else {
        await signInAnonymously(auth);
      }
      cloudUserId = auth.currentUser?.uid || "anonymous";
      db = getFirestore(app);
      const appId = typeof globalThis.__app_id !== "undefined" ? globalThis.__app_id : "portfolio-nav-tracker";
      cloudDocRef = doc(db, "artifacts", appId, "users", cloudUserId, "portfolio", "state");
      isCloudConnected = true;

      if (typeof onConnected === "function") {
        onConnected({ userId: cloudUserId });
      }

      onSnapshot(cloudDocRef, (snap) => {
        if (snap.exists() && snap.data()?.payload) {
          const incoming = mergeWithDefaults(snap.data(), getTodayISO());
          if (JSON.stringify(incoming) !== JSON.stringify(getState())) {
            setState(incoming);
            saveStateToLocalStorage(incoming);
            if (typeof onRemoteUpdate === "function") onRemoteUpdate(incoming);
          }
        }
      });
    } catch (e) {
      console.info("Berjalan dalam mode penyimpanan lokal browser.");
    }
  }

  return {
    init,
    save,
    isConnected: () => isCloudConnected,
    getUserId: () => cloudUserId
  };
}

// =========================================================================
// BACKUP REMINDER (>30 HARI) & WEB CRYPTO API (PBKDF2 + AES-256-GCM)
// =========================================================================

const LAST_BACKUP_KEY = "portfolio_nav_last_backup_at";
const BACKUP_REMINDER_DAYS = 30;

export function recordBackupTimestamp() {
  try {
    const nowIso = new Date().toISOString();
    localStorage.setItem(LAST_BACKUP_KEY, nowIso);
    return nowIso;
  } catch {
    return null;
  }
}

export function getBackupReminderStatus() {
  try {
    const raw = localStorage.getItem(LAST_BACKUP_KEY);
    if (!raw) {
      return {
        isDue: true,
        daysSince: null,
        lastBackupAt: null,
        label: "Belum pernah backup JSON (>30 hari)"
      };
    }
    const ts = new Date(raw).getTime();
    if (!Number.isFinite(ts)) {
      return { isDue: true, daysSince: null, lastBackupAt: null, label: "Belum pernah backup JSON" };
    }
    const daysSince = Math.floor((Date.now() - ts) / 86400000);
    return {
      isDue: daysSince >= BACKUP_REMINDER_DAYS,
      daysSince,
      lastBackupAt: raw,
      label:
        daysSince >= BACKUP_REMINDER_DAYS
          ? `Backup terakhir ${daysSince} hari lalu — disarankan Export JSON`
          : `Backup terakhir ${daysSince === 0 ? "hari ini" : `${daysSince} hari lalu`}`
    };
  } catch {
    return { isDue: false, daysSince: 0, lastBackupAt: null, label: "" };
  }
}

function bytesToBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.byteLength; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(String(b64 || "").trim());
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesGcmKey(password, saltBytes, iterations = 100000) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptBackupPayload(stateObj, password) {
  if (!password || String(password).length < 4) {
    throw new Error("Password enkripsi minimal 4 karakter.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 100000;
  const key = await deriveAesGcmKey(password, salt, iterations);
  const encodedPlain = new TextEncoder().encode(JSON.stringify(stateObj));
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encodedPlain);

  return {
    app: "portfolio-nav-tracker",
    encrypted: true,
    kdf: "PBKDF2-SHA256",
    cipher: "AES-256-GCM",
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(cipherBuf),
    exportedAt: new Date().toISOString()
  };
}

export async function decryptBackupPayload(envelope, password) {
  if (!envelope || envelope.encrypted !== true || !envelope.ciphertext || !envelope.salt || !envelope.iv) {
    throw new Error("Format file enkripsi tidak valid.");
  }
  if (!password) {
    throw new Error("File backup ini terenkripsi. Masukkan password dekripsi terlebih dahulu.");
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);
  const iterations = Math.min(500000, Math.max(10000, Number(envelope.iterations) || 100000));
  const key = await deriveAesGcmKey(password, salt, iterations);

  try {
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipherBytes);
    const plainText = new TextDecoder().decode(plainBuf);
    return JSON.parse(plainText);
  } catch {
    throw new Error("Password salah atau data terenkripsi rusak.");
  }
}
