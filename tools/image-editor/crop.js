/**
 * 裁剪系统事件与逻辑
 * 依赖 main.js 中定义的全局状态变量和函数。
 */

// 设置画布裁剪事件
function setupCanvasCropEvents() {
    const container = document.getElementById('canvasContainer');
    const canvasEl = document.getElementById('editorCanvas');

    container.addEventListener('mousedown', handleContainerMouseDown);
    container.addEventListener('mousemove', handleContainerMouseMove);
    document.addEventListener('mouseup', handleContainerMouseUp);

    container.addEventListener('touchstart', handleContainerTouchStart, { passive: false });
    container.addEventListener('touchmove', handleContainerTouchMove, { passive: false });
    document.addEventListener('touchend', handleContainerMouseUp);

    // 裁剪选择区域的事件
    const selection = document.getElementById('cropSelection');
    selection.addEventListener('mousedown', handleSelectionMouseDown);

    // 调整手柄的事件
    const handles = selection.querySelectorAll('.crop-handle');
    handles.forEach(handle => {
        handle.addEventListener('mousedown', handleResizeMouseDown);
        handle.addEventListener('touchstart', handleTouchResizeStart, { passive: false });
    });
}

function handleContainerMouseDown(e) {
    if (!isCropMode || !currentImage) return;

    const canvasEl = document.getElementById('editorCanvas');
    const rect = canvasEl.getBoundingClientRect();

    e.preventDefault();

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 检查是否点击在 canvas 范围内
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

    isDrawingCrop = true;
    cropStartPos = { x, y };

    // 初始化裁剪区域
    cropRect = { x, y, width: 0, height: 0 };

    // 显示选择框
    const selection = document.getElementById('cropSelection');
    selection.classList.remove('hidden');

    updateCropOverlay();
}

function handleContainerTouchStart(e) {
    if (!isCropMode || !currentImage) return;
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = { clientX: touch.clientX, clientY: touch.clientY, target: e.target };
    handleContainerMouseDown(mouseEvent);
}

function handleContainerMouseMove(e) {
    if (!isCropMode || !currentImage) return;

    const canvasEl = document.getElementById('editorCanvas');
    const rect = canvasEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDrawingCrop) {
        // 正在绘制裁剪区域
        let width = Math.abs(x - cropStartPos.x);
        let height = Math.abs(y - cropStartPos.y);

        // 应用比例约束
        if (cropRatio !== null) {
            if (width / height > cropRatio) {
                width = height * cropRatio;
            } else {
                height = width / cropRatio;
            }
        }

        // 计算左上角位置
        let startX = cropStartPos.x;
        let startY = cropStartPos.y;

        if (x < cropStartPos.x) {
            startX = cropStartPos.x - width;
        }
        if (y < cropStartPos.y) {
            startY = cropStartPos.y - height;
        }

        // 限制在画布范围内
        startX = Math.max(0, Math.min(startX, rect.width - width));
        startY = Math.max(0, Math.min(startY, rect.height - height));
        width = Math.min(width, rect.width - startX);
        height = Math.min(height, rect.height - startY);

        cropRect = { x: startX, y: startY, width, height };
        updateCropOverlay();
        updateCropInfo();
    }

    // 处理移动和调整大小
    handleCropMoveAndResize(e);
}

function handleContainerTouchMove(e) {
    if (!isCropMode || !isDrawingCrop) return;
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = { clientX: touch.clientX, clientY: touch.clientY };
    handleContainerMouseMove(mouseEvent);
}

function handleContainerMouseUp(e) {
    if (isDrawingCrop) {
        isDrawingCrop = false;
        // 如果裁剪区域太小，取消裁剪
        if (cropRect.width < 10 || cropRect.height < 10) {
            cancelCrop();
            showToast(I18N.t('imageEditor.toast.cropTooSmall'), 'warning');
        } else {
            document.getElementById('cropActions').classList.remove('hidden');
            document.getElementById('cropHint').classList.add('hidden');
        }
    }
    isMovingCrop = false;
    isResizingCrop = false;
    resizeHandle = null;
}

function handleSelectionMouseDown(e) {
    if (!isCropMode) return;
    e.stopPropagation();

    isMovingCrop = true;
    cropMoveStart = {
        x: e.clientX,
        y: e.clientY,
        rectX: cropRect.x,
        rectY: cropRect.y
    };
}

