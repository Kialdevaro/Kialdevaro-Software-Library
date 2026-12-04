const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.join(__dirname, "..");
const INDEX_PATH = path.join(ROOT_DIR, "index.json");
const STATE_PATH = path.join(__dirname, "software-state.json");

const SHARD_SIZE = 1000;
const PER_PAGE = 25;
const QUERIES_PER_RUN = 10;

// Opsional: isi link afiliasi/rujukan di sini berdasarkan ID software atau nama (lowercase)
// Contoh: "sw_123456": "https://link-afiliasi-kamu.example/software"
const AFFILIATE_OVERRIDES = {
  // "seed_capcut_info": "https://s.shopee.co.id/..."
};

const SOFTWARE_CATEGORIES = [
  {
    id: "01",
    slug: "produktivitas-catatan",
    label: "01. Produktivitas & Catatan",
    queries: ["note taking app", "productivity tool desktop", "task manager open source"]
  },
  {
    id: "02",
    slug: "desain-video-audio",
    label: "02. Desain, Video & Audio",
    queries: ["video editor open source", "image editor tool", "audio synthesizer studio"]
  },
  {
    id: "03",
    slug: "developer-ai-otomasi",
    label: "03. Developer, AI & Otomasi",
    queries: ["ai assistant local", "workflow automation tool", "developer cli utility"]
  },
  {
    id: "04",
    slug: "android-mobile-utility",
    label: "04. Aplikasi Mobile & Utilitas",
    queries: ["android utility tool", "terminal utility tool", "file manager tool"]
  },
  {
    id: "05",
    slug: "game-overlay-media",
    label: "05. Game, Overlay & Media",
    queries: ["game launcher open source", "screen recorder tool", "media player desktop"]
  },
  {
    id: "06",
    slug: "keamanan-jaringan-sistem",
    label: "06. Sistem, Keamanan & Jaringan",
    queries: ["system monitor tool", "network diagnostic tool", "password manager open source"]
  },
  {
    id: "07",
    slug: "web-browser-ekstensi",
    label: "07. Web Tools & Browser",
    queries: ["web scraper tool", "browser extension tool", "static site generator"]
  },
  {
    id: "08",
    slug: "software-lainnya",
    label: "08. Perangkat Lunak Lainnya",
    queries: ["cross platform utility", "open source software", "desktop application"]
  }
];

const SEED_SOFTWARE = [
  {
    id: "seed_capcut_info",
    name: "CapCut — Katalog Panduan & Info Editor Video",
    developer: "ByteDance / Penyedia Resmi",
    category: "desain-video-audio",
    category_label: "02. Desain, Video & Audio",
    platforms: ["Android", "iOS", "Windows", "macOS", "Web"],
    license: "Freemium",
    topic_query: "video editor tool",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
    official_url: "https://www.capcut.com/",
    raw_description: "Perangkat lunak penyunting video serbaguna dengan dukungan pengeditan timeline, transisi, efek visual, serta template siap pakai untuk konten pendek maupun panjang."
  },
  {
    id: "seed_termux_info",
    name: "Termux — Terminal & Lingkungan Linux Mobile",
    developer: "Termux Project",
    category: "android-mobile-utility",
    category_label: "04. Aplikasi Mobile & Utilitas",
    platforms: ["Android"],
    license: "Open Source",
    topic_query: "terminal utility tool",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
    official_url: "https://termux.dev/",
    raw_description: "Aplikasi terminal dan emulator lingkungan Linux pada perangkat Android yang memungkinkan pengelolaan paket skrip, utilitas baris perintah, dan alur kerja pengembangan mobile."
  },
  {
    id: "seed_dify_info",
    name: "Dify — Platform Pengembangan Aplikasi & Agen AI",
    developer: "LangGenius / Dify",
    category: "developer-ai-otomasi",
    category_label: "03. Developer, AI & Otomasi",
    platforms: ["Web", "Linux", "Docker"],
    license: "Open Source / Freemium",
    topic_query: "ai assistant local",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
    official_url: "https://dify.ai/",
    raw_description: "Platform pengembangan alur kerja kecerdasan buatan untuk merancang asisten percakapan, integrasi model, basis pengetahuan, dan otomasi aplikasi berbasis web maupun mandiri."
  },
  {
    id: "seed_supabase_info",
    name: "Supabase — Backend Database & Layanan Aplikasi",
    developer: "Supabase",
    category: "developer-ai-otomasi",
    category_label: "03. Developer, AI & Otomasi",
    platforms: ["Web", "Linux", "Docker"],
    license: "Open Source / Freemium",
    topic_query: "developer cli utility",
    thumbnail: "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
    official_url: "https://supabase.com/",
    raw_description: "Layanan backend berbasis PostgreSQL yang menyediakan penyimpanan data, autentikasi, penyimpanan berkas, dan fungsi otomatisasi untuk mendukung aplikasi web maupun simulasi interaktif."
  }
];

