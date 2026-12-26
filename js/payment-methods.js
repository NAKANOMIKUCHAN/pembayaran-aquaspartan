/**
 * Aqua Spartan Swimming Club - Payment Methods & Official Accounts Catalog
 * Centralized national banks, sharia banks, digital banks, e-wallets, QRIS, and account helpers.
 */

const PAYMENT_METHOD_GROUPS = [
  {
    id: "cash",
    groupLabel: "💵 Tunai / Kasir",
    items: [
      {
        value: "Tunai",
        inputLabel: "Tunai / Cash",
        filterLabel: "Tunai / Cash",
        providerKey: "Tunai",
        providerLabel: "Tunai / Cash",
        category: "cash",
        accountSelectable: false
      }
    ]
  },
  {
    id: "bank",
    groupLabel: "🏦 Bank Nasional",
    items: [
      { value: "Transfer Bank BCA", inputLabel: "Bank BCA", filterLabel: "Transfer Bank BCA", providerKey: "BCA", providerLabel: "Bank BCA", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Mandiri", inputLabel: "Bank Mandiri", filterLabel: "Transfer Bank Mandiri", providerKey: "Mandiri", providerLabel: "Bank Mandiri", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BRI", inputLabel: "Bank BRI", filterLabel: "Transfer Bank BRI", providerKey: "BRI", providerLabel: "Bank BRI", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BNI", inputLabel: "Bank BNI", filterLabel: "Transfer Bank BNI", providerKey: "BNI", providerLabel: "Bank BNI", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BTN", inputLabel: "Bank BTN", filterLabel: "Transfer Bank BTN", providerKey: "BTN", providerLabel: "Bank BTN", category: "bank", accountSelectable: true },
      { value: "Transfer Bank CIMB Niaga", inputLabel: "Bank CIMB Niaga", filterLabel: "Transfer Bank CIMB Niaga", providerKey: "CIMB Niaga", providerLabel: "Bank CIMB Niaga", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Danamon", inputLabel: "Bank Danamon", filterLabel: "Transfer Bank Danamon", providerKey: "Danamon", providerLabel: "Bank Danamon", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Permata", inputLabel: "PermataBank", filterLabel: "Transfer Bank Permata", providerKey: "Permata", providerLabel: "PermataBank", category: "bank", accountSelectable: true },
      { value: "Transfer Bank OCBC", inputLabel: "Bank OCBC", filterLabel: "Transfer Bank OCBC", providerKey: "OCBC", providerLabel: "Bank OCBC", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Panin", inputLabel: "PaninBank", filterLabel: "Transfer Bank Panin", providerKey: "Panin", providerLabel: "PaninBank", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Maybank", inputLabel: "Maybank Indonesia", filterLabel: "Transfer Bank Maybank", providerKey: "Maybank", providerLabel: "Maybank Indonesia", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Mega", inputLabel: "Bank Mega", filterLabel: "Transfer Bank Mega", providerKey: "Mega", providerLabel: "Bank Mega", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Sinarmas", inputLabel: "Bank Sinarmas", filterLabel: "Transfer Bank Sinarmas", providerKey: "Sinarmas", providerLabel: "Bank Sinarmas", category: "bank", accountSelectable: true },
      { value: "Transfer Bank KB Bukopin", inputLabel: "KB Bank (Bukopin)", filterLabel: "Transfer Bank KB Bukopin", providerKey: "KB Bukopin", providerLabel: "KB Bank (Bukopin)", category: "bank", accountSelectable: true },
      { value: "Transfer Bank UOB", inputLabel: "UOB Indonesia", filterLabel: "Transfer Bank UOB", providerKey: "UOB", providerLabel: "UOB Indonesia", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BTPN / SMBC", inputLabel: "Bank BTPN / SMBC Indonesia", filterLabel: "Transfer Bank BTPN / SMBC", providerKey: "BTPN / SMBC", providerLabel: "Bank BTPN / SMBC", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BJB", inputLabel: "Bank BJB", filterLabel: "Transfer Bank BJB", providerKey: "BJB", providerLabel: "Bank BJB", category: "bank", accountSelectable: true },
      { value: "Transfer Bank DKI", inputLabel: "Bank DKI", filterLabel: "Transfer Bank DKI", providerKey: "DKI", providerLabel: "Bank DKI", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Jateng", inputLabel: "Bank Jateng", filterLabel: "Transfer Bank Jateng", providerKey: "Jateng", providerLabel: "Bank Jateng", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Jatim", inputLabel: "Bank Jatim", filterLabel: "Transfer Bank Jatim", providerKey: "Jatim", providerLabel: "Bank Jatim", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Sumut", inputLabel: "Bank Sumut", filterLabel: "Transfer Bank Sumut", providerKey: "Sumut", providerLabel: "Bank Sumut", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Nagari", inputLabel: "Bank Nagari", filterLabel: "Transfer Bank Nagari", providerKey: "Nagari", providerLabel: "Bank Nagari", category: "bank", accountSelectable: true },
      { value: "Transfer Bank BPD Bali", inputLabel: "Bank BPD Bali", filterLabel: "Transfer Bank BPD Bali", providerKey: "BPD Bali", providerLabel: "Bank BPD Bali", category: "bank", accountSelectable: true },
      { value: "Transfer Bank Sulselbar", inputLabel: "Bank Sulselbar", filterLabel: "Transfer Bank Sulselbar", providerKey: "Sulselbar", providerLabel: "Bank Sulselbar", category: "bank", accountSelectable: true }
    ]
  },
  {
    id: "syariah",
    groupLabel: "🕌 Bank Syariah Nasional",
    items: [
      { value: "Transfer Bank BSI", inputLabel: "BSI (Bank Syariah Indonesia)", filterLabel: "Transfer Bank BSI", providerKey: "BSI", providerLabel: "BSI (Bank Syariah Indonesia)", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank Muamalat", inputLabel: "Bank Muamalat", filterLabel: "Transfer Bank Muamalat", providerKey: "Muamalat", providerLabel: "Bank Muamalat", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank BCA Syariah", inputLabel: "BCA Syariah", filterLabel: "Transfer Bank BCA Syariah", providerKey: "BCA Syariah", providerLabel: "BCA Syariah", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank Mega Syariah", inputLabel: "Bank Mega Syariah", filterLabel: "Transfer Bank Mega Syariah", providerKey: "Mega Syariah", providerLabel: "Bank Mega Syariah", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank Panin Dubai Syariah", inputLabel: "Panin Dubai Syariah", filterLabel: "Transfer Bank Panin Dubai Syariah", providerKey: "Panin Dubai Syariah", providerLabel: "Panin Dubai Syariah", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank Aladin Syariah", inputLabel: "Bank Aladin Syariah", filterLabel: "Transfer Bank Aladin Syariah", providerKey: "Aladin Syariah", providerLabel: "Bank Aladin Syariah", category: "syariah", accountSelectable: true },
      { value: "Transfer Bank Aceh Syariah", inputLabel: "Bank Aceh Syariah", filterLabel: "Transfer Bank Aceh Syariah", providerKey: "Aceh Syariah", providerLabel: "Bank Aceh Syariah", category: "syariah", accountSelectable: true }
    ]
  },
  {
    id: "digital",
    groupLabel: "📱 Bank Digital Nasional",
    items: [
      { value: "Transfer Bank Jago", inputLabel: "Bank Jago", filterLabel: "Transfer Bank Jago", providerKey: "Bank Jago", providerLabel: "Bank Jago", category: "digital", accountSelectable: true },
      { value: "Transfer Bank Jago Syariah", inputLabel: "Bank Jago Syariah", filterLabel: "Transfer Bank Jago Syariah", providerKey: "Bank Jago Syariah", providerLabel: "Bank Jago Syariah", category: "digital", accountSelectable: true },
      { value: "Transfer SeaBank", inputLabel: "SeaBank", filterLabel: "Transfer SeaBank", providerKey: "SeaBank", providerLabel: "SeaBank", category: "digital", accountSelectable: true },
      { value: "Transfer blu by BCA Digital", inputLabel: "blu by BCA Digital", filterLabel: "Transfer blu by BCA Digital", providerKey: "blu", providerLabel: "blu by BCA Digital", category: "digital", accountSelectable: true },
      { value: "Transfer Jenius (BTPN)", inputLabel: "Jenius (SMBC / BTPN)", filterLabel: "Transfer Jenius (BTPN)", providerKey: "Jenius", providerLabel: "Jenius (SMBC / BTPN)", category: "digital", accountSelectable: true },
      { value: "Transfer Bank Neo Commerce (BNC)", inputLabel: "Bank Neo Commerce (BNC)", filterLabel: "Transfer Bank Neo Commerce (BNC)", providerKey: "BNC", providerLabel: "Bank Neo Commerce (BNC)", category: "digital", accountSelectable: true },
      { value: "Transfer Allo Bank", inputLabel: "Allo Bank", filterLabel: "Transfer Allo Bank", providerKey: "Allo Bank", providerLabel: "Allo Bank", category: "digital", accountSelectable: true },
      { value: "Transfer Superbank", inputLabel: "Superbank", filterLabel: "Transfer Superbank", providerKey: "Superbank", providerLabel: "Superbank", category: "digital", accountSelectable: true },
      { value: "Transfer Krom Bank", inputLabel: "Krom Bank", filterLabel: "Transfer Krom Bank", providerKey: "Krom Bank", providerLabel: "Krom Bank", category: "digital", accountSelectable: true },
      { value: "Transfer LINE Bank", inputLabel: "LINE Bank (Hana)", filterLabel: "Transfer LINE Bank", providerKey: "LINE Bank", providerLabel: "LINE Bank (Hana)", category: "digital", accountSelectable: true },
      { value: "Transfer Bank Saqu", inputLabel: "Bank Saqu", filterLabel: "Transfer Bank Saqu", providerKey: "Bank Saqu", providerLabel: "Bank Saqu", category: "digital", accountSelectable: true },
      { value: "Transfer Hibank", inputLabel: "Hibank", filterLabel: "Transfer Hibank", providerKey: "Hibank", providerLabel: "Hibank", category: "digital", accountSelectable: true }
    ]
  },
  {
    id: "ewallet",
    groupLabel: "📲 E-Wallet & QRIS",
    items: [
      { value: "QRIS", inputLabel: "QRIS (Semua Bank & E-Wallet)", filterLabel: "QRIS", providerKey: "QRIS", providerLabel: "QRIS", category: "qris", accountSelectable: true },
      { value: "E-Wallet GoPay", inputLabel: "GoPay", filterLabel: "E-Wallet GoPay", providerKey: "GoPay", providerLabel: "GoPay", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet OVO", inputLabel: "OVO", filterLabel: "E-Wallet OVO", providerKey: "OVO", providerLabel: "OVO", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet DANA", inputLabel: "DANA", filterLabel: "E-Wallet DANA", providerKey: "DANA", providerLabel: "DANA", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet ShopeePay", inputLabel: "ShopeePay", filterLabel: "E-Wallet ShopeePay", providerKey: "ShopeePay", providerLabel: "ShopeePay", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet LinkAja", inputLabel: "LinkAja", filterLabel: "E-Wallet LinkAja", providerKey: "LinkAja", providerLabel: "LinkAja", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet AstraPay", inputLabel: "AstraPay", filterLabel: "E-Wallet AstraPay", providerKey: "AstraPay", providerLabel: "AstraPay", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet Sakuku", inputLabel: "Sakuku", filterLabel: "E-Wallet Sakuku", providerKey: "Sakuku", providerLabel: "Sakuku", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet i.saku", inputLabel: "i.saku", filterLabel: "E-Wallet i.saku", providerKey: "i.saku", providerLabel: "i.saku", category: "ewallet", accountSelectable: true },
      { value: "E-Wallet DOKU", inputLabel: "DOKU", filterLabel: "E-Wallet DOKU", providerKey: "DOKU", providerLabel: "DOKU", category: "ewallet", accountSelectable: true }
    ]
  },
  {
    id: "other",
    groupLabel: "✏️ Lainnya",
    items: [
      { value: "Transfer Bank Lainnya", inputLabel: "Transfer Bank Lainnya", filterLabel: "Transfer Bank Lainnya", providerKey: "Bank Lainnya", providerLabel: "Bank Lainnya", category: "bank", accountSelectable: false },
      { value: "E-Wallet Lainnya", inputLabel: "E-Wallet Lainnya", filterLabel: "E-Wallet Lainnya", providerKey: "E-Wallet Lainnya", providerLabel: "E-Wallet Lainnya", category: "ewallet", accountSelectable: false }
    ]
  }
];

const QUICK_ACCOUNT_PRESETS = [
  { providerKey: "BCA", label: "+ BCA" },
  { providerKey: "Mandiri", label: "+ Mandiri" },
  { providerKey: "BRI", label: "+ BRI" },
  { providerKey: "BNI", label: "+ BNI" },
  { providerKey: "BSI", label: "+ BSI" },
  { providerKey: "CIMB Niaga", label: "+ CIMB Niaga" },
  { providerKey: "Permata", label: "+ Permata" },
  { providerKey: "Danamon", label: "+ Danamon" },
  { providerKey: "Bank Jago", label: "+ Bank Jago" },
  { providerKey: "SeaBank", label: "+ SeaBank" },
  { providerKey: "blu", label: "+ blu BCA" },
  { providerKey: "BNC", label: "+ Bank Neo" },
  { providerKey: "GoPay", label: "+ GoPay" },
  { providerKey: "OVO", label: "+ OVO" },
  { providerKey: "DANA", label: "+ DANA" },
  { providerKey: "ShopeePay", label: "+ ShopeePay" },
  { providerKey: "LinkAja", label: "+ LinkAja" }
];

const PAYMENT_CATEGORY_STYLES = {
  cash: { icon: "💵", badgeClass: "pay-badge-cash" },
  bank: { icon: "🏦", badgeClass: "pay-badge-bank" },
  syariah: { icon: "🕌", badgeClass: "pay-badge-syariah" },
  digital: { icon: "📱", badgeClass: "pay-badge-digital" },
  ewallet: { icon: "📲", badgeClass: "pay-badge-ewallet" },
  qris: { icon: "📷", badgeClass: "pay-badge-qris" }
};

const ALL_PAYMENT_METHOD_ITEMS = PAYMENT_METHOD_GROUPS.flatMap(g => g.items);
const PAYMENT_METHOD_BY_VALUE = new Map(ALL_PAYMENT_METHOD_ITEMS.map(item => [item.value, item]));
const PAYMENT_PROVIDER_BY_KEY = new Map(
  ALL_PAYMENT_METHOD_ITEMS
    .filter(item => item.accountSelectable)
    .map(item => [item.providerKey, item])
);

function escapePayMethodHtml(str) {
  return String(str === null || str === undefined ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inferPaymentCategory(methodStr) {
  const s = String(methodStr || "").trim().toLowerCase();
  if (!s || /\btunai\b|\bcash\b/.test(s)) return "cash";
  if (/\bqris\b/.test(s)) return "qris";
  if (/e-?wallet|gopay|ovo|dana|shopeepay|linkaja|astrapay|sakuku|i\.?saku|doku|dompet\s*digital/.test(s)) return "ewallet";
  if (/jago|seabank|\bblu\b|jenius|neo\s*commerce|\bbnc\b|allo\s*bank|superbank|krom\s*bank|line\s*bank|saqu|hibank/.test(s)) return "digital";
  if (/syariah|\bbsi\b|muamalat|aladin/.test(s)) return "syariah";
  return "bank";
}

function getPaymentMethodMeta(methodStr) {
  const raw = String(methodStr || "").trim() || "Tunai";
  const exact = PAYMENT_METHOD_BY_VALUE.get(raw);
  if (exact) {
    const style = PAYMENT_CATEGORY_STYLES[exact.category] || PAYMENT_CATEGORY_STYLES.bank;
    return {
      value: exact.value,
      label: exact.filterLabel,
      category: exact.category,
      icon: style.icon,
      badgeClass: style.badgeClass,
      providerKey: exact.providerKey,
      providerLabel: exact.providerLabel
    };
  }

  const category = inferPaymentCategory(raw);
  const style = PAYMENT_CATEGORY_STYLES[category] || PAYMENT_CATEGORY_STYLES.bank;
  return {
    value: raw,
    label: raw,
    category,
    icon: style.icon,
    badgeClass: style.badgeClass,
    providerKey: raw,
    providerLabel: raw
  };
}

function getAccountProviderMeta(providerKey, customLabel = "") {
  const key = String(providerKey || "").trim();
  const matched = PAYMENT_PROVIDER_BY_KEY.get(key);
  if (matched) {
    const style = PAYMENT_CATEGORY_STYLES[matched.category] || PAYMENT_CATEGORY_STYLES.bank;
    return {
      providerKey: matched.providerKey,
      providerLabel: matched.providerLabel,
      category: matched.category,
      icon: style.icon
    };
  }
  const label = String(customLabel || (key && key !== "__custom__" ? key : "") || "Bank / E-Wallet").trim();
  const category = inferPaymentCategory(label);
  const style = PAYMENT_CATEGORY_STYLES[category] || PAYMENT_CATEGORY_STYLES.bank;
  return {
    providerKey: "__custom__",
    providerLabel: label,
    category,
    icon: style.icon
  };
}

function matchesPaymentMethodFilter(paymentMethod, filterValue) {
  const filter = String(filterValue || "all");
  if (filter === "all") return true;

  const actual = String(paymentMethod || "Tunai").trim() || "Tunai";
  const meta = getPaymentMethodMeta(actual);

  if (filter === "group:bank") {
    return meta.category === "bank" || meta.category === "syariah" || meta.category === "digital";
  }
  if (filter === "group:national") {
    return meta.category === "bank" || meta.category === "syariah";
  }
  if (filter === "group:digital") {
    return meta.category === "digital";
  }
  if (filter === "group:ewallet") {
    return meta.category === "ewallet" || meta.category === "qris";
  }
  return actual === filter;
}

function parseLegacyBankAccountString(rawStr) {
  const trimmed = String(rawStr || "").trim();
  if (!trimmed) return { accountNumber: "", accountName: "" };
  const match = /^(.*?)\s+(?:a\.?\s*n\.?|a\/n)\s+(.+)$/i.exec(trimmed);
  if (match) {
    return {
      accountNumber: match[1].trim(),
      accountName: match[2].trim()
    };
  }
  return { accountNumber: trimmed, accountName: "" };
}

function formatBankAccountDetail(accountNumber, accountName) {
  const num = String(accountNumber || "").trim();
  const name = String(accountName || "").trim();
  if (!num) return "";
  return name ? `${num} a.n ${name}` : num;
}

function createPaymentAccountRecord(input = {}, idx = 0) {
  const providerKey = String(input.providerKey || "BCA").trim();
  const meta = getAccountProviderMeta(providerKey, input.providerLabel || "");
  const resolvedLabel = meta.providerKey === "__custom__"
    ? (String(input.providerLabel || meta.providerLabel).trim() || meta.providerLabel)
    : meta.providerLabel;
  return {
    id: String(input.id || `acc_${idx}_${meta.providerKey.replace(/[^a-z0-9]/gi, "").toLowerCase()}`),
    providerKey: meta.providerKey,
    providerLabel: resolvedLabel,
    category: (input.category && PAYMENT_CATEGORY_STYLES[input.category]) ? input.category : meta.category,
    accountNumber: String(input.accountNumber || "").trim(),
    accountName: String(input.accountName || "").trim(),
    active: input.active !== false
  };
}

function normalizePaymentAccountsList(rawAccounts) {
  let list = [];
  if (Array.isArray(rawAccounts)) {
    list = rawAccounts;
  } else if (rawAccounts && typeof rawAccounts === "object") {
    list = Object.keys(rawAccounts)
      .sort((a, b) => Number(a) - Number(b))
      .map(k => rawAccounts[k]);
  }
  return list
    .filter(item => item && typeof item === "object")
    .map((item, idx) => createPaymentAccountRecord(item, idx));
}

function syncLegacyBankFieldsFromAccounts(settingsObj) {
  if (!settingsObj || typeof settingsObj !== "object") return settingsObj;
  const accounts = Array.isArray(settingsObj.paymentAccounts) ? settingsObj.paymentAccounts : [];
  const pickLegacyValue = (providerKey) => {
    const activeMatch = accounts.find(a => a && a.providerKey === providerKey && a.active !== false && a.accountNumber);
    const anyMatch = activeMatch || accounts.find(a => a && a.providerKey === providerKey && a.accountNumber);
    return anyMatch ? formatBankAccountDetail(anyMatch.accountNumber, anyMatch.accountName) : "";
  };

  settingsObj.bankBCA = pickLegacyValue("BCA");
  settingsObj.bankMandiri = pickLegacyValue("Mandiri");
  settingsObj.bankBRI = pickLegacyValue("BRI");
  return settingsObj;
}

function normalizeClubSettingsPaymentAccounts(settingsObj) {
  if (!settingsObj || typeof settingsObj !== "object") return settingsObj;

  const hasExplicitVersion = Number(settingsObj.paymentAccountsVersion) >= 1;
  const hasExplicitList = settingsObj.paymentAccounts !== undefined && settingsObj.paymentAccounts !== null;

  if (hasExplicitList || hasExplicitVersion) {
    settingsObj.paymentAccounts = normalizePaymentAccountsList(settingsObj.paymentAccounts);
    settingsObj.paymentAccountsVersion = 1;
    syncLegacyBankFieldsFromAccounts(settingsObj);
    return settingsObj;
  }

  // Migrate legacy 3-bank fields cleanly on first load
  const migrated = [];
  const legacyPairs = [
    ["BCA", settingsObj.bankBCA],
    ["Mandiri", settingsObj.bankMandiri],
    ["BRI", settingsObj.bankBRI]
  ];
  legacyPairs.forEach(([providerKey, rawVal], idx) => {
    const parsed = parseLegacyBankAccountString(rawVal);
    if (parsed.accountNumber) {
      migrated.push(createPaymentAccountRecord({
        id: `acc_legacy_${providerKey.toLowerCase()}`,
        providerKey,
        accountNumber: parsed.accountNumber,
        accountName: parsed.accountName,
        active: true
      }, idx));
    }
  });

  settingsObj.paymentAccounts = migrated;
  settingsObj.paymentAccountsVersion = 1;
  syncLegacyBankFieldsFromAccounts(settingsObj);
  return settingsObj;
}

function getClubPaymentAccounts(settingsObj) {
  if (!settingsObj || typeof settingsObj !== "object") return [];
  if (Array.isArray(settingsObj.paymentAccounts) || Number(settingsObj.paymentAccountsVersion) >= 1) {
    return normalizePaymentAccountsList(settingsObj.paymentAccounts);
  }
  const clone = Object.assign({}, settingsObj);
  normalizeClubSettingsPaymentAccounts(clone);
  return clone.paymentAccounts || [];
}

function formatOfficialPaymentChannelsText(settingsObj) {
  const s = settingsObj || {};
  const accounts = getClubPaymentAccounts(s).filter(a => a.active !== false && a.accountNumber);

  const bankAccounts = accounts.filter(a => a.category === "bank" || a.category === "syariah" || a.category === "digital");
  const ewalletAccounts = accounts.filter(a => a.category === "ewallet");
  const qrisAccounts = accounts.filter(a => a.category === "qris");

  const formatLine = (acc) => {
    const namePart = acc.accountName ? ` (a.n. ${acc.accountName})` : "";
    return `• ${acc.providerLabel}: *${acc.accountNumber}*${namePart}`;
  };

  const sections = [];
  if (bankAccounts.length > 0) {
    const header = (ewalletAccounts.length > 0 || qrisAccounts.length > 0) ? "*Transfer Bank:*\n" : "";
    sections.push(header + bankAccounts.map(formatLine).join("\n"));
  }
  if (ewalletAccounts.length > 0) {
    sections.push("*E-Wallet / Dompet Digital:*\n" + ewalletAccounts.map(formatLine).join("\n"));
  }

  const qrisLines = qrisAccounts.map(formatLine);
  if (s.qrisInfo && String(s.qrisInfo).trim()) {
    qrisLines.push(`• ${String(s.qrisInfo).trim()}`);
  }
  if (qrisLines.length > 0) {
    const header = (bankAccounts.length > 0 || ewalletAccounts.length > 0) ? "*QRIS / Info Pembayaran:*\n" : "";
    sections.push(header + qrisLines.join("\n"));
  }

  if (sections.length === 0) {
    return "• Hubungi admin klub untuk informasi rekening bank / e-wallet resmi.";
  }

  return sections.join("\n\n");
}

function findConfiguredAccountsForMethod(methodValue, settingsObj) {
  const s = settingsObj || {};
  const meta = getPaymentMethodMeta(methodValue);
  const accounts = getClubPaymentAccounts(s).filter(a => a.active !== false && a.accountNumber);

  if (meta.category === "cash") return { accounts: [], note: "" };

  const matched = accounts.filter(acc => {
    if (acc.providerKey && acc.providerKey !== "__custom__" && meta.providerKey) {
      return acc.providerKey.toLowerCase() === meta.providerKey.toLowerCase();
    }
    const labelLow = String(acc.providerLabel || "").trim().toLowerCase();
    const methodLow = String(meta.value || "").trim().toLowerCase();
    return Boolean(
      labelLow &&
      (methodLow === labelLow || methodLow === `transfer ${labelLow}` || methodLow === `e-wallet ${labelLow}`)
    );
  });

  const note = (meta.category === "qris" && s.qrisInfo) ? String(s.qrisInfo).trim() : "";
  return { accounts: matched, note };
}

function renderPaymentMethodSelectOptions(selectEl, options = {}) {
  if (!selectEl) return;
  const {
    includeAll = false,
    allLabel = "Semua Metode Bayar",
    includeGroupFilters = false,
    includeCustom = false,
    extraMethods = []
  } = options;

  const prevVal = selectEl.value;
  const chunks = [];

  if (includeAll) {
    chunks.push(`<option value="all">${escapePayMethodHtml(allLabel)}</option>`);
  }
  if (includeGroupFilters) {
    chunks.push(
      `<optgroup label="⚡ Filter Kategori">`,
      `<option value="group:bank">🏦 Semua Transfer Bank (Nasional, Syariah &amp; Digital)</option>`,
      `<option value="group:digital">📱 Semua Bank Digital (Jago, SeaBank, blu, dll)</option>`,
      `<option value="group:ewallet">📲 Semua E-Wallet &amp; QRIS</option>`,
      `</optgroup>`
    );
  }

  PAYMENT_METHOD_GROUPS.forEach(group => {
    if (group.id === "cash") {
      group.items.forEach(item => {
        const lbl = includeAll ? item.filterLabel : item.inputLabel;
        chunks.push(`<option value="${escapePayMethodHtml(item.value)}">${escapePayMethodHtml(lbl)}</option>`);
      });
      return;
    }

    const optItems = group.items.map(item => {
      const lbl = includeAll ? item.filterLabel : item.inputLabel;
      return `<option value="${escapePayMethodHtml(item.value)}">${escapePayMethodHtml(lbl)}</option>`;
    });

    if (group.id === "other" && includeCustom) {
      optItems.push(`<option value="__custom__">✏️ Tulis Nama Bank / E-Wallet Lain...</option>`);
    }

    chunks.push(`<optgroup label="${escapePayMethodHtml(group.groupLabel)}">${optItems.join("")}</optgroup>`);
  });

  const unknownExtras = [];
  const seen = new Set(ALL_PAYMENT_METHOD_ITEMS.map(i => i.value));
  (Array.isArray(extraMethods) ? extraMethods : []).forEach(raw => {
    const clean = String(raw || "").trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      unknownExtras.push(clean);
    }
  });

  if (unknownExtras.length > 0) {
    chunks.push(
      `<optgroup label="📝 Metode Lainnya Tersimpan">`,
      unknownExtras.map(val => `<option value="${escapePayMethodHtml(val)}">${escapePayMethodHtml(val)}</option>`).join(""),
      `</optgroup>`
    );
  }

  selectEl.innerHTML = chunks.join("");
  if (prevVal && Array.from(selectEl.options).some(o => o.value === prevVal)) {
    selectEl.value = prevVal;
  }
}

function renderAccountProviderSelectHtml(selectedKey = "BCA") {
  const chunks = [];
  PAYMENT_METHOD_GROUPS.forEach(group => {
    const selectable = group.items.filter(item => item.accountSelectable);
    if (selectable.length === 0) return;
    const opts = selectable.map(item => {
      const sel = item.providerKey === selectedKey ? " selected" : "";
      return `<option value="${escapePayMethodHtml(item.providerKey)}"${sel}>${escapePayMethodHtml(item.providerLabel)}</option>`;
    }).join("");
    chunks.push(`<optgroup label="${escapePayMethodHtml(group.groupLabel)}">${opts}</optgroup>`);
  });

  const customSel = selectedKey === "__custom__" ? " selected" : "";
  chunks.push(
    `<optgroup label="✏️ Lainnya">`,
    `<option value="__custom__"${customSel}>Tulis Nama Bank / E-Wallet Lainnya...</option>`,
    `</optgroup>`
  );
  return chunks.join("");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PAYMENT_METHOD_GROUPS,
    QUICK_ACCOUNT_PRESETS,
    ALL_PAYMENT_METHOD_ITEMS,
    getPaymentMethodMeta,
    getAccountProviderMeta,
    matchesPaymentMethodFilter,
    parseLegacyBankAccountString,
    formatBankAccountDetail,
    createPaymentAccountRecord,
    normalizePaymentAccountsList,
    syncLegacyBankFieldsFromAccounts,
    normalizeClubSettingsPaymentAccounts,
    getClubPaymentAccounts,
    formatOfficialPaymentChannelsText,
    findConfiguredAccountsForMethod,
    renderPaymentMethodSelectOptions,
    renderAccountProviderSelectHtml
  };
}
