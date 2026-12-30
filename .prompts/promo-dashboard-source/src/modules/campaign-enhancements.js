(function () {
    const DATASET_STORE = "mage.crm.datasets.v1";
    const CAMPAIGN_STORE = "mage.crm.campaign.datasets.v1";
    const CONTEXT_STORE = "mage.crm.currentCampaign";
    const CAMPAIGNS = {
        "Секретный J7": "lose",
        "Шоколадная осень": "karamel",
        "Витаминный сезон": "vitamin",
        "Летний драйв": "drive",
        "Лето с J7": "losleto",
        "Футбол с Doritos": "football",
        "Снова в школу": "snova",
        "Сладкий код": "sladkiy",
        "Doritos-квест": "hrum",
        "Весенняя уборка": "vesna",
        "Сок-марафон": "sok",
        "Мягкая неделя": "myagk",
        "Новогодний Rich": "nyhrust"
    };
    const $ = (tag, attrs, text) => {
        const el = document.createElement(tag);
        Object.entries(attrs || {}).forEach(([k, v]) => {
            if (k === "style")
                el.style.cssText = v;
            else if (k === "class")
                el.className = v;
            else if (k === "checked" || k === "disabled")
                el[k] = !!v;
            else if (k === "value")
                el.value = v;
            else if (k.startsWith("on") && typeof v === "function")
                el.addEventListener(k.slice(2).toLowerCase(), v);
            else
                el.setAttribute(k, v);
        });
        if (text !== undefined && text !== null)
            el.textContent = text;
        return el;
    };
    const style = $("style", {}, `
    .crm-settings-launch-row{display:flex;justify-content:flex-end;align-items:center;margin:-4px 0 2px}
    .crm-settings-page-header{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .crm-settings-card{display:flex;flex-direction:column;gap:16px;min-width:0}
    .crm-settings-panel{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid #D3E7F3;border-radius:12px;background:#F8FBFD;min-width:0}
    .crm-settings-mode{display:flex;gap:8px;flex-wrap:wrap}
    .crm-settings-dataset{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px;border:1px solid #D3E7F3;border-radius:10px;background:#fff}
    .crm-settings-dataset-info{display:flex;flex-direction:column;gap:3px;min-width:0}
    .crm-settings-code{font:12px/18px 'JetBrains Mono',monospace;color:#596377}
    .crm-settings-field-grid{display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px}
    .crm-settings-upload-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .crm-settings-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    @media(max-width:720px){.crm-settings-field-grid{grid-template-columns:1fr}.crm-settings-launch-row{justify-content:flex-start}}
  `);
    document.head.append(style);
    const route = () => decodeURIComponent((location.hash || "").replace(/^#\/?/, "").split("?")[0]);
    const readDatasets = () => {
        try {
            const x = JSON.parse(localStorage.getItem(DATASET_STORE) || "[]");
            return Array.isArray(x) ? x.map((d, i) => {
                const { loadFromActionApi, source, ...clean } = d || {};
                return { ...clean, code: clean.code || (clean.id || ("dataset_" + (i + 1))).replace(/^ds-/i, "").replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase(), fields: Array.isArray(clean.fields) ? clean.fields : [] };
            }) : [];
        }
        catch (e) {
            return [];
        }
    };
    const readCampaigns = () => { try {
        return JSON.parse(localStorage.getItem(CAMPAIGN_STORE) || "{}") || {};
    }
    catch (e) {
        return {};
    } };
    const writeCampaigns = x => { try {
        localStorage.setItem(CAMPAIGN_STORE, JSON.stringify(x));
    }
    catch (e) { } };
    const readContext = () => {
        try {
            return JSON.parse(localStorage.getItem(CONTEXT_STORE) || "null") || { campaignName: "Секретный J7", campaignId: "lose", dashboardRoute: "Main" };
        }
        catch (e) {
            return { campaignName: "Секретный J7", campaignId: "lose", dashboardRoute: "Main" };
        }
    };
    const writeContext = x => { try {
        localStorage.setItem(CONTEXT_STORE, JSON.stringify(x));
    }
    catch (e) { } };
    const readCampaign = id => {
        const all = readCampaigns(), old = all[id] || {};
        const legacyImports = old.imports && typeof old.imports === "object" ? old.imports : {};
        const firstLegacy = Object.values(legacyImports).find(Boolean) || null;
        const sourceMode = old.sourceMode || (old.connector && old.connector.url ? "api" : "xlsx");
        return {
            datasets: Array.isArray(old.datasets) ? old.datasets : [],
            sourceMode: sourceMode === "api" ? "api" : "xlsx",
            xlsxFile: old.xlsxFile || (firstLegacy ? { fileName: firstLegacy.fileName, format: firstLegacy.format, rows: firstLegacy.rows, updatedAt: firstLegacy.updatedAt, campaignId: id } : null),
            connector: Object.assign({ url: "", method: "GET", token: "", interval: "hourly", autoRefresh: false }, old.connector || {})
        };
    };
    const saveCampaign = (id, state) => { const all = readCampaigns(); all[id] = state; writeCampaigns(all); };
    const currentCampaignFromDashboard = () => {
        const r = route(), page = document.querySelector(".crm-page");
        if (!page)
            return null;
        let name = "", id = "", dashboardRoute = r;
        if (r === "Main") {
            const title = page.querySelector("h1.crm-title");
            name = title && title.textContent.trim() || "Секретный J7";
            id = CAMPAIGNS[name] || "lose";
        }
        else if (r === "PdActs") {
            const title = page.querySelector("h1.crm-title");
            const crumb = page.querySelector('nav[aria-label="Хлебные крошки"]');
            name = title && title.textContent.trim();
            if (!name || name === "ПД и акты" || !crumb)
                return null;
            id = CAMPAIGNS[name] || name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, "_").replace(/^_+|_+$/g, "");
        }
        else
            return null;
        return { campaignName: name, campaignId: id, dashboardRoute };
    };
    const makeButton = (label, primary) => $("a", { href: "#CampaignSettings", class: "crm-control", style: "display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;border:1px solid " + (primary ? "#3300FF" : "#BED6E7") + ";background:" + (primary ? "#3300FF" : "#fff") + ";color:" + (primary ? "#fff" : "#0E0E1A") + ";font-weight:600;min-height:40px;padding:9px 14px;border-radius:8px" }, label);
    const mountDashboardButton = () => {
        const context = currentCampaignFromDashboard();
        const old = document.getElementById("crm-settings-launch-row");
        if (!context) {
            if (old)
                old.remove();
            return;
        }
        writeContext(context);
        const page = document.querySelector(".crm-page");
        const header = page && page.querySelector(":scope > header");
        if (!page || !header)
            return;
        if (old && old.dataset.campaignId === context.campaignId)
            return;
        if (old)
            old.remove();
        const row = $("div", { id: "crm-settings-launch-row", class: "crm-settings-launch-row" });
        row.dataset.campaignId = context.campaignId;
        const btn = makeButton("Настройки кампании", true);
        btn.addEventListener("click", () => writeContext(context));
        row.append(btn);
        header.insertAdjacentElement("afterend", row);
    };
    const mountDatasetBackButton = () => { };
    const renderSettingsPage = () => {
        if (route() !== "CampaignSettings")
            return;
        const root = document.getElementById("crm-action-settings-root");
        if (!root)
            return;
        const ctx = readContext();
        const title = document.getElementById("crm-settings-subtitle");
        if (title)
            title.textContent = (ctx.campaignName || "Кампания") + " · ID: " + ctx.campaignId;
        const back = document.getElementById("crm-settings-back");
        if (back)
            back.href = "#" + (ctx.dashboardRoute || "Main");
        if (root.dataset.campaignId === ctx.campaignId && root.children.length)
            return;
        root.dataset.campaignId = ctx.campaignId;
        root.replaceChildren();
        const card = $("section", { class: "card crm-settings-card" });
        card.append($("h2", { class: "h2" }, "Общие настройки кампании"), $("p", { class: "sub", style: "margin:0" }, "Здесь будут находиться основные параметры кампании: сроки проведения, ответственные, статус и реквизиты."));
        root.append(card);
    };
    const mountAdminGear = () => {
        const nav = document.querySelector("nav.crm-sidebar");
        if (nav && !nav.querySelector(".crm-admin-nav")) {
            const a = $("a", { href: "#CatalogCampaigns", class: "crm-admin-nav", title: "Настройки Дашборда", style: "width:72px;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 0;border-radius:10px;text-decoration:none;color:#A9A6C9" });
            a.setAttribute("aria-label", "Настройки Дашборда");
            const icon = $("span", { class: "crm-admin-gear-icon", style: "width:44px;height:36px;border-radius:9px;display:flex;align-items:center;justify-content:center" });
            icon.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.7a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4Z"/><path d="M20 12.9v-1.8l-1.9-.5a6.4 6.4 0 0 0-.8-1.9l1-1.7-1.3-1.3-1.7 1a6.4 6.4 0 0 0-1.9-.8L12.9 4h-1.8l-.5 1.9a6.4 6.4 0 0 0-1.9.8l-1.7-1-1.3 1.3 1 1.7a6.4 6.4 0 0 0-.8 1.9L4 11.1v1.8l1.9.5c.2.7.5 1.3.8 1.9l-1 1.7L7 18.3l1.7-1c.6.4 1.2.6 1.9.8l.5 1.9h1.8l.5-1.9c.7-.2 1.3-.5 1.9-.8l1.7 1 1.3-1.3-1-1.7c.4-.6.6-1.2.8-1.9l1.9-.5Z"/></svg>';
            a.append(icon, $("span", { style: "font-size:10.5px;font-weight:600" }, "Настройки"));
            nav.append(a);
        }
        if (nav) {
            const current = nav.querySelector(".crm-admin-nav");
            if (current)
                current.setAttribute("aria-current", ["CatalogCampaigns", "CatalogCampaignEditor", "CatalogBrands", "CatalogBrandEditor", "CatalogTypes", "CatalogTypeEditor", "Datasets", "DataImports", "DatasetEditor", "FeedEditor", "Users", "UserEdit"].includes(route()) ? "page" : "false");
        }
        // На узких экранах меню расположено снизу; добавляем компактную ссылку рядом.
        const mobile = document.querySelector('nav[aria-label="Разделы"]:not(.crm-sidebar)');
        if (mobile && !mobile.querySelector(".crm-admin-mobile")) {
            const a = $("a", { href: "#CatalogCampaigns", class: "crm-admin-mobile", title: "Настройки Дашборда", style: "display:flex;flex-direction:column;align-items:center;justify-content:center;padding:5px 8px;gap:2px;color:#A9A6C9;text-decoration:none;font-size:10px;font-weight:600" });
            a.append($("span", { style: "font-size:23px;line-height:24px" }, "⚙"), $("span", {}, "Настройки"));
            mobile.append(a);
        }
    };
    const update = () => {
        const r = route();
        if (r === "Main" || r === "PdActs")
            mountDashboardButton();
        else if (r !== "CampaignSettings") {
            const old = document.getElementById("crm-settings-launch-row");
            if (old)
                old.remove();
        }
        if (r === "CampaignSettings")
            renderSettingsPage();
        mountAdminGear();
    };
    const root = document.getElementById("root");
    if (root && window.MutationObserver) {
        const observer = new MutationObserver(() => update());
        observer.observe(root, { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", () => setTimeout(update, 100));
    setTimeout(update, 500);
})();
