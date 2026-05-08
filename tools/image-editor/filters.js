document.addEventListener('DOMContentLoaded', () => {
    const filterIds = ['filterBrightness', 'filterContrast', 'filterSaturation', 'filterGrayscale', 'filterBlur', 'filterSepia'];
    filterIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', updateFilterValueDisplay);
        }
    });
});

function updateFilterValueDisplay(e) {
    const name = e.target.id.replace('filter', '').toLowerCase();
    const displayEl = document.getElementById(name + 'Value');
    if (displayEl) {
        displayEl.textContent = e.target.value;
    }
}

function applyFilters() {
    if (!currentImage) return;
    if (isCropMode) {
        showToast(I18N.t('imageEditor.toast.cropActive'), 'warning');
        return;
    }

    const brightness = parseInt(document.getElementById('filterBrightness').value);
    const contrast = parseInt(document.getElementById('filterContrast').value);
    const saturation = parseInt(document.getElementById('filterSaturation').value);
    const grayscale = parseInt(document.getElementById('filterGrayscale').value);
    const blur = parseFloat(document.getElementById('filterBlur').value);
    const sepia = parseInt(document.getElementById('filterSepia').value);

    const params = {};
    if (brightness !== 100) params.brightness = brightness;
    if (contrast !== 100) params.contrast = contrast;
    if (saturation !== 100) params.saturate = saturation;
    if (grayscale !== 0) params.grayscale = grayscale;
    if (blur !== 0) params.blur = blur;
    if (sepia !== 0) params.sepia = sepia;

    if (Object.keys(params).length === 0) {
        showToast(I18N.t('imageEditor.toast.noFilterApplied'), 'info');
        return;
    }

    saveToHistory({ type: 'filter', ...params });
    replayTo(historyIndex);
    showToast(I18N.t('imageEditor.toast.filterApplied'), 'success');
}

function resetFilters() {
    document.getElementById('filterBrightness').value = 100;
    document.getElementById('filterContrast').value = 100;
    document.getElementById('filterSaturation').value = 100;
    document.getElementById('filterGrayscale').value = 0;
    document.getElementById('filterBlur').value = 0;
    document.getElementById('filterSepia').value = 0;

    ['brightness', 'contrast', 'saturation', 'grayscale', 'blur', 'sepia'].forEach(name => {
        const el = document.getElementById(name + 'Value');
        if (el) {
            el.textContent = (name === 'brightness' || name === 'contrast' || name === 'saturation') ? '100' : '0';
        }
    });
}
