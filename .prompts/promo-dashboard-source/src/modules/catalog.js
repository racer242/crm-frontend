(function () {
    'use strict';
    const KEY = 'mage.crm.catalog.v1';
    const SEED = { "clients": { "P": "ГК «Полярис Продукты»", "V": "«ВкусЛайн»", "T": "«Тёплый дом»" }, "brands": [{ "id": "brand--", "name": "Добрый", "client": "P", "logo": "" }, { "id": "brand-rich", "name": "Rich", "client": "P", "logo": "" }, { "id": "brand-j7", "name": "J7", "client": "P", "logo": "" }, { "id": "brand-doritos", "name": "Doritos", "client": "V", "logo": "" }, { "id": "brand-milka", "name": "Milka", "client": "V", "logo": "" }, { "id": "brand-fairy", "name": "Fairy", "client": "T", "logo": "" }, { "id": "brand-zewa", "name": "Zewa", "client": "T", "logo": "" }], "types": [{ "id": "promo", "name": "Промоакция" }, { "id": "motiv", "name": "Мотивационная программа" }, { "id": "mall", "name": "Активация в ТЦ" }, { "id": "event", "name": "Эвент" }], "campaigns": [{ "id": "hrum", "name": "Doritos-квест", "brandId": "brand-doritos", "typeId": "promo", "mech": "Чек", "start": "2026-01-15", "end": "2026-03-15" }, { "id": "sladkiy", "name": "Сладкий код", "brandId": "brand-milka", "typeId": "promo", "mech": "Код на упаковке", "start": "2026-02-10", "end": "2026-04-10" }, { "id": "vesna", "name": "Весенняя уборка", "brandId": "brand-fairy", "typeId": "motiv", "mech": "План продаж для консультантов", "start": "2026-03-01", "end": "2026-04-30" }, { "id": "sok", "name": "Сок-марафон", "brandId": "brand--", "typeId": "event", "mech": "Забег с регистрацией", "start": "2026-04-01", "end": "2026-05-31" }, { "id": "myagk", "name": "Мягкая неделя", "brandId": "brand-zewa", "typeId": "mall", "mech": "Чек из ТЦ → подарок на стойке", "start": "2026-04-20", "end": "2026-05-20" }, { "id": "drive", "name": "Летний драйв", "brandId": "brand-rich", "typeId": "promo", "mech": "Чек + игра", "start": "2026-06-01", "end": "2026-08-31" }, { "id": "losleto", "name": "Лето с J7", "brandId": "brand-j7", "typeId": "promo", "mech": "Чек", "start": "2026-06-15", "end": "2026-08-15" }, { "id": "football", "name": "Футбол с Doritos", "brandId": "brand-doritos", "typeId": "promo", "mech": "Код на упаковке", "start": "2026-07-01", "end": "2026-08-31" }, { "id": "snova", "name": "Снова в школу", "brandId": "brand-fairy", "typeId": "promo", "mech": "Чек", "start": "2026-08-15", "end": "2026-09-30" }, { "id": "karamel", "name": "Шоколадная осень", "brandId": "brand-milka", "typeId": "motiv", "mech": "Бонусы торговым представителям", "start": "2026-09-15", "end": "2026-11-15" }, { "id": "lose", "name": "Секретный J7", "brandId": "brand-j7", "typeId": "promo", "mech": "Чек + игра", "start": "2026-10-03", "end": "2026-12-04" }, { "id": "vitamin", "name": "Витаминный сезон", "brandId": "brand--", "typeId": "promo", "mech": "Чек", "start": "2026-10-20", "end": "2026-12-20" }, { "id": "nyhrust", "name": "Новогодний Rich", "brandId": "brand-rich", "typeId": "promo", "mech": "Чек + игра", "start": "2026-12-01", "end": "2027-01-31" }, { "id": "legacy-11", "name": "Тёплая зима", "brandId": "brand-zewa", "typeId": "mall", "mech": "Чек из ТЦ → подарок на стойке", "start": "2026-12-15", "end": "2027-02-15" }, { "id": "legacy-15", "name": "Зимние каникулы", "brandId": "brand-doritos", "typeId": "promo", "mech": "Код на упаковке", "start": "2026-12-26", "end": "2027-02-10" }] };
    const clone = obj => JSON.parse(JSON.stringify(obj));
    function read() {
        try {
            const x = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (x && Array.isArray(x.brands) && Array.isArray(x.types) && Array.isArray(x.campaigns))
                return { ...clone(SEED), ...x };
        }
        catch (e) { }
        return clone(SEED);
    }
    function save(data) {
        localStorage.setItem(KEY, JSON.stringify(data));
        window.dispatchEvent(new CustomEvent('crm-catalog-updated'));
    }
    const dmy = d => { if (!d)
        return ''; const parts = d.split('-'); return parts.length === 3 ? parts.reverse().join('.') : d; };
    function campaignRows() {
        const c = read();
        return c.campaigns.map(x => {
            const b = c.brands.find(b => b.id === x.brandId);
            return [x.name, b?.name || 'Бренд удалён', x.mech || '—', dmy(x.start), dmy(x.end), false, x.typeId];
        });
    }
    function campaignOptions() { return read().campaigns.map(x => [x.id, x.name]); }
    function brandOwners() { const c = read(), result = {}; for (const b of c.brands)
        result[b.name] = b.client || 'P'; return result; }
    function typeNames() { const result = {}; for (const t of read().types)
        result[t.id] = t.name; return result; }
    window.CRM_CATALOG = { KEY, read, save, campaignRows, campaignOptions, brandOwners, typeNames };
})();
