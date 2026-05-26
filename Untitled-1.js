// =================================================================
// 1. MÓDULO DE ÁUDIO SINTETIZADO (WEB AUDIO API)
// =================================================================
const Som = {
    ctx: null,

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },

    coleta() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'square'; 
        osc.frequency.setValueAtTime(659.25, this.ctx.currentTime); 
        osc.frequency.exponentialRampToValueAtTime(1318.51, this.ctx.currentTime + 0.08); 

        gain.gain.setValueAtTime(0.35, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15); 

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    },

    alerta() {
        this.init();
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'square'; 
        
        osc1.frequency.setValueAtTime(120, this.ctx.currentTime); 
        osc2.frequency.setValueAtTime(123, this.ctx.currentTime); 
        
        osc1.frequency.linearRampToValueAtTime(70, this.ctx.currentTime + 0.25);
        osc2.frequency.linearRampToValueAtTime(73, this.ctx.currentTime + 0.25);

        gain.gain.setValueAtTime(0.45, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc1.start();
        osc2.start();
        osc1.stop(this.ctx.currentTime + 0.25);
        osc2.stop(this.ctx.currentTime + 0.25);
    },

    vitoria() {
        this.init();
        const notas = [261.63, 329.63, 392.00, 523.25, 659.25]; 
        const tempoEntreNotas = 0.08; 

        notas.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle'; 
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime + (i * tempoEntreNotas));
            
            const vol = i === notas.length - 1 ? 0.50 : 0.35; 
            gain.gain.setValueAtTime(vol, this.ctx.currentTime + (i * tempoEntreNotas));
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + (i * tempoEntreNotas) + 0.4);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(this.ctx.currentTime + (i * tempoEntreNotas));
            osc.stop(this.ctx.currentTime + (i * tempoEntreNotas) + 0.4);
        });
    },

    derrota() {
        this.init();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, this.ctx.currentTime); 
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.9); 

        gain.gain.setValueAtTime(0.55, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.9);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.9);
    }
};

// =================================================================
// 2. CONFIGURAÇÕES, DOM E ESTADOS DO JOGO
// =================================================================
const canvas = document.getElementById('arena');
const ctx = canvas ? canvas.getContext('2d') : null;

if (canvas) {
    canvas.width = 1400; 
    canvas.height = 850;
}

const TILE_SIZE = 50;
const ROWS = 850 / TILE_SIZE; 
const COLS = 1400 / TILE_SIZE;  
let grid = [];

let gameRunning = false;
let loopId = null;
let targetJuros = 100;
let currentJuros = 100;
let startTime = 0;
let elapsedTime = 0;
let lastSpawnTime = 0;
let lastAlertSoundTime = 0; 
let animFrame = 0; 

const config = { agiotaBaseSpd: 2.3, capangaSpdMin: 1.6, timeScale: 10000, receiptValue: 20, wallDensity: 0.04 };

let player = { x: 75, y: 75, r: 12, spd: 4.8, angle: 0, isMoving: false };
let agiota = { x: 0, y: 0, r: 15, spd: 2.3, angle: 0, fov: Math.PI / 2, viewDist: 280, alert: false, patrolTarget: null, loseTimer: 0 };
let capangas = [];
const receipt = { x: 0, y: 0, size: 14 };
let particles = [];
const keys = {};

// Cache de elementos da interface para evitar acessos repetidos ao DOM dentro do loop
const DOM = {
    txtCapangas: document.getElementById('capangas-txt'),
    txtTime: document.getElementById('time-txt'),
    txtScore: document.getElementById('score-txt'),
    bar: document.getElementById('bar'),
    menu: document.getElementById('menu'),
    gameOver: document.getElementById('game-over'),
    goTitle: document.getElementById('go-title'),
    goDesc: document.getElementById('go-desc'),
    goBtn: document.getElementById('go-btn')
};

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

