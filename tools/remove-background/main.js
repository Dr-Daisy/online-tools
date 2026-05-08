let originalImage = null;
let originalImageData = null;
let isProcessing = false;
let isPickingColor = false;
let pendingProcess = false;
let toleranceDebounceTimer = null;
let toastTimeout = null;
let toastHideTimeout = null;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    // 初始化 i18n
    I18N.init().then(() => {
        I18N.initLanguageSwitcher('.language-switcher-container');
    });

    // 全局粘贴监听
document.addEventListener('paste', handleGlobalPaste);
    
    // 拖拽支持
    setupDragDrop();
});

/**
 * 处理全局粘贴事件，仅当粘贴内容为图片时阻止默认行为
 * @param {ClipboardEvent} e - 粘贴事件
 */
function handleGlobalPaste(e) {
    const items = e.clipboardData.items;
    
    for (let item of items) {
        if (item.type.indexOf('image') !== -1) {
            e.preventDefault();
            const blob = item.getAsFile();
            loadImage(blob).catch(() => {});
            showToast(I18N.t('removeBackground.toast.pasted'), 'success');
            return;
        }
    }
}

/**
 * 设置拖拽上传
 */
function setupDragDrop() {
    const containers = [document.getElementById('originalContainer'), document.getElementById('resultContainer')];
    
    containers.forEach(container => {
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
                loadImage(files[0]).catch(() => {});
            } else if (files.length > 0) {
                showToast(I18N.t('removeBackground.toast.invalidFileType'), 'warning');
            }
        });
    });
}

/**
 * 从剪贴板主动读取图片
 */
async function pasteFromClipboard() {
    try {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
            for (const type of item.types) {
                if (type.startsWith('image/')) {
                    const blob = await item.getType(type);
                    await loadImage(blob);
                    showToast(I18N.t('removeBackground.toast.readClipboard'), 'success');
                    return;
                }
            }
        }
        showToast(I18N.t('removeBackground.toast.noImage'), 'warning');
    } catch (err) {
        console.warn('Clipboard read failed:', err);
        try {
            // 尝试读取文本剪贴板以提供更具体的反馈
            await navigator.clipboard.readText();
            showToast(I18N.t('removeBackground.toast.noImage'), 'warning');
        } catch (err2) {
            showToast(I18N.t('removeBackground.toast.useCtrlV'), 'info');
        }
    }
}

/**
 * 处理文件选择
 * @param {Event} e - 文件选择事件
 */
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
        loadImage(file).catch(() => {});
    } else if (file) {
        showToast(I18N.t('removeBackground.toast.invalidImage'), 'error');
    }
}

/**
 * 加载图片文件
 * @param {File} file - 图片文件
 * @returns {Promise<void>}
 */
function loadImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                originalImage = img;
                displayOriginal(img);
                processImage();
                resolve();
            };
            img.onerror = () => {
                showToast(I18N.t('removeBackground.toast.invalidImage'), 'error');
                reject(new Error('Invalid image file'));
            };
            img.src = e.target.result;
        };
        reader.onerror = () => {
            showToast(I18N.t('removeBackground.toast.invalidImage'), 'error');
            reject(new Error('File read error'));
        };
        reader.readAsDataURL(file);
    });
}

/**
 * 显示原始图片到画布
 * @param {HTMLImageElement} img - 图片元素
 */
function displayOriginal(img) {
    const canvas = document.getElementById('originalCanvas');
    const ctx = canvas.getContext('2d');
    
    // 设置画布尺寸（限制最大尺寸以保证性能）
    const maxSize = 2000;
    let width = img.width;
    let height = img.height;
    let wasResized = false;
    
    if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width *= ratio;
        height *= ratio;
        wasResized = true;
    }
    
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);
    
    // 保存原始数据
    originalImageData = ctx.getImageData(0, 0, width, height);
    
    // 更新 UI
    canvas.classList.remove('hidden');
    document.getElementById('originalPlaceholder').classList.add('hidden');
    document.getElementById('originalContainer').classList.add('has-image');
    document.getElementById('originalInfo').textContent = `${Math.round(width)}×${Math.round(height)}`;
    document.getElementById('statusText').textContent = I18N.t('removeBackground.status.processing');
    
    if (wasResized) {
        showToast(I18N.t('removeBackground.toast.imageResized', { width: Math.round(width), height: Math.round(height) }), 'info');
    }
}

/**
 * 更新设置并重新处理
 */
