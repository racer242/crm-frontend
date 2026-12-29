// tmp/screenshot-theme.js — скриншоты темы для визуальной проверки.
// Требует запущенный dev-сервер (npm run dev / npx next dev, порт из .env.local).
// Авторизация: подписывает локальный access_token по JWT_SECRET из .env.local
// (тот же алгоритм, что в src/auth/tokenService.ts + secretUtils.ts).
//
// Запуск: node tmp/screenshot-theme.js
// Результат: tmp/screens/*.png
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");
const { SignJWT } = require("jose");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "tmp", "screens");

function readEnvLocal() {
  const raw = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return env;
}

function decodeSecret(value) {
  return value.startsWith("Base64_")
    ? Buffer.from(value.slice("Base64_".length), "base64").toString("utf-8")
    : value;
}

async function makeAccessToken(secretRaw) {
  const secret = new TextEncoder().encode(decodeSecret(secretRaw));
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    sub: "1",
    login: "dev",
    email: "dev@example.local",
    name: "Дев Разработчик",
    role: "Администратор",
    groups: [],
    type: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + 900)
    .sign(secret);
}

const USER_DATA = {
  id: "1",
  login: "dev",
  email: "dev@example.local",
  name: "Дев Разработчик",
  role: "Администратор",
  groups: [],
};

async function shoot(page, url, file, waitMs) {
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
  } catch {
    console.log("goto timeout, продолжаю:", file);
  }
  await new Promise((r) => setTimeout(r, waitMs ?? 1500));
  await page.screenshot({ path: path.join(OUT_DIR, file), fullPage: false });
  console.log("OK", file);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const env = readEnvLocal();
  const base = env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const access = await makeAccessToken(env.JWT_SECRET);
  const userData = encodeURIComponent(JSON.stringify(USER_DATA));

  // Chrome для puppeteer не скачан — используем системный Chrome
  const executablePath =
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const browser = await puppeteer.launch({ headless: "new", executablePath });
  try {
    // Десктоп
    let page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await shoot(page, base + "/login", "login-desktop.png", 2000);
    await page.setCookie(
      { name: "access_token", value: access, url: base },
      { name: "refresh_token", value: access, url: base },
      { name: "user_data", value: userData, url: base },
    );
    await shoot(page, base + "/", "dashboard-desktop.png", 4000);
    await shoot(page, base + "/ops/receipts", "receipts-desktop.png", 6000);
    await shoot(page, base + "/ops/users/1", "user-desktop.png", 5000);
    await shoot(page, base + "/ops/stats", "stats-desktop.png", 4000);
    await page.close();

    // Мобильные (куки уже установлены в контексте браузера)
    page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await shoot(page, base + "/login", "login-mobile.png", 2000);
    await shoot(page, base + "/", "dashboard-mobile.png", 4000);
    await page.close();
  } finally {
    await browser.close();
  }
  console.log("DONE");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
