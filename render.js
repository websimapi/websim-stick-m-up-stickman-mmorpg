import * as THREE from 'three';
import { gameState, player, camera, minimapCtx, room } from './game.js';
import { GAME_CONFIG } from './config.js';
import { getGangColor } from './ui.js';

// Three.js Variables
let scene, threeCamera, renderer, groundPlane;
export let raycaster;
const threePlayers = {};
const threeBullets = {};
const threeWorldItems = {};
const threeBuildings = {};
const playerHeight = 25;

export function initRenderer(canvas) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2a2a);

    threeCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 5000);
    threeCamera.position.set(0, 400, 200);
    
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 300, 200);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.left = -1000;
    directionalLight.shadow.camera.right = 1000;
    directionalLight.shadow.camera.top = 1000;
    directionalLight.shadow.camera.bottom = -1000;
    scene.add(directionalLight);

    // Ground
    groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const groundGeo = new THREE.PlaneGeometry(GAME_CONFIG.WORLD_WIDTH, GAME_CONFIG.WORLD_HEIGHT);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x3a3a3a });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(GAME_CONFIG.WORLD_WIDTH / 2, -1, GAME_CONFIG.WORLD_HEIGHT / 2);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const grid = new THREE.GridHelper(Math.max(GAME_CONFIG.WORLD_WIDTH, GAME_CONFIG.WORLD_HEIGHT), 100);
    grid.position.set(GAME_CONFIG.WORLD_WIDTH / 2, 0, GAME_CONFIG.WORLD_HEIGHT / 2);
    scene.add(grid);

    // Buildings
    const buildingMat = new THREE.MeshLambertMaterial({ color: 0x34495e });
    GAME_CONFIG.BUILDINGS.forEach((building, i) => {
        const buildingHeight = Math.random() * 100 + 50;
        const buildingGeo = new THREE.BoxGeometry(building.width, buildingHeight, building.height);
        const buildingMesh = new THREE.Mesh(buildingGeo, buildingMat);
        buildingMesh.castShadow = true;
        buildingMesh.receiveShadow = true;
        buildingMesh.position.set(building.x + building.width/2, buildingHeight/2, building.y + building.height/2);
        scene.add(buildingMesh);
        threeBuildings[`building_${i}`] = buildingMesh;
    });

    raycaster = new THREE.Raycaster();
    
    window.addEventListener('resize', resizeRenderer);
}

function resizeRenderer() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (renderer) {
        renderer.setSize(width, height);
    }
    if (threeCamera) {
        threeCamera.aspect = width / height;
        threeCamera.updateProjectionMatrix();
    }
}

export function updateCamera() {
    // 2D camera for logic
    camera.x = player.x - window.innerWidth / 2;
    camera.y = player.y - window.innerHeight / 2;
    
    // Clamp 2D camera to world bounds
    camera.x = Math.max(0, Math.min(GAME_CONFIG.WORLD_WIDTH - window.innerWidth, camera.x));
    camera.y = Math.max(0, Math.min(GAME_CONFIG.WORLD_HEIGHT - window.innerHeight, camera.y));

    // 3D camera follows player
    if (threeCamera) {
        const targetPosition = new THREE.Vector3(player.x, 0, player.y);
        const cameraOffset = new THREE.Vector3(0, 450, 250);
        
        const idealPosition = targetPosition.clone().add(cameraOffset);

        threeCamera.position.lerp(idealPosition, 0.05);
        threeCamera.lookAt(targetPosition);
    }
}

export function render() {
    // Sync game state with 3D scene
    syncPlayers();
    syncBullets();
    syncWorldItems();
    
    // Render 3D scene
    if (renderer && scene && threeCamera) {
        renderer.render(scene, threeCamera);
    }
    
    // Draw UI elements like minimap
    drawMinimap();
}

function createPlayerModel(playerData) {
    const group = new THREE.Group();
    const gangColor = new THREE.Color(getGangColor(playerData.gang));

    // Body
    const bodyGeo = new THREE.CapsuleGeometry(10, playerHeight, 4, 8);
    const bodyMat = new THREE.MeshLambertMaterial({ color: gangColor });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // "Face" indicator
    const faceGeo = new THREE.PlaneGeometry(8, 8);
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.set(0, 10, 10.1);
    group.add(faceMesh);

    // Health bar sprite
    const healthBar = createHealthBarSprite();
    healthBar.position.y = playerHeight + 15;
    group.add(healthBar);
    group.healthBar = healthBar;

    group.position.set(playerData.x, playerHeight / 2, playerData.y);
    scene.add(group);
    return group;
}

function createHealthBarSprite() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 16;
    const context = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(50, 6, 1);
    sprite.canvas = canvas;
    sprite.context = context;
    return sprite;
}

function updateHealthBar(sprite, health, maxHealth) {
    const { context, canvas } = sprite;
    const healthPercent = health / maxHealth;
    
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    context.fillStyle = '#333';
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Fill
    context.fillStyle = healthPercent > 0.5 ? '#2ecc71' : healthPercent > 0.25 ? '#f39c12' : '#e74c3c';
    context.fillRect(0, 0, canvas.width * healthPercent, canvas.height);

    sprite.material.map.needsUpdate = true;
}