function updateSettings() {
    const mode = document.getElementById('removeMode').value;
    const colorContainer = document.getElementById('colorPickerContainer');
    
    if (mode === 'color') {
        colorContainer.style.display = 'block';
    } else {
        colorContainer.style.display = 'none';
    }
    
    document.getElementById('toleranceValue').textContent = document.getElementById('tolerance').value;
    
    if (originalImage) {
        if (toleranceDebounceTimer) clearTimeout(toleranceDebounceTimer);
        toleranceDebounceTimer = setTimeout(() => {
            processImage();
        }, 100);
    }
}

/**
 * 从十六进制输入更新颜色
 */
function updateColorFromHex() {
    const hex = document.getElementById('colorHex').value;
    if (/^#[0-9A-F]{6}$/i.test(hex)) {
        document.getElementById('targetColor').value = hex;
        document.querySelector('.color-picker-wrapper').style.backgroundColor = hex;
        processImage();
    } else {
        showToast(I18N.t('removeBackground.toast.invalidHex'), 'error');
    }
}

/**
 * 处理图片：去除背景
 */
function processImage() {
    if (!originalImageData || isProcessing) {
        pendingProcess = true;
        return;
    }
    isProcessing = true;
    pendingProcess = false;
    
    try {
        const canvas = document.getElementById('resultCanvas');
        const ctx = canvas.getContext('2d');
        
        // 设置尺寸
        canvas.width = originalImageData.width;
        canvas.height = originalImageData.height;
        
        // 复制原始数据
        const newImageData = new ImageData(
            new Uint8ClampedArray(originalImageData.data),
            originalImageData.width,
            originalImageData.height
        );
        
        const data = newImageData.data;
        const mode = document.getElementById('removeMode').value;
        const tolerance = parseInt(document.getElementById('tolerance').value);
        const feather = document.getElementById('feather').checked;
        const invert = document.getElementById('invert').checked;
        
        // 获取目标颜色
        let targetR = 255, targetG = 255, targetB = 255;
        if (mode === 'color') {
            const hex = document.getElementById('targetColor').value;
            targetR = parseInt(hex.slice(1, 3), 16);
            targetG = parseInt(hex.slice(3, 5), 16);
            targetB = parseInt(hex.slice(5, 7), 16);
        } else if (mode === 'auto') {
            // 自动检测四角颜色作为背景，跳过透明像素
            const corners = [
                0, 
                (originalImageData.width - 1) * 4,
                (originalImageData.height - 1) * originalImageData.width * 4,
                (originalImageData.height - 1) * originalImageData.width * 4 + (originalImageData.width - 1) * 4
            ];
            let avgR = 0, avgG = 0, avgB = 0, validCorners = 0;
            corners.forEach(idx => {
                if (data[idx + 3] > 0) {
                    avgR += data[idx];
                    avgG += data[idx + 1];
                    avgB += data[idx + 2];
                    validCorners++;
                }
            });
            if (validCorners > 0) {
                targetR = avgR / validCorners;
                targetG = avgG / validCorners;
                targetB = avgB / validCorners;
            }
        }
        
        let transparentPixels = 0;
        const totalPixels = data.length / 4;
        const CHUNK_SIZE = 200000; // 每次处理20万像素
        
        /**
         * 分块处理像素以避免阻塞主线程
         * @param {number} startPixel - 起始像素索引
         */
        function processChunk(startPixel) {
            try {
                const endPixel = Math.min(startPixel + CHUNK_SIZE, totalPixels);
                
                for (let p = startPixel; p < endPixel; p++) {
                    const i = p * 4;
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    
                    // 计算颜色距离
                    const distance = Math.sqrt(
                        Math.pow(r - targetR, 2) + 
                        Math.pow(g - targetG, 2) + 
                        Math.pow(b - targetB, 2)
                    );
                    
                    // 判断是否匹配目标颜色
                    let isMatch = distance <= tolerance;
                    if (invert) isMatch = !isMatch;
                    
                    if (isMatch) {
                        if (feather && distance > tolerance * 0.5) {
                            // 羽化边缘：根据距离计算透明度（已修复反转）
                            const alpha = 255 - Math.min(255, Math.max(0, (distance - tolerance * 0.5) / (tolerance * 0.5) * 255));
                            data[i + 3] = alpha;
                        } else {
                            // 完全透明
                            data[i + 3] = 0;
                            transparentPixels++;
                        }
                    }
                }
                
                if (endPixel < totalPixels) {
                    setTimeout(() => processChunk(endPixel), 0);
                } else {
                    finalizeProcess();
                }
            } catch (err) {
                console.error('Process chunk error:', err);
                showToast(I18N.t('removeBackground.toast.processError'), 'error');
                isProcessing = false;
                if (pendingProcess) {
                    setTimeout(() => processImage(), 0);
                }
            }
        }
        
        /**
         * 完成处理并更新UI
         */
        function finalizeProcess() {
            // 将处理后的数据绘制到画布
            ctx.putImageData(newImageData, 0, 0);
            
            // 更新 UI
            canvas.classList.remove('hidden');
            document.getElementById('resultPlaceholder').classList.add('hidden');
            document.getElementById('resultInfo').textContent = `${canvas.width}×${canvas.height}`;
            document.getElementById('copyBtn').disabled = false;
            document.getElementById('downloadBtn').disabled = false;
            
            const totalPixelsFinal = canvas.width * canvas.height;
            const percent = ((transparentPixels / totalPixelsFinal) * 100).toFixed(1);
            document.getElementById('statusText').textContent = I18N.t('removeBackground.status.completed', { percent: percent });
            document.getElementById('pixelInfo').textContent = I18N.t('removeBackground.status.transparentPixels', { count: transparentPixels.toLocaleString() });
            
            isProcessing = false;
            if (pendingProcess) {
                setTimeout(() => processImage(), 0);
            }
        }
        
        // 小图片直接同步处理，避免不必要的延迟
        if (totalPixels <= CHUNK_SIZE) {
            processChunk(0);
        } else {
            setTimeout(() => processChunk(0), 0);
        }
    } catch (err) {
        console.error('Process image error:', err);
        showToast(I18N.t('removeBackground.toast.processError'), 'error');
        isProcessing = false;
        if (pendingProcess) {
            setTimeout(() => processImage(), 0);
        }
    }
}