function handleResizeMouseDown(e) {
    if (!isCropMode) return;
    e.stopPropagation();

    isResizingCrop = true;
    resizeHandle = e.target.dataset.handle;
    cropMoveStart = {
        x: e.clientX,
        y: e.clientY,
        rectX: cropRect.x,
        rectY: cropRect.y,
        rectW: cropRect.width,
        rectH: cropRect.height
    };
}

function handleTouchResizeStart(e) {
    if (!isCropMode) return;
    e.preventDefault();
    e.stopPropagation();
    const touch = e.touches[0];
    const mouseEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY,
        target: e.target,
        stopPropagation: () => {},
        preventDefault: () => {}
    };
    handleResizeMouseDown(mouseEvent);
}

// 处理移动和调整大小逻辑（在 handleContainerMouseMove 中调用）
function handleCropMoveAndResize(e) {
    if (!isCropMode) return;

    const canvasEl = document.getElementById('editorCanvas');
    const rect = canvasEl.getBoundingClientRect();

    if (isMovingCrop) {
        const dx = e.clientX - cropMoveStart.x;
        const dy = e.clientY - cropMoveStart.y;

        let newX = cropMoveStart.rectX + dx;
        let newY = cropMoveStart.rectY + dy;

        // 限制在画布范围内
        newX = Math.max(0, Math.min(newX, rect.width - cropRect.width));
        newY = Math.max(0, Math.min(newY, rect.height - cropRect.height));

        cropRect.x = newX;
        cropRect.y = newY;
        updateCropOverlay();
    }

    if (isResizingCrop && resizeHandle) {
        const dx = e.clientX - cropMoveStart.x;
        const dy = e.clientY - cropMoveStart.y;

        let newX = cropRect.x;
        let newY = cropRect.y;
        let newW = cropRect.width;
        let newH = cropRect.height;

        if (resizeHandle.includes('e')) {
            newW = Math.max(20, cropMoveStart.rectW + dx);
        }
        if (resizeHandle.includes('w')) {
            newW = Math.max(20, cropMoveStart.rectW - dx);
            newX = cropMoveStart.rectX + (cropMoveStart.rectW - newW);
        }
        if (resizeHandle.includes('s')) {
            newH = Math.max(20, cropMoveStart.rectH + dy);
        }
        if (resizeHandle.includes('n')) {
            newH = Math.max(20, cropMoveStart.rectH - dy);
            newY = cropMoveStart.rectY + (cropMoveStart.rectH - newH);
        }

        // 应用比例约束
        if (cropRatio !== null) {
            if (resizeHandle === 'n' || resizeHandle === 's') {
                newW = newH * cropRatio;
                if (resizeHandle === 'n') {
                    newX = cropMoveStart.rectX + (cropMoveStart.rectW - newW) / 2;
                }
            } else if (resizeHandle === 'e' || resizeHandle === 'w') {
                newH = newW / cropRatio;
                if (resizeHandle === 'w') {
                    newY = cropMoveStart.rectY + (cropMoveStart.rectH - newH) / 2;
                }
            } else {
                // 对角调整
                if (newW / newH > cropRatio) {
                    newW = newH * cropRatio;
                } else {
                    newH = newW / cropRatio;
                }
                if (resizeHandle.includes('w')) {
                    newX = cropMoveStart.rectX + cropMoveStart.rectW - newW;
                }
                if (resizeHandle.includes('n')) {
                    newY = cropMoveStart.rectY + cropMoveStart.rectH - newH;
                }
            }
        }

        // 限制在画布范围内
        if (newX >= 0 && newY >= 0 && newX + newW <= rect.width && newY + newH <= rect.height) {
            cropRect = { x: newX, y: newY, width: newW, height: newH };
            updateCropOverlay();
            updateCropInfo();
        }
    }
}

