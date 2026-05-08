// GitHub domains to resolve
const GITHUB_DOMAINS = [
    'github.com',
    'api.github.com',
    'raw.githubusercontent.com',
    'assets-cdn.github.com',
    'github.global.ssl.fastly.net',
    'gist.github.com',
    'codeload.github.com'
];

let resolvedIPs = {};
let isFetching = false;

// Hosts section markers
const HOSTS_START_MARKER = '# GitHub Hosts Start — github-hosts-tool';
const HOSTS_END_MARKER = '# GitHub Hosts End — github-hosts-tool';

// Initialize
document.addEventListener('DOMContentLoaded', async function() {
    await I18N.init();
    I18N.initLanguageSwitcher('.language-switcher-container');
});

/**
 * Validate an IP address (IPv4 or IPv6).
 * @param {string} ip - The IP address to validate.
 * @returns {boolean} True if valid IP.
 */
function isValidIP(ip) {
    if (!ip || typeof ip !== 'string') return false;
    // IPv4 regex
    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4]\d|1?\d{1,2})\.){3}(?:25[0-5]|2[0-4]\d|1?\d{1,2})$/;
    if (ipv4Regex.test(ip)) return true;
    // Basic IPv6 validation (accepts standard formats)
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
    if (ipv6Regex.test(ip)) return true;
    // IPv6 with :: compression
    const ipv6CompressedRegex = /^(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4})*)?::(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4})*)?$/;
    if (ipv6CompressedRegex.test(ip)) return true;
    return false;
}

/**
 * Fetch IP addresses using DNS over HTTPS.
 */
async function fetchGitHubIPs() {
    if (isFetching) return;
    isFetching = true;

    const btn = document.getElementById('fetchBtn');
    const loading = document.getElementById('loadingIndicator');
    const resultsSection = document.getElementById('resultsSection');

    btn.disabled = true;
    loading.classList.remove('hidden');
    loading.classList.add('flex');

    // Clear old command outputs to prevent stale commands (BUG-08)
    document.getElementById('linuxCommand').textContent = '';
    document.getElementById('macosCommand').textContent = '';
    document.getElementById('windowsCommand').textContent = '';
    document.getElementById('hostsContent').textContent = I18N.t('githubhosts.initialHostsContent') || '# 请点击"获取最新 IP"按钮生成 hosts 内容';

    resolvedIPs = {};
    const ipListEl = document.getElementById('ipList');
    ipListEl.innerHTML = '';

    // Create initial status cards
    GITHUB_DOMAINS.forEach(domain => {
        const card = createDomainCard(domain);
        ipListEl.appendChild(card);
    });

    resultsSection.classList.remove('hidden');

    try {
        // Fetch IPs in parallel
        const promises = GITHUB_DOMAINS.map(async (domain) => {
            try {
                const result = await resolveDomain(domain);
                if (!isValidIP(result.ip)) {
                    throw new Error(`Invalid IP returned: ${result.ip}`);
                }
                resolvedIPs[domain] = result.ip;
                updateDomainCard(domain, result.ip, 'success', result.provider);
            } catch (error) {
                resolvedIPs[domain] = null;
                updateDomainCard(domain, null, 'error');
                console.warn(`Failed to resolve ${domain}:`, error.message);
            }
        });

        await Promise.all(promises);

        // Update timestamp
        const now = new Date();
        document.getElementById('lastUpdate').textContent =
            `(${now.toLocaleTimeString()})`;

        // Generate commands
        generateCommands();

        const successCount = Object.values(resolvedIPs).filter(ip => ip !== null).length;
        if (successCount === GITHUB_DOMAINS.length) {
            showToast(I18N.t('githubhosts.toast.allSuccess') || '所有 IP 获取成功', 'success');
        } else if (successCount > 0) {
            showToast(
                I18N.t('githubhosts.toast.partialSuccess', { success: successCount, total: GITHUB_DOMAINS.length })
                    || `成功获取 ${successCount}/${GITHUB_DOMAINS.length} 个 IP`,
                'warning'
            );
        } else {
            showToast(I18N.t('githubhosts.toast.allFailed') || '获取失败，请稍后重试', 'error');
        }
    } catch (error) {
        console.error('fetchGitHubIPs error:', error);
        showToast(I18N.t('githubhosts.toast.allFailed') || '获取失败，请稍后重试', 'error');
    } finally {
        btn.disabled = false;
        loading.classList.add('hidden');
        loading.classList.remove('flex');
        isFetching = false;
    }
}