// Matrizes Pixel Art 8x8 (P = Principal, S = Pele, T = Tecido, _ = Oculto, 0 = Detalhes)
const SPRITE_BETINHA = [
    ['_', '_', 'P', 'P', 'P', 'P', '_', '_'],
    ['_', 'P', 'S', 'S', 'S', 'S', 'P', '_'],
    ['_', 'P', 'P', 'S', 'S', 'P', 'P', '_'],
    ['_', '_', 'P', 'P', 'P', 'P', '_', '_'],
    ['_', 'T', 'T', 'P', 'P', 'T', 'T', '_'],
    ['_', '_', 'T', 'T', 'T', 'T', '_', '_'],
    ['_', '_', 'P', 'P', 'P', 'P', '_', '_'],
    ['_', '_', 'P', '_', '_', 'P', '_', '_']
];

const SPRITE_MAFIOSO = [
    ['_', '_', 'P', 'P', 'P', 'P', '_', '_'],
    ['_', 'P', 'P', 'P', 'P', 'P', 'P', '_'],
    ['_', 'P', '0', 'P', 'P', '0', 'P', '_'], 
    ['_', '_', 'S', 'S', 'S', 'S', '_', '_'],
    ['_', 'T', 'T', 'T', 'T', 'T', 'T', '_'],
    ['_', '_', 'T', 'T', 'T', 'T', '_', '_'],
    ['_', '_', 'T', 'T', 'T', 'T', '_', '_'],
    ['_', '_', 'P', '_', '_', 'P', '_', '_']
];

// =================================================================
// 3. MATRIZ DO MAPA E COLISÕES PRÓXIMAS
// =================================================================
function generateMap(density) {
    grid = [];
    for (let r = 0; r < ROWS; r++) {
        grid[r] = [];
        for (let c = 0; c < COLS; c++) {
            grid[r][c] = (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) ? 1 : 0;
        }
    }
    for (let r = 2; r < ROWS - 2; r++) {
        for (let c = 2; c < COLS - 2; c++) {
            if (grid[r-1][c] === 0 && grid[r][c-1] === 0 && grid[r+1][c] === 0 && grid[r][c+1] === 0) {
                if (Math.random() < density) grid[r][c] = 1;
            }
        }
    }
    for(let i = 1; i < 5; i++) {
        for(let j = 1; j < 5; j++) grid[i][j] = 0;
        for(let j = COLS - 5; j < COLS - 1; j++) grid[ROWS - 2][j] = 0;
    }
}

function checkWallCollision(x, y, radius) {
    const buffer = 1; 
    const checkPoints = [
        {x: x - radius - buffer, y: y - radius - buffer},
        {x: x + radius + buffer, y: y - radius - buffer},
        {x: x - radius - buffer, y: y + radius + buffer},
        {x: x + radius + buffer, y: y + radius + buffer}
    ];
    for (const pt of checkPoints) {
        const cellC = Math.floor(pt.x / TILE_SIZE);
        const cellR = Math.floor(pt.y / TILE_SIZE);
        if (cellC >= 0 && cellC < COLS && cellR >= 0 && cellR < ROWS) {
            if (grid[cellR][cellC] === 1) return true;
        } else { return true; }
    }
    return false;
}

function checkInFOV(npc) {
    const dx = player.x - npc.x; 
    const dy = player.y - npc.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > npc.viewDist) return false;

    let angleToPlayer = Math.atan2(dy, dx);
    let diffAngle = angleToPlayer - npc.angle;
    
    while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
    while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;

    if (Math.abs(diffAngle) < npc.fov / 2) {
        const step = 8; 
        const steps = dist / step;
        const cosA = Math.cos(angleToPlayer); 
        const sinA = Math.sin(angleToPlayer);
        for (let i = 1; i < steps; i++) {
            const checkX = npc.x + cosA * (i * step); 
            const checkY = npc.y + sinA * (i * step);
            const cellC = Math.floor(checkX / TILE_SIZE); 
            const cellR = Math.floor(checkY / TILE_SIZE);
            if (cellC >= 0 && cellC < COLS && cellR >= 0 && cellR < ROWS) {
                if (grid[cellR][cellC] === 1) return false;
            }
        }
        return true; 
    }
    return false;
}

