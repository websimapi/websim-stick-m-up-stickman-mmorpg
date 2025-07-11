import { gameState, room, minimapCtx } from './game.js';
import { keyMappings, saveKeyMappings } from './player.js';
import { GAME_CONFIG } from './config.js';

export function initUI() {
    setupControlsUI();
    document.getElementById('minimapToggle').addEventListener('click', toggleMinimap);
    document.getElementById('chatToggle').addEventListener('click', toggleChat);
    updateControlsDisplay();
}

function setupControlsUI() {
    document.getElementById('controlsIcon').addEventListener('click', openControlsModal);
    document.getElementById('closeControlsModal').addEventListener('click', closeControlsModal);
    document.getElementById('controlsModal').addEventListener('click', (e) => {
        if (e.target.id === 'controlsModal') {
            closeControlsModal();
        }
    });
}

export function toggleMinimap() {
    const minimap = document.getElementById('minimap');
    const toggleButton = document.getElementById('minimapToggle');
    minimap.classList.toggle('minimized');

    if (minimap.classList.contains('minimized')) {
        toggleButton.textContent = '+';
    } else {
        toggleButton.textContent = '-';
    }
}

export function toggleChat() {
    const chatContainer = document.getElementById('chatContainer');
    const toggleButton = document.getElementById('chatToggle');
    const toggleIcon = toggleButton.querySelector('img');

    chatContainer.classList.toggle('minimized');

    if (chatContainer.classList.contains('minimized')) {
        toggleIcon.src = 'chat-bubble-icon.png';
        toggleIcon.alt = 'O';
    } else {
        toggleIcon.src = 'close-icon.png';
        toggleIcon.alt = 'X';
    }
}

export function toggleGangUI() {
    const gangInfo = document.getElementById('gangInfo');
    if (gangInfo.style.display === 'none' || gangInfo.style.display === '') {
        gangInfo.style.display = 'block';
    } else {
        gangInfo.style.display = 'none';
    }
}

export function updateUI() {
    const currentPresence = room.presence[room.clientId];
    if (!currentPresence) return;
    const peerData = room.peers[room.clientId];
    
    // Update player info
    if(peerData) {
        document.getElementById('playerName').textContent = peerData.username;
        const avatarImg = document.getElementById('playerAvatar');
        if (avatarImg.src !== peerData.avatarUrl) {
            avatarImg.src = peerData.avatarUrl;
        }
    }
    document.getElementById('playerLevel').textContent = currentPresence.level || 1;
    document.getElementById('playerGang').textContent = currentPresence.gang || 'None';
    
    // Update money display in HUD
    document.getElementById('playerMoney').textContent = currentPresence.money || 0;

    // These elements are no longer visible, but we'll keep the logic in case they are re-introduced
    // Update health bar
    const healthPercent = (currentPresence.health / currentPresence.maxHealth) * 100;
    document.getElementById('healthBar').style.width = healthPercent + '%';
    document.getElementById('healthText').textContent = `${currentPresence.health}/${currentPresence.maxHealth}`;
    
    // Update mana bar
    const manaPercent = (currentPresence.mana / currentPresence.maxMana) * 100;
    document.getElementById('manaBar').style.width = manaPercent + '%';
    document.getElementById('manaText').textContent = `${currentPresence.mana}/${currentPresence.maxMana}`;
    
    // Update exp bar
    const expPercent = (currentPresence.exp / currentPresence.expToNext) * 100;
    document.getElementById('expBar').style.width = expPercent + '%';
    document.getElementById('expText').textContent = `${currentPresence.exp}/${currentPresence.expToNext}`;
    
    // Update weapon info
    document.getElementById('currentWeapon').textContent = currentPresence.weapon || 'fists';
    const weaponName = currentPresence.weapon || 'fists';
    const weaponData = GAME_CONFIG.WEAPONS[weaponName] || GAME_CONFIG.WEAPONS.fists;
    document.getElementById('weaponDamage').textContent = weaponData.damage;
}

export function updateControlsDisplay() {
    const controlsList = document.getElementById('controlsList');
    controlsList.innerHTML = '';
    const staticControls = [
        { label: 'Aim & Attack', key: 'Mouse' },
        ...Object.values(keyMappings).map(m => ({ label: m.label, key: m.key.toUpperCase() }))
    ];
    
    staticControls.forEach(control => {
        const div = document.createElement('div');
        div.textContent = `${control.key} - ${control.label}`;
        controlsList.appendChild(div);
    });
}

function openControlsModal() {
    populateKeybindsModal();
    document.getElementById('controlsModal').style.display = 'flex';
}

function closeControlsModal() {
    document.getElementById('controlsModal').style.display = 'none';
}

function populateKeybindsModal() {
    const container = document.getElementById('keybindsContainer');
    container.innerHTML = '';

    Object.entries(keyMappings).forEach(([action, mapping]) => {
        const row = document.createElement('div');
        row.className = 'control-mapping-row';

        const actionLabel = document.createElement('span');
        actionLabel.className = 'control-action';
        actionLabel.textContent = mapping.label;

        const keyButton = document.createElement('button');
        keyButton.className = 'control-key';
        keyButton.textContent = mapping.key.toUpperCase();
        keyButton.dataset.action = action;

        keyButton.addEventListener('click', () => startKeyRebind(keyButton));

        row.appendChild(actionLabel);
        row.appendChild(keyButton);
        container.appendChild(row);
    });
}

function startKeyRebind(button) {
    document.querySelectorAll('.control-key.editing').forEach(el => {
        el.classList.remove('editing');
        el.textContent = keyMappings[el.dataset.action].key.toUpperCase();
    });

    button.classList.add('editing');
    button.textContent = 'Press a key...';

    const handleKeyDown = (event) => {
        event.preventDefault();
        const newKey = event.key.toLowerCase();
        const action = button.dataset.action;

        for (const act in keyMappings) {
            if (keyMappings[act].key === newKey) {
                alert(`Key "${newKey.toUpperCase()}" is already bound to "${keyMappings[act].label}".`);
                button.classList.remove('editing');
                button.textContent = keyMappings[action].key.toUpperCase();
                document.removeEventListener('keydown', handleKeyDown, true);
                return;
            }
        }
        
        keyMappings[action].key = newKey;
        button.classList.remove('editing');
        button.textContent = newKey.toUpperCase();
        
        saveKeyMappings();
        updateControlsDisplay();

        document.removeEventListener('keydown', handleKeyDown, true);
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true, once: true });
}

export function addChatMessage(message, type = 'normal') {
    const chatMessages = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Remove old messages
    while (chatMessages.children.length > 50) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
}

export function getGangColor(gang) {
    switch (gang) {
        case 'red': return '#e74c3c';
        case 'blue': return '#3498db';
        case 'green': return '#2ecc71';
        case 'yellow': return '#f1c40f';
        default: return '#bdc3c7';
    }
}