// DNS over HTTPS providers
const DNS_PROVIDERS = [
    {
        name: 'Cloudflare',
        url: (domain, type) => `https://cloudflare-dns.com/dns-query?name=${domain}&type=${type}`,
        headers: { 'Accept': 'application/dns-json' }
    },
    {
        name: 'Google',
        url: (domain, type) => `https://dns.google/resolve?name=${domain}&type=${type}`,
        headers: { 'Accept': 'application/dns-json' }
    },
    {
        name: 'Quad9',
        url: (domain, type) => `https://dns.quad9.net:5053/dns-query?name=${domain}&type=${type}`,
        headers: { 'Accept': 'application/dns-json' }
    }
];

/**
 * Resolve domain using multiple DNS over HTTPS providers.
 * Tries IPv4 (A) first, then IPv6 (AAAA) if no A record found.
 * @param {string} domain - Domain to resolve.
 * @returns {Promise<{ip: string, provider: string}>} Resolved IP and provider name.
 */
async function resolveDomain(domain) {
    let lastError = null;

    for (const provider of DNS_PROVIDERS) {
        // Try A record first, then AAAA
        for (const recordType of ['A', 'AAAA']) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

                const response = await fetch(provider.url(domain, recordType), {
                    headers: provider.headers,
                    signal: controller.signal
                });

                if (!response.ok) {
                    clearTimeout(timeoutId);
                    throw new Error(`${provider.name} DNS query failed: ${response.status}`);
                }

                const data = await response.json();
                clearTimeout(timeoutId);

                if (data.Answer && data.Answer.length > 0) {
                    const typeFilter = recordType === 'A' ? 1 : 28;
                    const record = data.Answer.find(r => r.type === typeFilter);
                    if (record && record.data) {
                        console.log(`✅ ${domain} resolved via ${provider.name} (${recordType}): ${record.data}`);
                        return { ip: record.data, provider: provider.name };
                    }
                }

                throw new Error(`${provider.name}: No ${recordType} record found`);
            } catch (error) {
                console.warn(`❌ ${provider.name} (${recordType}) failed for ${domain}:`, error.message);
                lastError = error;
                // Continue to next provider/type
            }
        }
    }

    // All providers failed
    throw new Error(`All DNS providers failed for ${domain}: ${lastError?.message}`);
}

/**
 * Create domain card element.
 * @param {string} domain - Domain name.
 * @returns {HTMLElement} The card element.
 */
function createDomainCard(domain) {
    const div = document.createElement('div');
    div.id = `card-${domain}`;
    div.className = 'domain-card bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between';
    div.innerHTML = `
        <div class="flex items-center gap-3">
            <span class="status-indicator status-loading" id="status-${domain}"></span>
            <span class="font-medium text-slate-700">${domain}</span>
        </div>
        <span class="text-slate-400 text-sm" id="ip-${domain}">${I18N.t('githubhosts.resolving') || '解析中...'}</span>
    `;
    return div;
}

/**
 * Update domain card with result.
 * @param {string} domain - Domain name.
 * @param {string|null} ip - Resolved IP or null.
 * @param {string} status - 'success' or 'error'.
 * @param {string|null} providerName - Provider name.
 */
function updateDomainCard(domain, ip, status, providerName = null) {
    const statusEl = document.getElementById(`status-${domain}`);
    const ipEl = document.getElementById(`ip-${domain}`);

    statusEl.className = `status-indicator status-${status}`;

    if (status === 'success' && ip) {
        ipEl.textContent = '';
        const ipBadge = document.createElement('span');
        ipBadge.className = 'ip-badge px-2 py-1 rounded';
        ipBadge.textContent = ip;
        ipEl.appendChild(ipBadge);
        if (providerName) {
            const providerSpan = document.createElement('span');
            providerSpan.className = 'text-xs text-slate-400 ml-2';
            providerSpan.textContent = `via ${providerName}`;
            ipEl.appendChild(providerSpan);
        }
    } else {
        ipEl.textContent = '';
        const errorSpan = document.createElement('span');
        errorSpan.className = 'text-red-500';
        errorSpan.textContent = I18N.t('githubhosts.fetchFailed') || '获取失败';
        ipEl.appendChild(errorSpan);
    }
}

/**
 * Generate commands for all platforms.
 */