function getNewPatrolTarget() {
    let valid = false; 
    let tx = 0, ty = 0;
    while(!valid) {
        const c = Math.floor(Math.random() * (COLS - 2)) + 1; 
        const r = Math.floor(Math.random() * (ROWS - 2)) + 1;
        if(grid[r][c] === 0) {
            tx = c * TILE_SIZE + TILE_SIZE/2; 
            ty = r * TILE_SIZE + TILE_SIZE/2; 
            valid = true;
        }
    }
    return { x: tx, y: ty };
}

function moveFOV_NPC(npc) {
    const canSeePlayer = checkInFOV(npc);
    if (canSeePlayer) {
        if (!npc.alert && (Date.now() - lastAlertSoundTime > 1200)) { 
            Som.alerta(); 
            lastAlertSoundTime = Date.now(); 
        }
        npc.alert = true; 
        npc.loseTimer = 0; 
        npc.patrolTarget = null;
    } else if (npc.alert) {
        npc.loseTimer++;
        if (npc.loseTimer > 150) { npc.alert = false; npc.patrolTarget = null; }
    }

    let targetX = player.x; 
    let targetY = player.y;
    if (!npc.alert) {
        if (!npc.patrolTarget) npc.patrolTarget = getNewPatrolTarget();
        targetX = npc.patrolTarget.x; 
        targetY = npc.patrolTarget.y;
        const pDx = targetX - npc.x; 
        const pDy = targetY - npc.y;
        if (Math.sqrt(pDx*pDx + pDy*pDy) < 20) npc.patrolTarget = null;
    }

    const desiredX = targetX - npc.x; 
    const desiredY = targetY - npc.y;
    const dist = Math.sqrt(desiredX * desiredX + desiredY * desiredY);
    if (dist === 0) return;

    npc.angle = Math.atan2(desiredY, desiredX);
    const currentSpd = npc.alert ? npc.spd : npc.spd * 0.55;
    
    let moveX = (desiredX / dist) * currentSpd; 
    let moveY = (desiredY / dist) * currentSpd;

    const lookAheadDist = 22; 
    const checkX = npc.x + (desiredX / dist) * lookAheadDist; 
    const checkY = npc.y + (desiredY / dist) * lookAheadDist;

    if (checkWallCollision(checkX, checkY, npc.r)) {
        const leftX = -moveY; 
        const leftY = moveX;
        const rightX = moveY; 
        const rightY = -moveX;
        
        if (!checkWallCollision(npc.x + leftX * 1.5, npc.y + leftY * 1.5, npc.r)) { 
            moveX = leftX; moveY = leftY; 
        } else if (!checkWallCollision(npc.x + rightX * 1.5, npc.y + rightY * 1.5, npc.r)) { 
            moveX = rightX; moveY = rightY; 
        } else { 
            npc.patrolTarget = null; 
            moveX = -moveX * 0.5; moveY = -moveY * 0.5; 
        }
    }

    if (!checkWallCollision(npc.x + moveX, npc.y, npc.r)) npc.x += moveX;
    if (!checkWallCollision(npc.x, npc.y + moveY, npc.r)) npc.y += moveY;
}

// =================================================================
// 4. ALOCAÇÃO DINÂMICA DE ELEMENTOS
// =================================================================
function spawnReceipt() {
    let valid = false;
    while (!valid) {
        const c = Math.floor(Math.random() * (COLS - 2)) + 1; 
        const r = Math.floor(Math.random() * (ROWS - 2)) + 1;
        if (grid[r][c] === 0) {
            receipt.x = c * TILE_SIZE + TILE_SIZE / 2; 
            receipt.y = r * TILE_SIZE + TILE_SIZE / 2;
            if (Math.sqrt(Math.pow(player.x - receipt.x, 2) + Math.pow(player.y - receipt.y, 2)) > 150) valid = true;
        }
    }
}

