import init, { SnakeGame } from './pkg/snake_game.js';

let game = null;
let lastUpdateTime = 0;
const UPDATE_INTERVAL = 100;
let animationId = null;
let highScore = parseInt(localStorage.getItem('snake-high-score'), 10) || 0;
if (isNaN(highScore) || highScore < 0) {
    highScore = 0;
}

const canvas = document.getElementById('gameCanvas');

// Update high score display
document.getElementById('highScoreDisplay').textContent = highScore;

/**
 * Initialize the Snake game and start the game loop.
 * @returns {Promise<void>}
 */
async function initGame() {
    await init();
    
    game = new SnakeGame(canvas);
    window.game = game;
    
    // Hide loading screen
    document.getElementById('loading').classList.add('hidden');
    
    // Start game loop
    gameLoop(0);
}

/**
 * Main game loop using requestAnimationFrame.
 * @param {number} timestamp - The current animation frame timestamp.
 */
function gameLoop(timestamp) {
    if (timestamp - lastUpdateTime >= UPDATE_INTERVAL) {
        const wasGameOver = game.is_game_over();
        game.update();
        
        // Check if game just ended
        if (!wasGameOver && game.is_game_over()) {
            handleGameOver();
        }
        
        lastUpdateTime += UPDATE_INTERVAL;
        // Catch up if severely lagged to avoid burst updates
        if (timestamp - lastUpdateTime > UPDATE_INTERVAL * 2) {
            lastUpdateTime = timestamp;
        }
    }
    
    game.render();
    updateUI();
    
    animationId = requestAnimationFrame(gameLoop);
}

/**
 * Handle game over state: update high score and show overlay.
 */
window.handleGameOver = function handleGameOver() {
    const score = game.get_score();
    const isNewRecord = score > highScore;
    
    if (isNewRecord) {
        highScore = score;
        localStorage.setItem('snake-high-score', highScore);
        document.getElementById('highScoreDisplay').textContent = highScore;
        showToast(I18N.t('snake.toast.newRecord') || '🎉 恭喜！创造了新纪录！', 'success');
    } else {
        showToast((I18N.t('snake.toast.gameOver') || '游戏结束！得分：{{score}}').replace('{{score}}', score), 'info');
    }
    
    // Show game over overlay
    const overlay = document.getElementById('gameOverOverlay');
    document.getElementById('finalScore').textContent = score;
    overlay.classList.remove('hidden');
}

/**
 * Update UI elements (score, length, pause button text).
 */
function updateUI() {
    const score = game.get_score();
    document.getElementById('scoreDisplay').textContent = score;
    document.getElementById('lengthDisplay').textContent = game.get_length();
    
    const pauseBtn = document.getElementById('pauseBtn');
    const pauseText = pauseBtn.querySelector('span');
    if (game.is_paused() && !game.is_game_over()) {
        pauseText.textContent = I18N.t('snake.buttons.resume') || '继续';
    } else {
        pauseText.textContent = I18N.t('snake.buttons.pause') || '暂停';
    }
}

/**
 * Show a temporary toast notification.
 * @param {string} message - The message to display.
 * @param {string} [type='info'] - The toast type (success, error, warning, info).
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

// Keyboard controls
document.addEventListener('keydown', (e) => {
    if (!game || game.is_game_over()) return;
    
    const keyMap = {
        'ArrowUp': 'ArrowUp',
        'ArrowDown': 'ArrowDown',
        'ArrowLeft': 'ArrowLeft',
        'ArrowRight': 'ArrowRight',
        'w': 'w', 'W': 'W',
        's': 's', 'S': 'S',
        'a': 'a', 'A': 'A',
        'd': 'd', 'D': 'D',
        ' ': ' '
    };
    
    if (keyMap[e.key]) {
        // Only prevent default if canvas is focused to avoid blocking page scroll (BUG-12)
        if (document.activeElement === canvas) {
            e.preventDefault();
        }
        game.handle_key(e.key);
        
        // Show toast for pause/resume
        if (e.key === ' ') {
            if (game.is_paused() && !game.is_game_over()) {
                showToast(I18N.t('snake.toast.paused') || '游戏已暂停', 'info');
            } else if (!game.is_game_over()) {
                showToast(I18N.t('snake.toast.resumed') || '游戏继续', 'success');
            }
        }
    }
});

// Touch controls
document.querySelectorAll('.control-btn').forEach(btn => {
    btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (!game) return;
        game.handle_key(btn.dataset.key);
    }, { passive: false });
});

// Pause button
document.getElementById('pauseBtn').addEventListener('click', () => {
    if (!game) return;
    game.handle_key(' ');
    if (game.is_paused() && !game.is_game_over()) {
        showToast(I18N.t('snake.toast.paused') || '游戏已暂停', 'info');
    } else if (!game.is_game_over()) {
        showToast(I18N.t('snake.toast.resumed') || '游戏继续', 'success');
    }
});

// Restart button
document.getElementById('restartBtn').addEventListener('click', () => {
    if (!game) return;
    game.restart();
    document.getElementById('gameOverOverlay').classList.add('hidden');
});

// Game over restart button
document.getElementById('gameOverRestart').addEventListener('click', () => {
    if (!game) return;
    game.restart();
    document.getElementById('gameOverOverlay').classList.add('hidden');
});

// Focus canvas on click to enable keyboard preventDefault when playing
canvas.addEventListener('click', () => {
    canvas.focus();
});

// Initialize i18n when DOM is ready
document.addEventListener('DOMContentLoaded', async function() {
    await I18N.init();
    I18N.initLanguageSwitcher('.language-switcher-container');
    
    // Update dynamic UI when language changes (BUG-9)
    document.addEventListener('i18n:updated', () => {
        updateUI();
    });
    
    // Initialize game after i18n is ready
    initGame().catch(console.error);
});
