(() => {
  const paths = {
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2.5"/><path d="M8 6h8v3H8zM8 13h.2M12 13h.2M16 13h.2M8 17h.2M12 17h.2M16 17h.2"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
    phone: '<path d="M4 3h4l2 5-3 2c1.6 3.1 3.8 5.3 7 7l2-3 5 2v4C12 23 1 12 4 3Z"/>',
    parking: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 17V7h4a3.2 3.2 0 0 1 0 6.4H9"/>',
    underground: '<path d="M2 20V5h20v15M5 19v-5l2-5h10l2 5v5M5 14h14M5 18h14M8 16h.8M15 16h.8M3 5h18"/>',
    warehouse: '<path d="M2 21V8l10-5 10 5v13M6 21V10h12v11M6 13h12M6 16h12M2 21h20"/>',
    road: '<path d="m3 21 5-18m13 18L16 3M12 4v2m0 4v3m0 4v4"/>',
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    leads: '<path d="M3 14 6 4h12l3 10v6H3zM3 14h5l2 3h4l2-3h5"/>',
    projects: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 18 5-5 3 3 4-5 6 6"/>',
    prices: '<path d="M7 21V4h7a5 5 0 0 1 0 10H4m0 3h10"/>',
    cms: '<path d="M3 21l1-5L17 3l4 4L8 20zM14 6l4 4m-5 11h8"/>',
    settings: '<path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    logout: '<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    down: '<path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/>',
    refresh: '<path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/>',
    close: '<path d="m5 5 14 14M5 19 19 5"/>',
    expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
    page: '<path d="M5 3h10l4 4v14H5zM9 11h6m-6 4h6"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    prev: '<path d="m15 5-7 7 7 7"/>'
  };
  window.siteIcon = key => paths[key] ? `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>` : '';
  for (const element of document.querySelectorAll('[data-icon]')) {
    element.innerHTML = window.siteIcon(element.dataset.icon);
  }
})();