function generateCommands() {
    const validEntries = Object.entries(resolvedIPs).filter(([domain, ip]) => ip !== null && isValidIP(ip));

    if (validEntries.length === 0) {
        const noValidMsg = I18N.t('githubhosts.noValidIP') || '未能获取到有效的 IP 地址，请稍后重试';
        document.getElementById('linuxCommand').textContent = `# ${noValidMsg}`;
        document.getElementById('macosCommand').textContent = `# ${noValidMsg}`;
        document.getElementById('windowsCommand').textContent = `REM ${noValidMsg}`;
        return;
    }

    // Linux command
    const linuxLines = [
        '#!/bin/bash',
        '# GitHub Hosts 更新脚本',
        '',
        '# 备份原 hosts 文件',
        'sudo cp /etc/hosts /etc/hosts.bak.$(date +%Y%m%d_%H%M%S)',
        '',
        '# 删除旧的 GitHub 相关条目',
        `sudo sed -i "/${HOSTS_START_MARKER}/,/${HOSTS_END_MARKER}/d" /etc/hosts`,
        '',
        '# 添加新的 GitHub 条目',
        `echo "${HOSTS_START_MARKER}" | sudo tee -a /etc/hosts > /dev/null`
    ];

    validEntries.forEach(([domain, ip]) => {
        linuxLines.push(`echo "${ip} ${domain}" | sudo tee -a /etc/hosts > /dev/null`);
    });

    linuxLines.push(`echo "${HOSTS_END_MARKER}" | sudo tee -a /etc/hosts > /dev/null`);
    linuxLines.push('');
    linuxLines.push('# 刷新 DNS 缓存（不同发行版命令不同）');
    linuxLines.push('# Ubuntu/Debian: sudo systemctl restart systemd-resolved');
    linuxLines.push('# CentOS/RHEL: sudo systemctl restart NetworkManager');
    linuxLines.push('echo "Hosts 文件已更新！"');

    document.getElementById('linuxCommand').textContent = linuxLines.join('\n');

    // macOS command
    const macosLines = [
        '#!/bin/bash',
        '# GitHub Hosts 更新脚本',
        '',
        '# 备份原 hosts 文件',
        'sudo cp /etc/hosts /etc/hosts.bak.$(date +%Y%m%d_%H%M%S)',
        '',
        '# 删除旧的 GitHub 相关条目',
        `sudo sed -i "" "/${HOSTS_START_MARKER}/,/${HOSTS_END_MARKER}/d" /etc/hosts`,
        '',
        '# 添加新的 GitHub 条目',
        `echo "${HOSTS_START_MARKER}" | sudo tee -a /etc/hosts > /dev/null`
    ];

    validEntries.forEach(([domain, ip]) => {
        macosLines.push(`echo "${ip} ${domain}" | sudo tee -a /etc/hosts > /dev/null`);
    });

    macosLines.push(`echo "${HOSTS_END_MARKER}" | sudo tee -a /etc/hosts > /dev/null`);
    macosLines.push('');
    macosLines.push('# 刷新 DNS 缓存');
    macosLines.push('sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder');
    macosLines.push('echo "Hosts 文件已更新！"');

    document.getElementById('macosCommand').textContent = macosLines.join('\n');

    // Windows command
    const windowsLines = [
        '@echo off',
        'REM GitHub Hosts 更新脚本',
        'REM 请以管理员身份运行此脚本',
        '',
        'REM 备份原 hosts 文件',
        'for /f "tokens=2-4 delims=/ " %%a in ("%date%") do (set mydate=%%c%%a%%b)',
        'for /f "tokens=1-2 delims=/:" %%a in ("%time%") do (set mytime=%%a%%b)',
        'copy "%SystemRoot%\\System32\\drivers\\etc\\hosts" "%SystemRoot%\\System32\\drivers\\etc\\hosts.bak.%mydate%_%mytime%"',
        '',
        'REM 删除旧的 GitHub 相关条目',
        'powershell -NoProfile -Command "$content=Get-Content \'%SystemRoot%\\System32\\drivers\\etc\\hosts\'; $inBlock=$false; $out=@(); foreach ($line in $content) { if ($line -match \'GitHub Hosts Start — github-hosts-tool\') { $inBlock=$true; continue } if ($line -match \'GitHub Hosts End — github-hosts-tool\') { $inBlock=$false; continue } if (-not $inBlock) { $out+=$line } }; $out | Out-File -Encoding UTF8 \'%TEMP%\\hosts.tmp\'"',
        'move /Y "%TEMP%\\hosts.tmp" "%SystemRoot%\\System32\\drivers\\etc\\hosts"',
        '',
        'REM 添加新的 GitHub 条目',
        'echo ' + HOSTS_START_MARKER + ' >> "%SystemRoot%\\System32\\drivers\\etc\\hosts"'
    ];

    validEntries.forEach(([domain, ip]) => {
        windowsLines.push(`echo ${ip} ${domain} >> "%SystemRoot%\\System32\\drivers\\etc\\hosts"`);
    });

    windowsLines.push('echo ' + HOSTS_END_MARKER + ' >> "%SystemRoot%\\System32\\drivers\\etc\\hosts"');
    windowsLines.push('');
    windowsLines.push('REM 刷新 DNS 缓存');
    windowsLines.push('ipconfig /flushdns');
    windowsLines.push('echo Hosts 文件已更新！');
    windowsLines.push('pause');

    document.getElementById('windowsCommand').textContent = windowsLines.join('\n');

    // Hosts file content
    const hostsLines = [
        HOSTS_START_MARKER,
        '# Generated at ' + new Date().toLocaleString()
    ];

    validEntries.forEach(([domain, ip]) => {
        hostsLines.push(`${ip} ${domain}`);
    });

    hostsLines.push(HOSTS_END_MARKER);

    document.getElementById('hostsContent').textContent = hostsLines.join('\n');
}