function syncPlayers() {
    const seenPlayers = new Set();
    Object.entries(gameState.players).forEach(([clientId, playerData]) => {
        if (!playerData || playerData.health <= 0) {
            if (threePlayers[clientId]) {
                scene.remove(threePlayers[clientId]);
                delete threePlayers[clientId];
            }
            return;
        }
        seenPlayers.add(clientId);

        if (!threePlayers[clientId]) {
            threePlayers[clientId] = createPlayerModel(playerData);
        }

        const model = threePlayers[clientId];
        model.position.set(playerData.x, playerHeight / 2, playerData.y);
        model.rotation.y = playerData.angle;

        // Update health bar
        updateHealthBar(model.healthBar, playerData.health, playerData.maxHealth);
    });

    // Remove players that have disconnected
    Object.keys(threePlayers).forEach(clientId => {
        if (!seenPlayers.has(clientId)) {
            scene.remove(threePlayers[clientId]);
            delete threePlayers[clientId];
        }
    });
}

function syncBullets() {
    const seenBullets = new Set();
    Object.entries(gameState.bullets || {}).forEach(([bulletId, bulletData]) => {
        seenBullets.add(bulletId);

        if (!threeBullets[bulletId]) {
            const geo = new THREE.SphereGeometry(3, 8, 8);
            const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            threeBullets[bulletId] = new THREE.Mesh(geo, mat);
            scene.add(threeBullets[bulletId]);
        }
        threeBullets[bulletId].position.set(bulletData.x, playerHeight / 2, bulletData.y);
    });

    Object.keys(threeBullets).forEach(bulletId => {
        if (!seenBullets.has(bulletId)) {
            scene.remove(threeBullets[bulletId]);
            delete threeBullets[bulletId];
        }
    });
}

function syncWorldItems() {
    const seenItems = new Set();
    Object.entries(gameState.worldItems || {}).forEach(([itemId, item]) => {
        if (item.respawnTime > Date.now()) {
            if (threeWorldItems[itemId]) {
                scene.remove(threeWorldItems[itemId]);
                delete threeWorldItems[itemId];
            }
            return;
        }
        seenItems.add(itemId);

        if (!threeWorldItems[itemId]) {
            let geo, mat;
            if (item.type === 'weapon') {
                geo = new THREE.BoxGeometry(20, 10, 5);
                mat = new THREE.MeshLambertMaterial({ color: 0xe74c3c });
            } else {
                geo = new THREE.CylinderGeometry(8, 8, 3, 16);
                mat = new THREE.MeshLambertMaterial({ color: 0xf1c40f });
            }
            threeWorldItems[itemId] = new THREE.Mesh(geo, mat);
            threeWorldItems[itemId].castShadow = true;
            scene.add(threeWorldItems[itemId]);
        }
        threeWorldItems[itemId].position.set(item.x, 5, item.y);
        threeWorldItems[itemId].rotation.y += 0.01;
    });

    Object.keys(threeWorldItems).forEach(itemId => {
        if (!seenItems.has(itemId) || (gameState.worldItems[itemId] && gameState.worldItems[itemId].respawnTime > Date.now())) {
            if (threeWorldItems[itemId]) {
                scene.remove(threeWorldItems[itemId]);
                delete threeWorldItems[itemId];
            }
        }
    });
}

function drawMinimap() {
    minimapCtx.fillStyle = '#000';
    minimapCtx.fillRect(0, 0, 180, 180);
    
    // Draw world bounds
    minimapCtx.strokeStyle = '#666';
    minimapCtx.lineWidth = 1;
    minimapCtx.strokeRect(0, 0, 180, 180);
    
    // Draw buildings on minimap
    GAME_CONFIG.BUILDINGS.forEach(building => {
        const x = (building.x / GAME_CONFIG.WORLD_WIDTH) * 180;
        const y = (building.y / GAME_CONFIG.WORLD_HEIGHT) * 180;
        const width = (building.width / GAME_CONFIG.WORLD_WIDTH) * 180;
        const height = (building.height / GAME_CONFIG.WORLD_HEIGHT) * 180;
        
        minimapCtx.fillStyle = '#444';
        minimapCtx.fillRect(x, y, width, height);
    });
    
    // Draw players
    Object.entries(gameState.players).forEach(([playerId, playerData]) => {
        if (!playerData || playerData.health <= 0) return;
        
        const x = (playerData.x / GAME_CONFIG.WORLD_WIDTH) * 180;
        const y = (playerData.y / GAME_CONFIG.WORLD_HEIGHT) * 180;
        
        minimapCtx.fillStyle = playerId === room.clientId ? '#fff' : getGangColor(playerData.gang) + '80';
        minimapCtx.beginPath();
        minimapCtx.arc(x, y, 3, 0, Math.PI * 2);
        minimapCtx.fill();
        
        // Draw player direction
        if (playerData.angle !== undefined) {
            minimapCtx.save();
            minimapCtx.translate(x, y);
            minimapCtx.rotate(playerData.angle - Math.PI/2);
            
            const coneAngle = Math.PI / 2;
            const coneRadius = 8;
            
            minimapCtx.fillStyle = playerId === room.clientId ? 'rgba(255, 255, 255, 0.5)' : getGangColor(playerData.gang) + '80';
            minimapCtx.beginPath();
            minimapCtx.moveTo(0, 0);
            minimapCtx.arc(0, 0, coneRadius, -coneAngle / 2, coneAngle / 2);
            minimapCtx.closePath();
            minimapCtx.fill();
            
            minimapCtx.restore();
        }
    });
}

// Export threeCamera and groundPlane for use in other modules
export { threeCamera, groundPlane };