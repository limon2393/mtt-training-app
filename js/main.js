progressStore();
applyTheme();
setSrc(store.src === 'course' ? 'course' : 'book');
startPack('quick');
initGuide();
initGuidePost();
initCharts();
initReview();
initLearn(); if (typeof initNotes === 'function') initNotes(); if (typeof initRye === 'function') initRye(); if (typeof initRyeFree === 'function') initRyeFree();
initHH();
store.visited = true; save();
initShell(); initHome(); initSim();
{ const st = store.settings.start || 'home'; setMode(st === 'last' ? (NAV_MODES.includes(store.mode) ? store.mode : 'home') : st); }
initAuth();