function updateCropOverlay() {
    const container = document.getElementById('canvasContainer');
    const canvasEl = document.getElementById('editorCanvas');
    const selection = document.getElementById('cropSelection');
    const maskTop = document.getElementById('cropMaskTop');
    const maskBottom = document.getElementById('cropMaskBottom');
    const maskLeft = document.getElementById('cropMaskLeft');
    const maskRight = document.getElementById('cropMaskRight');

    const canvasRect = canvasEl.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const offsetX = canvasRect.left - containerRect.left;
    const offsetY = canvasRect.top - containerRect.top;

    const left = offsetX + cropRect.x;
    const top = offsetY + cropRect.y;

    // 设置选择框位置和大小
    selection.style.left = left + 'px';
    selection.style.top = top + 'px';
    selection.style.width = cropRect.width + 'px';
    selection.style.height = cropRect.height + 'px';

    // 设置遮罩层
    maskTop.style.height = top + 'px';

    maskBottom.style.top = (top + cropRect.height) + 'px';

    maskLeft.style.top = top + 'px';
    maskLeft.style.width = left + 'px';
    maskLeft.style.height = cropRect.height + 'px';

    maskRight.style.top = top + 'px';
    maskRight.style.left = (left + cropRect.width) + 'px';
    maskRight.style.height = cropRect.height + 'px';
}

function updateCropInfo() {
    const canvasEl = document.getElementById('editorCanvas');
    const scaleX = canvasEl.width / canvasEl.getBoundingClientRect().width;
    const scaleY = canvasEl.height / canvasEl.getBoundingClientRect().height;

    const actualWidth = Math.round(cropRect.width * scaleX);
    const actualHeight = Math.round(cropRect.height * scaleY);

    document.getElementById('cropInfo').textContent = `${actualWidth} x ${actualHeight}`;
}

function toggleCropMode() {
    if (isCropMode) {
        cancelCrop();
    } else {
        startCropMode();
    }
}

function startCropMode() {
    if (!currentImage) return;

    isCropMode = true;
    document.getElementById('cropBtn').classList.add('active');
    document.querySelector('#cropBtn span').textContent = I18N.t('imageEditor.tools.crop.cancel');
    document.getElementById('canvasContainer').classList.add('crop-mode');
    document.getElementById('cropOverlayContainer').classList.remove('hidden');
    document.getElementById('cropHint').classList.remove('hidden');

    // 隐藏操作按钮直到开始裁剪
    document.getElementById('cropActions').classList.add('hidden');
    document.getElementById('cropSelection').classList.add('hidden');

    showToast(I18N.t('imageEditor.toast.cropHint'), 'info');
}

function cancelCrop() {
    isCropMode = false;
    isDrawingCrop = false;
    isMovingCrop = false;
    isResizingCrop = false;

    document.getElementById('cropBtn').classList.remove('active');
    document.querySelector('#cropBtn span').textContent = I18N.t('imageEditor.tools.crop.start');
    document.getElementById('canvasContainer').classList.remove('crop-mode');
    document.getElementById('cropOverlayContainer').classList.add('hidden');
    document.getElementById('cropActions').classList.add('hidden');
    document.getElementById('cropSelection').classList.add('hidden');
    document.getElementById('cropHint').classList.add('hidden');

    cropRect = { x: 0, y: 0, width: 0, height: 0 };
}

function applyCrop() {
    if (!isCropMode || cropRect.width < 1 || cropRect.height < 1) return;

    const canvasEl = document.getElementById('editorCanvas');
    const rect = canvasEl.getBoundingClientRect();

    // 计算实际缩放比例
    const scaleX = canvasEl.width / rect.width;
    const scaleY = canvasEl.height / rect.height;

    // 计算实际裁剪坐标
    const actualX = cropRect.x * scaleX;
    const actualY = cropRect.y * scaleY;
    const actualWidth = cropRect.width * scaleX;
    const actualHeight = cropRect.height * scaleY;

    saveToHistory({
        type: 'crop',
        x: actualX,
        y: actualY,
        width: actualWidth,
        height: actualHeight
    });

    cancelCrop();
    replayTo(historyIndex);
    showToast(I18N.t('imageEditor.toast.cropped'), 'success');
}

function setCropRatio(ratio) {
    cropRatio = ratio;

    // 更新按钮状态
    document.getElementById('ratio1Btn').classList.toggle('active', ratio === 1);
    document.getElementById('ratio43Btn').classList.toggle('active', ratio === 4/3);
    document.getElementById('ratio169Btn').classList.toggle('active', ratio === 16/9);
    document.getElementById('ratioFreeBtn').classList.toggle('active', ratio === null);
}
