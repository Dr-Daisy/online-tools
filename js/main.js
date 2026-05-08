/**
 * 工具箱主页脚本
 * 功能：自动加载工具列表、搜索、标签筛选
 */

// 全局状态
const state = {
    tools: [],
    filteredTools: [],
    allTags: [],
    activeTag: null,
    searchQuery: ''
};

// DOM 元素
const elements = {
    toolsGrid: document.getElementById('toolsGrid'),
    searchInput: document.getElementById('searchInput'),
    filterTags: document.getElementById('filterTags'),
    stats: document.getElementById('stats'),
    emptyState: document.getElementById('emptyState')
};

/**
 * 初始化应用
 */
async function init() {
    try {
        // 初始化国际化
        await I18N.init();

        // 初始化语言切换器
        I18N.initLanguageSwitcher('.language-switcher-container');

        await loadTools();
        extractAllTags();
        setupEventListeners();
        render();

        // 监听语言变化事件，重新渲染
        document.addEventListener('i18n:updated', () => {
            render();
        });
    } catch (error) {
        console.error('初始化失败:', error);
        showError(I18N.t('error.loadFailed'));
    }
}

/**
 * 从 tools.json 加载工具列表
 */
async function loadTools() {
    try {
        const response = await fetch('tools.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        state.tools = data.tools || [];
        state.filteredTools = [...state.tools];
    } catch (error) {
        console.error('加载 tools.json 失败:', error);
        // 如果加载失败，使用空数组
        state.tools = [];
        state.filteredTools = [];
        throw error;
    }
}

/**
 * 提取所有唯一的标签
 */
function extractAllTags() {
    const tagSet = new Set();
    state.tools.forEach(tool => {
        if (tool.tags && Array.isArray(tool.tags)) {
            tool.tags.forEach(tag => tagSet.add(tag));
        }
    });
    state.allTags = Array.from(tagSet).sort();
}

/**
 * 设置事件监听器
 */
function setupEventListeners() {
    // 搜索输入防抖
    let debounceTimer;
    elements.searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            handleSearch(e);
        }, 150);
    });

    // 事件委托处理标签点击
    elements.filterTags.addEventListener('click', (e) => {
        const tagBtn = e.target.closest('.tag');
        if (tagBtn) {
            const tag = tagBtn.getAttribute('data-tag');
            handleTagClick(tag);
        }
    });
}

/**
 * 处理搜索
 */
function handleSearch(e) {
    const rawValue = e.target.value;
    const maxLength = 100;
    if (rawValue.length > maxLength) {
        e.target.value = rawValue.slice(0, maxLength);
    }
    state.searchQuery = e.target.value.trim().toLowerCase();
    filterTools();
    render();
}

/**
 * 处理标签点击
 * @param {string} tag - 被点击的标签
 */
function handleTagClick(tag) {
    if (state.activeTag === tag) {
        // 如果点击的是当前激活的标签，则取消筛选
        state.activeTag = null;
    } else {
        state.activeTag = tag;
    }
    filterTools();
    render();
}

/**
 * 筛选工具
 */
function filterTools() {
    state.filteredTools = state.tools.filter(tool => {
        // 标签筛选
        if (state.activeTag && (!tool.tags || !tool.tags.includes(state.activeTag))) {
            return false;
        }

        // 搜索筛选
        if (state.searchQuery) {
            const searchFields = [
                tool.name || '',
                tool.description || '',
                ...(tool.tags || [])
            ];
            const match = searchFields.some(field =>
                field.toLowerCase().includes(state.searchQuery)
            );
            if (!match) return false;
        }

        return true;
    });
}

/**
 * 渲染整个页面
 */
function render() {
    renderFilterTags();
    renderTools();
    renderStats();
}

/**
 * 渲染筛选标签
 */
function renderFilterTags() {
    if (state.allTags.length === 0) {
        elements.filterTags.innerHTML = '';
        return;
    }

    const tagsHtml = state.allTags.map(tag => {
        const isActive = state.activeTag === tag;
        // 使用 i18n 翻译标签
        const displayTag = I18N.t(`tags.${tag}`) !== `tags.${tag}` ? I18N.t(`tags.${tag}`) : tag;
        return `
            <button class="tag ${isActive ? 'active' : ''}"
                    data-tag="${escapeHtml(tag)}">
                ${escapeHtml(displayTag)}
            </button>
        `;
    }).join('');

    elements.filterTags.innerHTML = tagsHtml;
}

/**
 * 渲染工具卡片
 */