function spawnCapanga() {
    let valid = false; 
    let cx = 0, cy = 0;
    while (!valid) {
        const c = Math.random() > 0.5 ? 1 : COLS - 2; 
        const r = Math.floor(Math.random() * (ROWS - 2)) + 1;
        if (grid[r][c] === 0) {
            cx = c * TILE_SIZE + TILE_SIZE / 2; 
            cy = r * TILE_SIZE + TILE_SIZE / 2;
            valid = Math.sqrt(Math.pow(player.x - cx, 2) + Math.pow(player.y - cy, 2)) > 350;
        }
    }
    capangas.push({ 
        x: cx, y: cy, r: 12, spd: config.capangaSpdMin + Math.random() * 0.3,
        angle: 0, fov: Math.PI / 2, viewDist: 220, alert: false, patrolTarget: null, loseTimer: 0 
    });
    if (DOM.txtCapangas) DOM.txtCapangas.innerText = `Capangas na cola: ${capangas.length}`;
}

// =================================================================
// 5. PROCESSAMENTO E OPERADORES DO LOOP principal
// =================================================================
function startRunnerGame(difficulty) {
    Som.init(); 
    if(loopId) cancelAnimationFrame(loopId);

    if (difficulty === 'easy') {
        config.agiotaBaseSpd = 2.0; config.capangaSpdMin = 1.4; config.timeScale = 14000; config.receiptValue = 25; config.wallDensity = 0.02;
    } else if (difficulty === 'normal') {
        config.agiotaBaseSpd = 2.5; config.capangaSpdMin = 1.8; config.timeScale = 10000; config.receiptValue = 15; config.wallDensity = 0.04;
    } else if (difficulty === 'hard') {
        config.agiotaBaseSpd = 3.1; config.capangaSpdMin = 2.2; config.timeScale = 8000; config.receiptValue = 10; config.wallDensity = 0.06;
    }
    
    generateMap(config.wallDensity);

    player = { x: 75, y: 75, r: 12, spd: 4.8, angle: 0, isMoving: false };
    agiota = { 
        x: (COLS - 2) * TILE_SIZE + 25, y: (ROWS - 2) * TILE_SIZE + 25, r: 15, spd: config.agiotaBaseSpd,
        angle: Math.PI, fov: Math.PI / 2, viewDist: 280, alert: false, patrolTarget: null, loseTimer: 0
    };
    
    capangas = []; 
    particles = []; 
    targetJuros = 100; 
    currentJuros = 100; 
    startTime = Date.now(); 
    lastSpawnTime = Date.now(); 
    elapsedTime = 0;

    spawnReceipt();
    
    if(DOM.menu) DOM.menu.style.display = 'none';
    if(DOM.gameOver) DOM.gameOver.style.display = 'none';
    if(DOM.txtCapangas) DOM.txtCapangas.innerText = "Capangas na cola: 0";
    
    gameRunning = true;
    loop();
}

