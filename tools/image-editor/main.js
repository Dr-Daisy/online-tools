let originalImage = null;
let currentImage = null;
let originalFileType = 'image/png';
let canvas = null;
let ctx = null;
let history = [];
let historyIndex = -1;
let isCropMode = false;
let isDrawingCrop = false;
let isMovingCrop = false;
let isResizingCrop = false;
let cropRect = { x: 0, y: 0, width: 0, height: 0 };
let cropRatio = null;
let cropStartPos = { x: 0, y: 0 };
let cropMoveStart = { x: 0, y: 0, rectX: 0, rectY: 0 };
let resizeHandle = null;

const MAX_HISTORY = 20;
const MAX_DIMENSION = 8192;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    I18N.init().then(() => {
        I18N.initLanguageSwitcher('.language-switcher-container');
    });

    canvas = document.getElementById('editorCanvas');
    ctx = canvas.getContext('2d');

    setupDragDrop();
    setupCanvasCropEvents();
});

function setupDragDrop() {
    const container = document.getElementById('canvasContainer');

    container.addEventListener('dragover', (e) => {
        e.preventDefault();
        container.style.borderColor = '#667eea';
        container.style.background = 'rgba(102, 126, 234, 0.1)';
    });

    container.addEventListener('dragleave', () => {
        container.style.borderColor = '';
        container.style.background = '';
    });

    container.addEventListener('drop', (e) => {
        e.preventDefault();
        container.style.borderColor = '';
        container.style.background = '';
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type.startsWith('image/')) {
            loadImage(files[0]);
        } else if (files.length > 0) {
            showToast(I18N.t('imageEditor.toast.invalidImage'), 'error');
        }
    });
}

// 其他原有函数
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
        loadImage(file);
    } else if (file) {
        showToast(I18N.t('imageEditor.toast.invalidImage'), 'error');
    }
}

function loadImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => {
            showToast(I18N.t('imageEditor.toast.invalidImage'), 'error');
            reject(new Error('File read error'));
        };
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                originalImage = img;
                currentImage = img;
                originalFileType = file.type || 'image/png';

                history = [];
                historyIndex = -1;

                displayImage();
                saveToHistory({ type: 'init', data: canvas.toDataURL() });
                enableTools();
                showToast(I18N.t('imageEditor.toast.imageLoaded'), 'success');
                resolve();
            };
            img.onerror = () => {
                showToast(I18N.t('imageEditor.toast.invalidImage'), 'error');
                reject(new Error('Invalid image'));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function displayImage() {
    if (!currentImage) return;

    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    ctx.drawImage(currentImage, 0, 0, canvas.width, canvas.height);

    canvas.classList.remove('hidden');
    document.getElementById('canvasPlaceholder').classList.add('hidden');
    document.getElementById('canvasContainer').classList.add('has-image');
    document.getElementById('imageInfo').textContent = `${Math.round(canvas.width)}×${Math.round(canvas.height)}`;
    document.getElementById('statusText').textContent = I18N.t('imageEditor.status.ready');

    document.getElementById('resizeWidth').value = canvas.width;
    document.getElementById('resizeHeight').value = canvas.height;
}

function enableTools() {
    document.getElementById('downloadBtn').disabled = false;
    document.getElementById('copyBtn').disabled = false;
    document.getElementById('resetBtn').disabled = false;
    document.getElementById('undoBtn').disabled = historyIndex <= 0;
    const redoBtn = document.getElementById('redoBtn');
    if (redoBtn) redoBtn.disabled = historyIndex >= history.length - 1;
    document.getElementById('rotateLeftBtn').disabled = false;
    document.getElementById('rotateRightBtn').disabled = false;
    document.getElementById('flipHBtn').disabled = false;
    document.getElementById('flipVBtn').disabled = false;
    document.getElementById('cropBtn').disabled = false;
    document.getElementById('ratio1Btn').disabled = false;
    document.getElementById('ratio43Btn').disabled = false;
    document.getElementById('ratio169Btn').disabled = false;
    document.getElementById('ratioFreeBtn').disabled = false;
    document.getElementById('resizeWidth').disabled = false;
    document.getElementById('resizeHeight').disabled = false;
    document.getElementById('resizeBtn').disabled = false;
    const applyFilterBtn = document.getElementById('applyFilterBtn');
    if (applyFilterBtn) applyFilterBtn.disabled = false;
}

function saveToHistory(operation) {
    history = history.slice(0, historyIndex + 1);
    history.push(operation);
    historyIndex++;

    if (history.length > MAX_HISTORY) {
        history.splice(1, 1);
        historyIndex--;
    }

    updateUndoButton();
    updateRedoButton();
}

function undo() {
    if (historyIndex > 0) {
        historyIndex--;
        replayTo(historyIndex);
        showToast(I18N.t('imageEditor.toast.undone'), 'success');
    }
}

function redo() {
    if (historyIndex < history.length - 1) {
        historyIndex++;
        replayTo(historyIndex);
        showToast(I18N.t('imageEditor.toast.redone'), 'success');
    }
}

function replayTo(index) {
    if (index < 0 || index >= history.length) return;

    const initOp = history[0];
    if (!initOp || (initOp.type !== 'init' && !initOp.data)) return;

    const img = new Image();
    img.onload = () => {
        let workCanvas = document.createElement('canvas');
        let workCtx = workCanvas.getContext('2d');

        workCanvas.width = img.width;
        workCanvas.height = img.height;
        workCtx.drawImage(img, 0, 0);

        for (let i = 1; i <= index; i++) {
            workCanvas = applyOperationToCanvas(history[i], workCanvas);
        }

        const finalImg = new Image();
        finalImg.onload = () => {
            currentImage = finalImg;
            displayImage();
            updateUndoButton();
            updateRedoButton();
        };
        finalImg.src = workCanvas.toDataURL();
    };

    img.src = initOp.type === 'init' ? initOp.data : initOp;
}

function updateUndoButton() {
    document.getElementById('undoBtn').disabled = historyIndex <= 0;
}

function updateRedoButton() {
    const redoBtn = document.getElementById('redoBtn');
    if (redoBtn) {
        redoBtn.disabled = historyIndex >= history.length - 1;
    }
}

function resetImage() {
    if (!originalImage) return;

    currentImage = originalImage;
    history = [];
    historyIndex = -1;

    displayImage();
    saveToHistory({ type: 'init', data: canvas.toDataURL() });

    showToast(I18N.t('imageEditor.toast.reset'), 'success');
}

function rotate(degrees) {
    if (!currentImage) return;
    if (isCropMode) {
        showToast(I18N.t('imageEditor.toast.cropActive'), 'warning');
        return;
    }

    saveToHistory({ type: 'rotate', degrees: degrees });
    replayTo(historyIndex);
    showToast(I18N.t('imageEditor.toast.rotated', { degrees: degrees }), 'success');
}

function flip(direction) {
    if (!currentImage) return;
    if (isCropMode) {
        showToast(I18N.t('imageEditor.toast.cropActive'), 'warning');
        return;
    }

    saveToHistory({ type: 'flip', direction: direction });
    replayTo(historyIndex);
    showToast(I18N.t('imageEditor.toast.flipped', { direction: direction }), 'success');
}

function updateResizeHeight() {
    if (!document.getElementById('keepRatio').checked) return;

    const width = parseInt(document.getElementById('resizeWidth').value);
    const ratio = canvas.height / canvas.width;
    document.getElementById('resizeHeight').value = Math.round(width * ratio);
}

function updateResizeWidth() {
    if (!document.getElementById('keepRatio').checked) return;

    const height = parseInt(document.getElementById('resizeHeight').value);
    const ratio = canvas.width / canvas.height;
    document.getElementById('resizeWidth').value = Math.round(height * ratio);
}

function applyResize() {
    if (!currentImage) return;
    if (isCropMode) {
        showToast(I18N.t('imageEditor.toast.cropActive'), 'warning');
        return;
    }

    const newWidth = parseInt(document.getElementById('resizeWidth').value);
    const newHeight = parseInt(document.getElementById('resizeHeight').value);

    if (newWidth < 1 || newHeight < 1) {
        showToast(I18N.t('imageEditor.toast.invalidSize'), 'error');
        return;
    }

    if (newWidth > MAX_DIMENSION || newHeight > MAX_DIMENSION) {
        showToast(I18N.t('imageEditor.toast.sizeTooLarge', { max: MAX_DIMENSION }), 'error');
        return;
    }

    saveToHistory({ type: 'resize', width: newWidth, height: newHeight });
    replayTo(historyIndex);
    showToast(I18N.t('imageEditor.toast.resized'), 'success');
}

// 从剪贴板粘贴图片
async function pasteFromClipboard() {
    try {
        const clipboardItems = await navigator.clipboard.read();
        let imageFound = false;

        for (const item of clipboardItems) {
            for (const type of item.types) {
                if (type.startsWith('image/')) {
                    const blob = await item.getType(type);
                    await loadImage(blob);
                    showToast(I18N.t('imageEditor.toast.pasted'), 'success');
                    imageFound = true;
                    return;
                }
            }
        }

        if (!imageFound) {
            showToast(I18N.t('imageEditor.toast.noImageInClipboard'), 'warning');
        }
    } catch (err) {
        console.error('Paste error:', err);
        showToast(I18N.t('imageEditor.toast.pasteError'), 'error');
    }
}

// 复制图片到剪贴板
async function copyToClipboard() {
    if (!currentImage) return;

    try {
        canvas.toBlob(async (blob) => {
            if (!blob) {
                showToast(I18N.t('imageEditor.toast.copyError'), 'error');
                return;
            }

            try {
                await navigator.clipboard.write([
                    new ClipboardItem({ 'image/png': blob })
                ]);
                showToast(I18N.t('imageEditor.toast.copied'), 'success');
            } catch (err) {
                console.error('Clipboard write error:', err);
                showToast(I18N.t('imageEditor.toast.copyError'), 'error');
            }
        }, 'image/png');
    } catch (err) {
        console.error('Copy error:', err);
        showToast(I18N.t('imageEditor.toast.copyError'), 'error');
    }
}

// 全局粘贴快捷键支持
document.addEventListener('paste', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            e.preventDefault();
            const blob = items[i].getAsFile();
            loadImage(blob);
            showToast(I18N.t('imageEditor.toast.pasted'), 'success');
            return;
        }
    }
});

function downloadImage() {
    if (!currentImage) return;

    const link = document.createElement('a');
    const ext = (originalFileType.split('/')[1] || 'png').replace('jpeg', 'jpg');
    link.download = `edited_${Date.now()}.${ext}`;

    if (originalFileType === 'image/jpeg' || originalFileType === 'image/jpg') {
        link.href = canvas.toDataURL('image/jpeg', 0.92);
    } else if (originalFileType === 'image/webp') {
        link.href = canvas.toDataURL('image/webp', 0.92);
    } else {
        link.href = canvas.toDataURL('image/png');
    }

    link.click();
    showToast(I18N.t('imageEditor.toast.downloadStarted'), 'success');
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toastIcon');
    const msg = document.getElementById('toastMessage');

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    icon.textContent = icons[type] || icons.info;
    msg.textContent = message;

    toast.classList.remove('hidden');
    toast.classList.remove('translate-x-full');

    setTimeout(() => {
        toast.classList.add('translate-x-full');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, 3000);
}