/**
 * 复制结果到剪贴板
 */
async function copyToClipboard() {
    if (!originalImage) {
        showToast(I18N.t('removeBackground.toast.uploadFirst'), 'warning');
        return;
    }
    
    const canvas = document.getElementById('resultCanvas');
    
    try {
        canvas.toBlob(async (blob) => {
            if (!blob) {
                showToast(I18N.t('removeBackground.toast.copyError'), 'error');
                return;
            }
            
            try {
                await navigator.clipboard.write([
                    new ClipboardItem({ 'image/png': blob })
                ]);
                showToast(I18N.t('removeBackground.toast.copied'), 'success');
            } catch (err) {
                console.error('Clipboard error:', err);
                showToast(I18N.t('removeBackground.toast.copyError'), 'error');
            }
        }, 'image/png');
    } catch (err) {
        showToast(I18N.t('removeBackground.toast.copyError'), 'error');
    }
}

/**
 * 下载处理后的图片
 */
function downloadImage() {
    if (!originalImage) {
        showToast(I18N.t('removeBackground.toast.uploadFirst'), 'warning');
        return;
    }
    
    const canvas = document.getElementById('resultCanvas');
    const link = document.createElement('a');
    link.download = `transparent_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(I18N.t('removeBackground.toast.downloadStarted'), 'success');
}

/**
 * 显示提示信息
 * @param {string} message - 提示内容
 * @param {string} type - 提示类型：success, error, warning, info
 */
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toastIcon');
    const msg = document.getElementById('toastMessage');
    
    if (toastTimeout) clearTimeout(toastTimeout);
    if (toastHideTimeout) clearTimeout(toastHideTimeout);
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    
    icon.textContent = icons[type] || icons.info;
    msg.textContent = message;
    
    // 移除 hidden 类，然后滑入显示
    toast.classList.remove('hidden');
    toast.classList.remove('translate-x-full');
    
    toastTimeout = setTimeout(() => {
        toast.classList.add('translate-x-full');
        toastHideTimeout = setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, 3000);
}

// 颜色选择器同步
document.getElementById('targetColor').addEventListener('input', (e) => {
    document.querySelector('.color-picker-wrapper').style.backgroundColor = e.target.value;
    document.getElementById('colorHex').value = e.target.value.toUpperCase();
    processImage();
});

// 从图片选取颜色功能
/**
 * 启动取色模式
 */
function startColorPicking() {
    if (!originalImage) {
        showToast(I18N.t('removeBackground.toast.uploadFirst'), 'warning');
        return;
    }
    
    if (isPickingColor) return;
    
    isPickingColor = true;
    const container = document.getElementById('originalContainer');
    const canvas = document.getElementById('originalCanvas');
    const hint = document.getElementById('pickColorHint');
    const btn = document.getElementById('pickColorBtn');
    const preview = document.getElementById('colorPreview');
    
    // 添加视觉反馈
    container.classList.add('picking-cursor');
    hint.classList.remove('hidden');
    btn.classList.add('bg-red-600', 'hover:bg-red-700');
    btn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
    btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg> ' + I18N.t('removeBackground.buttons.cancel');
    btn.onclick = stopColorPicking;
    
    // 添加叠加层动画
    let overlay = container.querySelector('.picking-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'picking-overlay';
        container.appendChild(overlay);
    }
    
    // 绑定点击事件
    canvas.addEventListener('click', handleColorPick);
    canvas.addEventListener('mousemove', handleColorPreview);
    document.addEventListener('keydown', handlePickKeydown);
    
    showToast(I18N.t('removeBackground.toast.pickColorHint'), 'info');
}

/**
 * 停止取色模式
 */
function stopColorPicking() {
    if (!isPickingColor) return;
    
    isPickingColor = false;
    const container = document.getElementById('originalContainer');
    const canvas = document.getElementById('originalCanvas');
    const hint = document.getElementById('pickColorHint');
    const btn = document.getElementById('pickColorBtn');
    const preview = document.getElementById('colorPreview');
    
    container.classList.remove('picking-cursor');
    hint.classList.add('hidden');
    btn.classList.remove('bg-red-600', 'hover:bg-red-700');
    btn.classList.add('bg-blue-600', 'hover:bg-blue-700');
    btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"></path></svg> ' + I18N.t('removeBackground.settings.targetColor.picker');
    btn.onclick = startColorPicking;
    
    // 移除叠加层
    const overlay = container.querySelector('.picking-overlay');
    if (overlay) overlay.remove();
    
    // 隐藏预览
    preview.style.display = 'none';
    
    // 解绑事件
    canvas.removeEventListener('click', handleColorPick);
    canvas.removeEventListener('mousemove', handleColorPreview);
    document.removeEventListener('keydown', handlePickKeydown);
}

/**
 * 处理取色时的键盘事件
 * @param {KeyboardEvent} e - 键盘事件
 */
function handlePickKeydown(e) {
    if (e.key === 'Escape') {
        stopColorPicking();
    }
}

/**
 * 处理取色时的鼠标移动预览
 * @param {MouseEvent} e - 鼠标事件
 */
function handleColorPreview(e) {
    if (!isPickingColor || !originalImageData) return;
    
    const canvas = document.getElementById('originalCanvas');
    const preview = document.getElementById('colorPreview');
    const rect = canvas.getBoundingClientRect();
    
    // 计算实际缩放比例
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    // 获取鼠标在 canvas 上的坐标
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);
    
    // 检查边界
    if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) {
        preview.style.display = 'none';
        return;
    }
    
    // 获取颜色
    const pixelIndex = (y * canvas.width + x) * 4;
    const r = originalImageData.data[pixelIndex];
    const g = originalImageData.data[pixelIndex + 1];
    const b = originalImageData.data[pixelIndex + 2];
    const hex = rgbToHex(r, g, b);
    
    // 更新预览
    preview.style.display = 'block';
    preview.style.left = (e.clientX + 15) + 'px';
    preview.style.top = (e.clientY + 15) + 'px';
    preview.style.backgroundColor = hex;
    preview.setAttribute('data-color', hex.toUpperCase());
}

/**
 * 处理取色点击
 * @param {MouseEvent} e - 鼠标事件
 */
function handleColorPick(e) {
    if (!isPickingColor || !originalImageData) return;
    
    let hex = null;
    try {
        const canvas = document.getElementById('originalCanvas');
        const rect = canvas.getBoundingClientRect();
        
        // 计算实际缩放比例
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        
        // 获取点击位置在 canvas 上的坐标
        const x = Math.floor((e.clientX - rect.left) * scaleX);
        const y = Math.floor((e.clientY - rect.top) * scaleY);
        
        // 检查边界
        if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
        
        // 获取颜色
        const pixelIndex = (y * canvas.width + x) * 4;
        const r = originalImageData.data[pixelIndex];
        const g = originalImageData.data[pixelIndex + 1];
        const b = originalImageData.data[pixelIndex + 2];
        hex = rgbToHex(r, g, b);
        
        // 设置为目标颜色
        document.getElementById('targetColor').value = hex;
        document.querySelector('.color-picker-wrapper').style.backgroundColor = hex;
        document.getElementById('colorHex').value = hex.toUpperCase();
        
        // 切换到指定颜色模式
        document.getElementById('removeMode').value = 'color';
        document.getElementById('colorPickerContainer').style.display = 'block';
        
        // 重新处理图片
        processImage();
    } finally {
        // 停止取色模式
        stopColorPicking();
    }
    
    if (hex) {
        showToast(I18N.t('removeBackground.toast.colorPicked', { color: hex.toUpperCase() }), 'success');
    }
}

/**
 * 将 RGB 转换为十六进制颜色
 * @param {number} r - 红色通道
 * @param {number} g - 绿色通道
 * @param {number} b - 蓝色通道
 * @returns {string} 十六进制颜色字符串
 */
function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}
