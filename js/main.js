applyTheme();
setSrc(store.src === 'course' ? 'course' : 'book');
startPack('quick');
initGuide();
initGuidePost();
initCharts();
initReview();
setMode(['guide','charts','review'].includes(store.mode) ? store.mode : 'trainer');
