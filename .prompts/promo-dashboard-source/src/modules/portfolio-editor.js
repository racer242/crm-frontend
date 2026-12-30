(function () {
    "use strict";
    const KEY = "mage.crm.portfolioCases.v1";
    const el = (tag, cls, txt) => { const a = document.createElement(tag); if (cls)
        a.className = cls; if (txt !== undefined)
        a.textContent = txt; return a; };
    function read() { try {
        const data = JSON.parse(localStorage.getItem(KEY) || "null");
        return Array.isArray(data) ? data : null;
    }
    catch (e) {
        return null;
    } }
    function write(rows) { try {
        localStorage.setItem(KEY, JSON.stringify(rows));
        return true;
    }
    catch (e) {
        alert("Не удалось сохранить портфолио. Проверьте свободное место в браузере.");
        return false;
    } }
    function initialize(seed) { let rows = read(); if (rows)
        return rows; rows = seed.map((r, i) => [...r, "case-" + i, []]); write(rows); return rows; }
    function brands() { const c = window.CRM_CATALOG?.read?.(); return c?.brands?.length ? c.brands.map(b => ({ name: b.name, client: b.client })) : [{ name: "Добрый", client: "P" }, { name: "Rich", client: "P" }, { name: "J7", client: "P" }, { name: "Doritos", client: "V" }, { name: "Milka", client: "V" }, { name: "Fairy", client: "T" }, { name: "Zewa", client: "T" }]; }
    const toISO = s => { const m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(s || ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
    const toRu = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? `${m[3]}.${m[2]}.${m[1]}` : ""; };
    function storeValue(id) { return (read() || []).find(r => String(r[12]) === String(id)); }
    const store = {
        get: initialize,
        brandOwners: () => Object.fromEntries(brands().map(b => [b.name, b.client])),
        typeNames: () => Object.fromEntries((window.CRM_CATALOG?.read?.()?.types || []).map(t => [t.id, t.name])),
        setImages: (id, images) => { const rows = read() || []; const r = rows.find(x => String(x[12]) === String(id)); if (!r)
            return false; r[13] = images; return write(rows); },
        upsert(row) { const rows = read() || []; const index = rows.findIndex(x => String(x[12]) === String(row[12])); if (index >= 0)
            rows[index] = row;
        else
            rows.unshift(row); return write(rows); },
        remove(id) { const row = storeValue(id); if (!row)
            return false; if (!confirm(`Удалить кейс «${row[0]}»? Это действие нельзя отменить.`))
            return false; return write((read() || []).filter(r => String(r[12]) !== String(id))); }
    };
    window.CRM_PORTFOLIO_STORE = store;
    function editor(existing, done) {
        document.getElementById("crm-portfolio-modal")?.remove();
        const row = existing ? (storeValue(existing.id) || null) : null;
        const isEdit = !!row;
        const cover = el("div", "crm-portfolio-modal-cover");
        cover.id = "crm-portfolio-modal";
        const box = el("section", "crm-portfolio-modal");
        box.setAttribute("role", "dialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-labelledby", "crm-portfolio-editor-heading");
        const header = el("div", "crm-portfolio-modal-header");
        const title = el("h2", "", isEdit ? "Редактирование кейса" : "Новый кейс");
        title.id = "crm-portfolio-editor-heading";
        const close = el("button", "crm-portfolio-close", "×");
        close.type = "button";
        close.setAttribute("aria-label", "Закрыть");
        const dismiss = () => { cover.remove(); document.removeEventListener("keydown", onKey); document.body.classList.remove("crm-portfolio-modal-open"); };
        const onKey = e => { if (e.key === "Escape")
            dismiss(); };
        close.addEventListener("click", dismiss);
        header.append(title, close);
        box.append(header);
        const form = el("form", "crm-portfolio-form");
        form.noValidate = true;
        const fields = {};
        function field(label, name, type, value, opts) {
            const wrap = el("label", "crm-portfolio-field");
            wrap.append(el("span", null, label));
            let input;
            if (type === "select") {
                input = el("select");
                (opts || []).forEach(o => { const opt = el("option", null, o[1]); opt.value = o[0]; input.append(opt); });
            }
            else if (type === "textarea") {
                input = el("textarea");
                input.rows = 4;
            }
            else {
                input = el("input");
                input.type = type;
                if (type === "number") {
                    input.min = "0";
                    input.step = "1";
                }
                if (type === "date")
                    input.min = "2020-01-01";
            }
            input.name = name;
            input.value = value ?? "";
            input.className = "crm-portfolio-input";
            fields[name] = input;
            wrap.append(input);
            return wrap;
        }
        const branch = brands();
        const brandOptions = branch.map(b => [b.name, b.name]);
        if (row && !branch.some(b => b.name === row[1]))
            brandOptions.unshift([row[1], row[1]]);
        const typeOpts = (window.CRM_CATALOG?.read?.()?.types || [{ id: "promo", name: "Промоакция" }, { id: "motiv", name: "Мотивационная программа" }, { id: "mall", name: "Активация в ТЦ" }, { id: "event", name: "Эвент" }]).map(t => [t.id, t.name]);
        form.append(field("Название кейса *", "name", "text", row?.[0] || ""));
        form.append(field("Бренд *", "brand", "select", row?.[1] || brandOptions[0]?.[0], brandOptions));
        form.append(field("Тип кампании *", "type", "select", row?.[2] || "promo", typeOpts));
        form.append(field("Механика", "mechanic", "text", row?.[3] || ""));
        const dates = el("div", "crm-portfolio-form-grid");
        dates.append(field("Дата начала *", "start", "date", toISO(row?.[4]) || ""), field("Дата завершения *", "end", "date", toISO(row?.[5]) || ""));
        form.append(dates);
        form.append(field("Описание / идея кейса *", "description", "textarea", row?.[11] || ""));
        const caption = el("h3", "crm-portfolio-subheading", "Показатели для страницы кейса");
        form.append(caption);
        const stats = el("div", "crm-portfolio-stats-grid");
        [["Участники", "users", 6], ["Чеки", "checks", 7], ["Коды", "codes", 8], ["Выдано призов", "prizes", 9], ["Призовой фонд, ₽", "budget", 10]].forEach(v => stats.append(field(v[0], v[1], "number", row?.[v[2]] ?? 0)));
        form.append(stats);
        const note = el("p", "crm-portfolio-note", "Изменения сохраняются только в вашем браузере. Иллюстрации для кейса можно добавить на странице просмотра.");
        form.append(note);
        const validation = el("div", "crm-portfolio-error");
        validation.setAttribute("role", "alert");
        validation.hidden = true;
        form.append(validation);
        const actions = el("div", "crm-portfolio-form-actions");
        const cancel = el("button", "crm-portfolio-cancel", "Отмена");
        cancel.type = "button";
        cancel.onclick = dismiss;
        const save = el("button", "crm-portfolio-save", isEdit ? "Сохранить изменения" : "Создать кейс");
        save.type = "submit";
        actions.append(cancel, save);
        form.append(actions);
        form.addEventListener("submit", e => {
            e.preventDefault();
            validation.hidden = true;
            const get = n => fields[n]?.value?.trim?.() || "";
            if (!get("name") || !get("brand") || !get("description") || !get("start") || !get("end")) {
                validation.textContent = "Заполните название, бренд, описание и даты.";
                validation.hidden = false;
                return;
            }
            if (get("start") > get("end")) {
                validation.textContent = "Дата завершения не может быть раньше даты начала.";
                validation.hidden = false;
                return;
            }
            const nums = ["users", "checks", "codes", "prizes", "budget"].map(n => Number(fields[n].value || 0));
            if (nums.some(n => !Number.isFinite(n) || n < 0)) {
                validation.textContent = "Показатели должны быть неотрицательными числами.";
                validation.hidden = false;
                return;
            }
            const id = row?.[12] || "case-" + Date.now() + "-" + Math.floor(Math.random() * 1e6);
            const newRow = [get("name"), get("brand"), get("type"), get("mechanic"), toRu(get("start")), toRu(get("end")), ...nums, get("description"), id, row?.[13] || []];
            if (!store.upsert(newRow))
                return;
            dismiss();
            done?.();
        });
        box.append(form);
        cover.append(box);
        cover.addEventListener("mousedown", e => { if (e.target === cover)
            dismiss(); });
        document.body.append(cover);
        document.body.classList.add("crm-portfolio-modal-open");
        document.addEventListener("keydown", onKey);
        setTimeout(() => fields.name.focus(), 10);
    }
    window.CRM_PORTFOLIO_EDITOR = { open: editor };
})();
