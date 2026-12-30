(function () {
    'use strict';
    // В секциях сохранено содержимое прототипа; показываем только предупреждение.
    var flagged = new Set([
        'Cases', 'Assistant', 'PdActs',
        'CatalogCampaigns', 'CatalogCampaignEditor',
        'CatalogBrands', 'CatalogBrandEditor',
        'CatalogTypes', 'CatalogTypeEditor',
        'Datasets', 'DatasetEditor', 'DataImports', 'FeedEditor',
        'Users', 'UserEdit', 'CampaignSettings'
    ]);
    function update() {
        var route = decodeURIComponent((location.hash || '').slice(1));
        document.body.classList.toggle('crm-prototype-section', flagged.has(route));
    }
    window.addEventListener('hashchange', update);
    update();
})();