function backToMenu() {
    if(DOM.gameOver) DOM.gameOver.style.display = 'none';
    if(DOM.menu) DOM.menu.style.display = 'block';
    if(ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function finishGame(win) {
    gameRunning = false; 
    if(loopId) cancelAnimationFrame(loopId);

    if (win) {
        Som.vitoria(); 
        if(DOM.gameOver) {
            DOM.gameOver.style.borderColor = "#00ffff"; 
            DOM.goTitle.style.color = "#00ffff"; 
            DOM.goTitle.style.textShadow = "0 0 10px #00ffff"; 
            DOM.goTitle.innerText = "NOME LIMPO!";
            DOM.goDesc.innerHTML = `Sensacional! Você dominou o mapa e pagou sua dívida.<br><br><strong>Tempo de Fuga:</strong> ${elapsedTime}s.`;
            if(DOM.goBtn) DOM.goBtn.className = "btn";
        }
    } else {
        Som.derrota(); 
        if(DOM.gameOver) {
            DOM.gameOver.style.borderColor = "#ff0055"; 
            DOM.goTitle.style.color = "#ff0055"; 
            DOM.goTitle.style.textShadow = "0 0 10px #ff0055"; 
            DOM.goTitle.innerText = "CASA CAIU!";
            DOM.goDesc.innerHTML = `O cerco fechou no grande mapa! O agiota pegou você.<br><br><strong>Sobreviveu por:</strong> ${elapsedTime}s`;
            if(DOM.goBtn) DOM.goBtn.className = "btn btn-danger";
        }
    }
    if(DOM.gameOver) DOM.gameOver.style.display = "block";
}

function update() {
    if (!gameRunning) return;

    const now = Date.now();
    elapsedTime = Math.floor((now - startTime) / 1000);
    if(DOM.txtTime) DOM.txtTime.innerText = `Tempo de Fuga: ${elapsedTime}s`;

    if (now - lastSpawnTime > config.timeScale) {
        agiota.spd += 0.12; 
        spawnCapanga(); 
        lastSpawnTime = now; 
        targetJuros = Math.min(100, targetJuros + 5);
    }

    if (currentJuros > targetJuros) currentJuros -= 0.6;
    if (currentJuros < targetJuros) currentJuros += 0.1;
    
    if(DOM.bar) DOM.bar.style.width = currentJuros + "%";
    if(DOM.txtScore) DOM.txtScore.innerText = `JUROS DA DÍVIDA: ${Math.max(0, Math.floor(currentJuros))}%`;

    if (targetJuros <= 0) { finishGame(true); return; }

    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= player.spd;
    if (keys['KeyS'] || keys['ArrowDown']) my += player.spd;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= player.spd;
    if (keys['KeyD'] || keys['ArrowRight']) mx += player.spd;

    player.isMoving = (mx !== 0 || my !== 0);
    if (player.isMoving) {
        player.angle = Math.atan2(my, mx);
        animFrame += 0.2; 
    }

    if (mx !== 0 && !checkWallCollision(player.x + mx, player.y, player.r)) player.x += mx;
    if (my !== 0 && !checkWallCollision(player.x, player.y + my, player.r)) player.y += my;

    moveFOV_NPC(agiota);

    for (let i = 0; i < capangas.length; i++) {
        const c = capangas[i];
        moveFOV_NPC(c);
        const cDx = player.x - c.x; 
        const cDy = player.y - c.y;
        if (Math.sqrt(cDx*cDx + cDy*cDy) < player.r + c.r) { finishGame(false); return; }
    }

    const aDx = player.x - agiota.x; 
    const aDy = player.y - agiota.y;
    if (Math.sqrt(aDx*aDx + aDy*aDy) < player.r + agiota.r) { finishGame(false); return; }

    const rDx = player.x - receipt.x; 
    const rDy = player.y - receipt.y;
    if (Math.sqrt(rDx*rDx + rDy*rDy) < player.r + receipt.size) {
        Som.coleta(); 
        targetJuros = Math.max(0, targetJuros - config.receiptValue); 
        for(let i=0; i<10; i++) {
            particles.push({ x: receipt.x, y: receipt.y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, life: 1.0 });
        }
        spawnReceipt();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]; p.x += p.vx; p.y += p.vy; p.life -= 0.03;
        if(p.life <= 0) particles.splice(i, 1);
    }
}

// =================================================================
// 6. RENDERIZAÇÃO GRÁFICA ATUALIZADA (PIXEL-ART GRID DE 8-BITS)
// =================================================================
function drawFOV(npc, colorAlert, colorPatrol) {
    ctx.save(); 
    ctx.fillStyle = npc.alert ? colorAlert : colorPatrol; 
    ctx.beginPath(); 
    ctx.moveTo(npc.x, npc.y);
    ctx.arc(npc.x, npc.y, npc.viewDist, npc.angle - npc.fov / 2, npc.angle + npc.fov / 2);
    ctx.closePath(); 
    ctx.fill(); 
    ctx.restore();
}

function drawPixelSprite(x, y, angle, matrix, colors, scale, isMoving) {
    ctx.save();
    ctx.translate(x, y);
    
    if (Math.abs(angle) > Math.PI / 2) {
        ctx.scale(-1, 1);
    }

    const pixelSize = scale;
    const offsetX = -(matrix[0].length * pixelSize) / 2;
    const offsetY = -(matrix.length * pixelSize) / 2;
    const bobbing = isMoving ? Math.abs(Math.sin(animFrame)) * 2 : 0;

    for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
            const pixelType = matrix[r][c];
            if (pixelType !== '_') {
                ctx.fillStyle = colors[pixelType];
                const animY = (r >= 6 && isMoving) ? Math.sin(animFrame + c) * 1.5 : 0;
                ctx.fillRect(
                    offsetX + (c * pixelSize), 
                    offsetY + (r * pixelSize) - bobbing + animY, 
                    pixelSize, 
                    pixelSize
                );
            }
        }
    }
    ctx.restore();
}