/**
 * Switch platform tab.
 * @param {string} platform - Platform name ('linux', 'macos', 'windows').
 */
function switchTab(platform) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.getElementById(`tab-${platform}`).classList.add('active');

    // Update content
    document.querySelectorAll('.command-content').forEach(content => {
        content.classList.add('hidden');
    });
    document.getElementById(`content-${platform}`).classList.remove('hidden');
}

/**
 * Copy command to clipboard.
 * @param {string} platform - Platform name.
 */
async function copyCommand(platform) {
    const command = document.getElementById(`${platform}Command`).textContent;

    if (!command || command.includes(I18N.t('githubhosts.noValidIP') || '未能获取到有效的 IP')) {
        showToast(I18N.t('githubhosts.toast.noCommand') || '没有可复制的命令', 'error');
        return;
    }

    let copied = false;

    try {
        await navigator.clipboard.writeText(command);
        copied = true;
    } catch (e) {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = command;
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
    }

    if (copied) {
        // Show copied state
        const btn = document.querySelector(`#content-${platform} .copy-btn`);
        const originalText = btn.querySelector('.copy-text').textContent;
        btn.classList.add('copied');
        btn.querySelector('.copy-text').textContent = I18N.t('githubhosts.copied') || '已复制';

        setTimeout(() => {
            btn.classList.remove('copied');
            btn.querySelector('.copy-text').textContent = originalText;
        }, 2000);

        showToast(I18N.t('githubhosts.toast.copied') || '命令已复制到剪贴板', 'success');
    } else {
        showToast(I18N.t('githubhosts.toast.copyFailed') || '复制失败，请重试', 'error');
    }
}

/**
 * Copy hosts content to clipboard.
 */
async function copyHostsContent() {
    const content = document.getElementById('hostsContent').textContent;

    if (!content || content.includes(I18N.t('githubhosts.initialHostsContent') || '请点击')) {
        showToast(I18N.t('githubhosts.toast.noContent') || '没有可复制的内容', 'error');
        return;
    }

    let copied = false;

    try {
        await navigator.clipboard.writeText(content);
        copied = true;
    } catch (e) {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = content;
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
    }

    if (copied) {
        // Show copied state
        const btn = document.querySelector('#hostsContent').closest('.bg-slate-900').querySelector('.copy-btn');
        const originalText = btn.querySelector('.copy-text').textContent;
        btn.classList.add('copied');
        btn.querySelector('.copy-text').textContent = I18N.t('githubhosts.copied') || '已复制';

        setTimeout(() => {
            btn.classList.remove('copied');
            btn.querySelector('.copy-text').textContent = originalText;
        }, 2000);

        showToast(I18N.t('githubhosts.toast.hostsCopied') || 'Hosts 内容已复制到剪贴板', 'success');
    } else {
        showToast(I18N.t('githubhosts.toast.copyFailed') || '复制失败，请重试', 'error');
    }
}

/**
 * Show toast notification.
 * @param {string} message - Message to display.
 * @param {string} type - Toast type ('success', 'error', 'warning', 'info').
 */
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
