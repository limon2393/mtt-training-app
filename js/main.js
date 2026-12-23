progressStore();
applyTheme();
setSrc('course');   // the trainer always grades with the course (RYE) charts, Dec 2026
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