function renderTools() {
    if (state.filteredTools.length === 0) {
        elements.toolsGrid.innerHTML = '';
        elements.toolsGrid.style.display = 'none';
        elements.emptyState.style.display = 'block';
        return;
    }

    elements.toolsGrid.style.display = 'grid';
    elements.emptyState.style.display = 'none';

    const toolsHtml = state.filteredTools.map(tool => createToolCard(tool)).join('');
    elements.toolsGrid.innerHTML = toolsHtml;
}

/**
 * 验证 URL 是否安全（仅允许相对路径和 http/https 协议）
 * @param {string} url - 待验证的 URL
 * @returns {boolean} 是否为安全 URL
 */
function isSafeUrl(url) {
    if (!url) {
        return false;
    }
    try {
        const parsed = new URL(url, window.location.href);
        // 如果原始 URL 包含协议头，则只允许 http: 和 https:
        if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        }
        return true;
    } catch {
        return false;
    }
}

/**
 * 创建工具卡片 HTML
 * @param {object} tool - 工具对象
 * @returns {string} 工具卡片 HTML 字符串
 */
function createToolCard(tool) {
    const tagsHtml = (tool.tags || []).map(tag => {
        // 使用 i18n 翻译标签
        const displayTag = I18N.t(`tags.${tag}`) !== `tags.${tag}` ? I18N.t(`tags.${tag}`) : tag;
        return `<span class="tool-tag">${escapeHtml(displayTag)}</span>`;
    }).join('');

    // 使用 i18n 翻译工具名称和描述
    const i18nNameKey = `tools.${tool.id}.name`;
    const i18nDescKey = `tools.${tool.id}.description`;

    let displayName = I18N.t(i18nNameKey) !== i18nNameKey ? I18N.t(i18nNameKey) : tool.name;
    if (!displayName) displayName = tool.id || 'Untitled Tool';

    let displayDesc = I18N.t(i18nDescKey) !== i18nDescKey ? I18N.t(i18nDescKey) : tool.description;
    if (!displayDesc) displayDesc = '';

    const safePath = isSafeUrl(tool.path) ? tool.path : '#';

    return `
        <a href="${escapeHtml(safePath)}" class="tool-card" data-tool-id="${escapeHtml(tool.id)}">
            <div class="tool-header">
                <div class="tool-icon">${escapeHtml(tool.icon || '🔧')}</div>
                <h3 class="tool-title">${escapeHtml(displayName)}</h3>
            </div>
            <p class="tool-description">${escapeHtml(displayDesc)}</p>
            <div class="tool-tags">${tagsHtml}</div>
        </a>
    `;
}

/**
 * 渲染统计信息
 */
function renderStats() {
    const total = state.tools.length;
    const filtered = state.filteredTools.length;

    let statsText = '';
    if (filtered === total) {
        statsText = I18N.t('stats.total', { count: total });
    } else {
        statsText = I18N.t('stats.filtered', { filtered, total });
    }

    if (state.activeTag) {
        // 使用 i18n 翻译标签
        const displayTag = I18N.t(`tags.${state.activeTag}`) !== `tags.${state.activeTag}` ? I18N.t(`tags.${state.activeTag}`) : state.activeTag;
        statsText += ` · ${I18N.t('stats.tag', { tag: displayTag })}`;
    }

    elements.stats.textContent = statsText;
}

/**
 * HTML 转义，防止 XSS
 * @param {*} text - 待转义的文本
 * @returns {string} 转义后的 HTML 字符串
 */
function escapeHtml(text) {
    if (text == null) {
        return '';
    }
    const str = String(text);
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

/**
 * 显示错误信息
 * @param {string} message - 错误消息
 */
function showError(message) {
    const errorTitle = I18N.t('empty.errorTitle');
    const titleText = errorTitle !== 'empty.errorTitle' ? errorTitle : '出错了';
    elements.toolsGrid.innerHTML = `
        <div class="empty-state" style="display: block;">
            <div class="empty-icon">⚠️</div>
            <h3>${escapeHtml(titleText)}</h3>
            <p>${escapeHtml(message)}</p>
        </div>
    `;
    elements.toolsGrid.style.display = 'block';
    elements.emptyState.style.display = 'none';
}

/**
 * 自动发现新工具（可选功能）
 * 尝试扫描 tools 目录，发现未在 tools.json 中注册的工具
 */
async function autoDiscoverTools() {
    // 注意：纯静态页面无法直接扫描目录
    // 这个功能需要在构建时或服务器端完成
    // 这里提供一个占位函数，用于未来扩展
    console.log('自动发现功能需要在构建时或配合服务器端实现');
}

/**
 * 导出工具列表（供其他脚本使用）
 */
window.getToolsList = () => state.tools;

// 启动应用
document.addEventListener('DOMContentLoaded', init);