function draw() {
    if (!ctx) return;
    ctx.fillStyle = '#010106'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === 1) {
                ctx.fillStyle = (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) ? '#0f0f26' : '#18183a';
                ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                ctx.strokeStyle = '#2d2d5e'; 
                ctx.lineWidth = 1.5; 
                ctx.strokeRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    capangas.forEach(c => drawFOV(c, 'rgba(255, 170, 0, 0.14)', 'rgba(255, 170, 0, 0.03)'));
    drawFOV(agiota, 'rgba(255, 0, 85, 0.16)', 'rgba(255, 0, 85, 0.03)');

    particles.forEach(p => { ctx.fillStyle = `rgba(0, 255, 255, ${p.life})`; ctx.fillRect(p.x, p.y, 3, 3); });

    ctx.save();
    ctx.shadowBlur = 15; ctx.shadowColor = '#00ffff'; ctx.lineWidth = 1.5; ctx.translate(receipt.x, receipt.y); ctx.rotate(-0.1); 
    const w = receipt.size * 0.9; const h = receipt.size * 1.3;  
    ctx.fillStyle = 'rgba(0, 255, 255, 0.15)'; ctx.fillRect(-w/2, -h/2, w, h);
    ctx.strokeStyle = '#00ffff';
    ctx.beginPath(); ctx.moveTo(-w/2, -h/2); ctx.lineTo(w/2 - 4, -h/2); ctx.lineTo(w/2, -h/2 + 4); ctx.lineTo(w/2, h/2); ctx.lineTo(-w/2, h/2); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w/2 - 4, -h/2); ctx.lineTo(w/2 - 4, -h/2 + 4); ctx.lineTo(w/2, -h/2 + 4); ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.6)'; ctx.lineWidth = 1;
    for (let offset = -h/2 + 5; offset < h/2 - 2; offset += 4) {
        ctx.beginPath(); ctx.moveTo(-w/2 + 3, offset); ctx.lineTo(w/2 - 3, offset); ctx.stroke();
    }
    ctx.restore();

    ctx.shadowBlur = 8; ctx.shadowColor = '#ffaa00';
    capangas.forEach(c => {
        drawPixelSprite(c.x, c.y, c.angle, SPRITE_MAFIOSO, {
            'P': '#3a2200', '0': '#000000', 'S': '#ffca99', 'T': '#ffaa00'
        }, 3.2, true);
    });

    ctx.shadowBlur = 15; ctx.shadowColor = '#ff0055';
    drawPixelSprite(agiota.x, agiota.y, agiota.angle, SPRITE_MAFIOSO, {
        'P': '#1f000b', '0': '#00ffff', 'S': '#ffb3b3', 'T': '#ff0055'
    }, 4.2, true);

    ctx.shadowBlur = 15; ctx.shadowColor = '#00ffaa';
    drawPixelSprite(player.x, player.y, player.angle, SPRITE_BETINHA, {
        'P': '#00ffaa', 'S': '#ffebd6', 'T': '#00a3ff'
    }, 3.4, player.isMoving);
    
    ctx.shadowBlur = 0; 
}

function loop() {
    if (!gameRunning) return;
    update(); 
    draw(); 
    loopId = requestAnimationFrame(loop);
}