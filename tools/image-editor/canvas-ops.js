/**
 * 纯画布操作函数集
 * 所有函数接收 sourceCanvas 并返回新的 canvas，不依赖外部 DOM 状态。
 */

/**
 * 根据操作对象对源画布应用变换
 * @param {Object} op - 操作描述对象
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @returns {HTMLCanvasElement} 变换后的新画布
 */
function applyOperationToCanvas(op, sourceCanvas) {
    switch (op.type) {
        case 'rotate':
            return rotateCanvas(sourceCanvas, op.degrees);
        case 'flip':
            return flipCanvas(sourceCanvas, op.direction);
        case 'crop':
            return cropCanvas(sourceCanvas, op.x, op.y, op.width, op.height);
        case 'resize':
            return resizeCanvas(sourceCanvas, op.width, op.height);
        case 'filter':
            return filterCanvas(sourceCanvas, op);
        default:
            return sourceCanvas;
    }
}

/**
 * 旋转画布
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {number} degrees - 旋转角度
 * @returns {HTMLCanvasElement} 旋转后的新画布
 */
function rotateCanvas(sourceCanvas, degrees) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    if (Math.abs(degrees) % 180 === 90) {
        tempCanvas.width = sourceCanvas.height;
        tempCanvas.height = sourceCanvas.width;
    } else {
        tempCanvas.width = sourceCanvas.width;
        tempCanvas.height = sourceCanvas.height;
    }

    tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
    tempCtx.rotate(degrees * Math.PI / 180);
    tempCtx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);

    return tempCanvas;
}

/**
 * 翻转画布
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {string} direction - 'horizontal' 或 'vertical'
 * @returns {HTMLCanvasElement} 翻转后的新画布
 */
function flipCanvas(sourceCanvas, direction) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    tempCanvas.width = sourceCanvas.width;
    tempCanvas.height = sourceCanvas.height;

    if (direction === 'horizontal') {
        tempCtx.translate(tempCanvas.width, 0);
        tempCtx.scale(-1, 1);
    } else {
        tempCtx.translate(0, tempCanvas.height);
        tempCtx.scale(1, -1);
    }

    tempCtx.drawImage(sourceCanvas, 0, 0);

    return tempCanvas;
}

/**
 * 裁剪画布
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {number} x - 裁剪起始 X
 * @param {number} y - 裁剪起始 Y
 * @param {number} width - 裁剪宽度
 * @param {number} height - 裁剪高度
 * @returns {HTMLCanvasElement} 裁剪后的新画布
 */
function cropCanvas(sourceCanvas, x, y, width, height) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    tempCanvas.width = width;
    tempCanvas.height = height;

    tempCtx.drawImage(sourceCanvas, x, y, width, height, 0, 0, width, height);

    return tempCanvas;
}

/**
 * 调整画布大小
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {number} width - 目标宽度
 * @param {number} height - 目标高度
 * @returns {HTMLCanvasElement} 调整大小后的新画布
 */
function resizeCanvas(sourceCanvas, width, height) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    tempCanvas.width = width;
    tempCanvas.height = height;

    tempCtx.imageSmoothingEnabled = true;
    tempCtx.imageSmoothingQuality = 'high';
    tempCtx.drawImage(sourceCanvas, 0, 0, width, height);

    return tempCanvas;
}

/**
 * 应用滤镜到画布
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {Object} params - 滤镜参数
 * @returns {HTMLCanvasElement} 应用滤镜后的新画布
 */
function filterCanvas(sourceCanvas, params) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');

    tempCanvas.width = sourceCanvas.width;
    tempCanvas.height = sourceCanvas.height;

    const filters = [];
    if (params.brightness !== undefined) filters.push(`brightness(${params.brightness}%)`);
    if (params.contrast !== undefined) filters.push(`contrast(${params.contrast}%)`);
    if (params.saturate !== undefined) filters.push(`saturate(${params.saturate}%)`);
    if (params.grayscale !== undefined) filters.push(`grayscale(${params.grayscale}%)`);
    if (params.blur !== undefined) filters.push(`blur(${params.blur}px)`);
    if (params.sepia !== undefined) filters.push(`sepia(${params.sepia}%)`);

    tempCtx.filter = filters.join(' ') || 'none';
    tempCtx.drawImage(sourceCanvas, 0, 0);
    tempCtx.filter = 'none';

    return tempCanvas;
}