function cleanText(text = "") {
  if (!text) return "";
  return String(text)
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function detectPlatforms(repo) {
  const haystack = `${repo.name || ""} ${repo.description || ""} ${(repo.topics || []).join(" ")}`.toLowerCase();
  const list = [];
  if (haystack.includes("android") || haystack.includes("termux") || haystack.includes("apk")) list.push("Android");
  if (haystack.includes("ios") || haystack.includes("iphone")) list.push("iOS");
  if (haystack.includes("windows") || haystack.includes("win32") || haystack.includes("exe")) list.push("Windows");
  if (haystack.includes("macos") || haystack.includes("darwin") || haystack.includes("osx")) list.push("macOS");
  if (haystack.includes("linux") || haystack.includes("ubuntu")) list.push("Linux");
  if (haystack.includes("web") || haystack.includes("browser") || haystack.includes("react") || haystack.includes("next")) list.push("Web");
  if (list.length === 0) list.push("Multi-Platform");
  return list;
}

function detectLicense(repo) {
  if (repo.license && repo.license.name && repo.license.name !== "Other") {
    return cleanText(repo.license.name);
  }
  return "Open Source";
}

function resolveTargetUrl(id, title, fallbackUrl) {
  if (AFFILIATE_OVERRIDES[id]) return AFFILIATE_OVERRIDES[id];
  const lowerTitle = String(title || "").toLowerCase();
  for (const [k, v] of Object.entries(AFFILIATE_OVERRIDES)) {
    if (k.startsWith("title:") && lowerTitle.includes(k.slice(6).toLowerCase())) {
      return v;
    }
  }
  return fallbackUrl;
}

function buildRichSoftwareDescription(meta) {
  const rawDesc = cleanText(meta.raw_description || meta.description || "");
  const devStr = meta.developer || "Pengembang Tercatat";
  const catLabel = meta.category_label || meta.category || "08. Perangkat Lunak Lainnya";
  const topicStr = meta.topic_query || catLabel;
  const platStr = Array.isArray(meta.platforms) && meta.platforms.length > 0 ? meta.platforms.join(", ") : "Multi-Platform";
  const licStr = meta.license || "Gratis / Terbuka";
  const langStr = meta.language ? ` Bahasa pemrograman utama tercatat ${meta.language}.` : "";

  const opening = `Perangkat lunak "${meta.name}" dikembangkan oleh ${devStr} dan ditempatkan pada kategori ${catLabel} berdasarkan topik penelusuran "${topicStr}".`;
  const detail = rawDesc
    ? `Ringkasan fungsi dan catatan katalog: ${rawDesc}`
    : `Entri ini dicatat sebagai informasi katalog perangkat lunak untuk membantu pengguna meninjau dukungan platform (${platStr}) serta status lisensi (${licStr}).`;
  const serviceNote = `Katalog perangkat lunak ini berfungsi sebagai sarana informasi dan rujukan tautan resmi (${platStr}; lisensi: ${licStr}).${langStr} Seluruh merek dagang, nama produk, logo, dan hak cipta sepenuhnya milik pengembang atau pemilik resminya.`;

  return `${opening}\n\n${detail}\n\n${serviceNote}`.trim();
}

function readJsonSafe(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function loadExistingSoftware() {
  const collected = [];
  const loaded = new Set();
  const idx = readJsonSafe(INDEX_PATH, null);

  if (idx && Array.isArray(idx.shards)) {
    for (const s of idx.shards) {
      const p = path.join(ROOT_DIR, s);
      if (loaded.has(p)) continue;
      loaded.add(p);
      const arr = readJsonSafe(p, []);
      if (Array.isArray(arr)) collected.push(...arr);
    }
  }

  for (const fname of fs.readdirSync(ROOT_DIR)) {
    if (/^software-\d+\.json$/.test(fname)) {
      const p = path.join(ROOT_DIR, fname);
      if (loaded.has(p)) continue;
      loaded.add(p);
      const arr = readJsonSafe(p, []);
      if (Array.isArray(arr)) collected.push(...arr);
    }
  }

  return collected;
}

function sortSoftwareNewestFirst(items) {
  return [...items].sort((a, b) => {
    const timeA = Date.parse((a && (a.updated_at || a.added_at)) || 0) || 0;
    const timeB = Date.parse((b && (b.updated_at || b.added_at)) || 0) || 0;
    if (timeB !== timeA) return timeB - timeA;
    const numA = Number(String((a && a.id) || "").replace(/\D+/g, "")) || 0;
    const numB = Number(String((b && b.id) || "").replace(/\D+/g, "")) || 0;
    return numB - numA;
  });
}

function writeShards(allItems) {
  const shardNames = [];
  const totalShards = Math.max(1, Math.ceil(allItems.length / SHARD_SIZE));

  for (let i = 0; i < totalShards; i++) {
    const chunk = allItems.slice(i * SHARD_SIZE, (i + 1) * SHARD_SIZE);
    const shardName = `software-${i + 1}.json`;
    fs.writeFileSync(path.join(ROOT_DIR, shardName), JSON.stringify(chunk, null, 2) + "\n", "utf8");
    shardNames.push(shardName);
  }

  for (const fname of fs.readdirSync(ROOT_DIR)) {
    if (/^software-\d+\.json$/.test(fname) && !shardNames.includes(fname)) {
      fs.unlinkSync(path.join(ROOT_DIR, fname));
    }
  }

  const categoryCounts = {};
  for (const item of allItems) {
    const k = item.category || "software-lainnya";
    categoryCounts[k] = (categoryCounts[k] || 0) + 1;
  }

  fs.writeFileSync(
    INDEX_PATH,
    JSON.stringify(
      {
        title: "Katalog Layanan Perangkat Lunak",
        total_software: allItems.length,
        shard_size: SHARD_SIZE,
        shards: shardNames,
        categories: categoryCounts,
        updated_at: new Date().toISOString()
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  return shardNames;
}

function buildQueryQueue() {
  const qList = [];
  for (const cat of SOFTWARE_CATEGORIES) {
    for (const q of cat.queries) {
      qList.push({
        category: cat.slug,
        category_label: cat.label,
        query: q
      });
    }
  }
  return qList;
}

async function fetchFromGitHubCatalog(qItem, pageNum) {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(qItem.query)}&sort=stars&order=desc&per_page=${PER_PAGE}&page=${pageNum}`;
  const headers = {
    "Accept": "application/vnd.github+json",
    "User-Agent": "KialdevaroSoftwareCatalog/1.0"
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const data = await res.json();
    const repos = Array.isArray(data && data.items) ? data.items : [];

    return repos
      .filter((r) => r && r.id && r.name)
      .map((r) => {
        const id = `sw_${r.id}`;
        const name = cleanText(r.full_name || r.name);
        const developer = cleanText((r.owner && r.owner.login) || "Pengembang Tercatat");
        const platforms = detectPlatforms(r);
        const license = detectLicense(r);
        const rawDesc = cleanText(r.description || "");
        const fallbackUrl = r.homepage && /^https?:\/\//i.test(r.homepage) ? r.homepage : r.html_url;
        const targetUrl = resolveTargetUrl(id, name, fallbackUrl);

        const item = {
          id,
          name,
          developer,
          category: qItem.category,
          category_label: qItem.category_label,
          platforms,
          license,
          language: r.language ? cleanText(r.language) : "",
          stars: Number(r.stargazers_count || 0),
          topic_query: qItem.query,
          thumbnail: (r.owner && r.owner.avatar_url) || "https://cdn-icons-png.flaticon.com/512/2991/2991148.png",
          info_url: targetUrl,
          official_url: fallbackUrl,
          raw_description: rawDesc
        };
        item.description = buildRichSoftwareDescription(item);
        return item;
      });
  } catch {
    return [];
  }
}

async function run() {
  const queue = buildQueryQueue();
  const existing = loadExistingSoftware();
  const mapById = new Map();

  existing.forEach((item, index) => {
    if (item && item.id && !mapById.has(String(item.id))) {
      const fallbackMs = Date.now() - ((existing.length - index) * 1000);
      const fallbackIso = new Date(fallbackMs).toISOString();
      mapById.set(String(item.id), {
        added_at: item.added_at || fallbackIso,
        updated_at: item.updated_at || item.added_at || fallbackIso,
        ...item
      });
    }
  });

  const state = readJsonSafe(STATE_PATH, { cursor: 0, pages: {} });
  let cursor = typeof state.cursor === "number" ? state.cursor : 0;
  const pages = state.pages && typeof state.pages === "object" ? state.pages : {};

  let added = 0;
  let updated = 0;

  for (let i = 0; i < QUERIES_PER_RUN; i++) {
    const qItem = queue[cursor % queue.length];
    const keySlot = `${qItem.category}::${qItem.query}`;
    const pageNum = Number(pages[keySlot] || 1);

    const fetched = await fetchFromGitHubCatalog(qItem, pageNum);
    if (fetched.length > 0) {
      for (const sw of fetched) {
        const k = String(sw.id);
        const nowIso = new Date().toISOString();
        if (!mapById.has(k)) {
          mapById.set(k, {
            ...sw,
            added_at: nowIso,
            updated_at: nowIso
          });
          added++;
        } else {
          const prev = mapById.get(k);
          const merged = {
            ...prev,
            stars: sw.stars || prev.stars || 0,
            platforms: sw.platforms || prev.platforms,
            license: sw.license || prev.license,
            info_url: resolveTargetUrl(k, sw.name, prev.official_url || sw.info_url),
            raw_description: (sw.raw_description && sw.raw_description.length > (prev.raw_description || "").length)
              ? sw.raw_description
              : prev.raw_description,
            added_at: prev.added_at || nowIso,
            updated_at: nowIso
          };
          merged.description = buildRichSoftwareDescription(merged);
          mapById.set(k, merged);
          updated++;
        }
      }
      pages[keySlot] = pageNum >= 5 ? 1 : pageNum + 1;
    } else {
      pages[keySlot] = 1;
    }

    cursor = (cursor + 1) % queue.length;
    await new Promise((r) => setTimeout(r, 800));
  }

  if (mapById.size === 0) {
    for (const seed of SEED_SOFTWARE) {
      const targetUrl = resolveTargetUrl(seed.id, seed.name, seed.official_url);
      const nowIso = new Date().toISOString();
      const item = {
        ...seed,
        info_url: targetUrl,
        description: buildRichSoftwareDescription(seed),
        added_at: nowIso,
        updated_at: nowIso
      };
      mapById.set(item.id, item);
      added++;
    }
  }

  const allSoftware = sortSoftwareNewestFirst(Array.from(mapById.values()));
  fs.writeFileSync(STATE_PATH, JSON.stringify({ cursor, pages, last_run: new Date().toISOString() }, null, 2) + "\n", "utf8");
  const shards = writeShards(allSoftware);

  console.log(`Selesai. Total: ${allSoftware.length} software, Baru: ${added}, Diperbarui: ${updated}, Shards: ${shards.join(", ")}`);
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
