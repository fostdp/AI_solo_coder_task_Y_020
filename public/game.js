const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let gameRunning = true;
let score = 0;
let pathogensEaten = 0;
let normalCellHealth = 100;
let inflammationLevel = 30;
let gameTime = 0;
let gameStartTime = Date.now();
let frameCount = 0;
let lastFpsUpdate = 0;
let currentFps = 0;

const cell = {
    x: 100,
    y: 300,
    radius: 25,
    baseSpeed: 3,
    maxSpeed: 8,
    vx: 0,
    vy: 0,
    deformation: 0,
    color: '#4a90e2'
};

const keys = {
    up: false,
    down: false,
    left: false,
    right: false
};

let pathogens = [];
let normalCells = [];
const vesselWall = {
    x: 200,
    width: 40,
    passed: false
};

let inflammationField = null;
let fieldUpdateCount = 0;
let velocityController = null;

const eventQueue = [];
const BATCH_INTERVAL = 200;
let isFlushing = false;
let flushTimer = null;

function queueEvent(eventData) {
    eventQueue.push({
        timestamp: Date.now(),
        ...eventData
    });
    
    if (!flushTimer) {
        flushTimer = setTimeout(flushQueue, BATCH_INTERVAL);
    }
}

async function flushQueue() {
    if (isFlushing || eventQueue.length === 0) {
        flushTimer = null;
        return;
    }
    
    isFlushing = true;
    const batch = eventQueue.splice(0, Math.min(eventQueue.length, 50));
    
    try {
        for (const record of batch) {
            await fetch('/api/records', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(record)
            });
        }
    } catch (error) {
        console.error('批量保存失败:', error);
        eventQueue.unshift(...batch);
    } finally {
        isFlushing = false;
        flushTimer = eventQueue.length > 0 
            ? setTimeout(flushQueue, BATCH_INTERVAL)
            : null;
    }
}

async function saveRecord() {
    const record = {
        event: 'manual_save',
        score: score,
        pathogensEaten: pathogensEaten,
        normalCellHealth: normalCellHealth,
        inflammationLevel: inflammationLevel,
        gameTime: gameTime
    };
    
    queueEvent(record);
    alert('记录已加入队列，将在后台保存！');
}

function initGame() {
    pathogens = [];
    normalCells = [];
    
    cell.x = 100;
    cell.y = 300;
    cell.vx = 0;
    cell.vy = 0;
    vesselWall.passed = false;
    
    score = 0;
    pathogensEaten = 0;
    normalCellHealth = 100;
    inflammationLevel = 30;
    gameStartTime = Date.now();
    gameRunning = true;
    frameCount = 0;
    fieldUpdateCount = 0;
    
    document.getElementById('gameOver').style.display = 'none';
    
    inflammationField = new InflammationField(canvas.width, canvas.height, 25);
    velocityController = new VelocityController({
        maxSpeed: cell.maxSpeed,
        maxAcceleration: 0.3,
        smoothingFactor: 0.12,
        interpolationMethod: 'lerp'
    });
    
    for (let i = 0; i < 5; i++) {
        pathogens.push({
            x: 400 + Math.random() * 450,
            y: 100 + Math.random() * 400,
            radius: 12 + Math.random() * 8,
            vx: (Math.random() - 0.5) * 1.5,
            vy: (Math.random() - 0.5) * 1.5,
            color: '#e74c3c'
        });
    }
    
    for (let i = 0; i < 15; i++) {
        normalCells.push({
            x: 260 + Math.random() * 600,
            y: 50 + Math.random() * 500,
            radius: 18 + Math.random() * 12,
            health: 100,
            color: '#2ecc71'
        });
    }
    
    inflammationField.update(0, pathogens, cell.x, cell.y);
    
    updateUI();
}

function updateCell() {
    let moveX = 0;
    let moveY = 0;
    
    if (keys.up) moveY -= 1;
    if (keys.down) moveY += 1;
    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;
    
    const mag = Math.sqrt(moveX * moveX + moveY * moveY);
    if (mag > 0) {
        moveX /= mag;
        moveY /= mag;
    }
    
    const gradient = inflammationField.getGradientAt(cell.x, cell.y);
    const gradientScale = 3.0;
    moveX += gradient.x * gradientScale;
    moveY += gradient.y * gradientScale;
    
    const nearPathogen = pathogens.some(p => {
        const dist = Math.sqrt((p.x - cell.x) ** 2 + (p.y - cell.y) ** 2);
        return dist < 100;
    });
    
    if (nearPathogen) {
        cell.deformation = Math.min(1, cell.deformation + 0.05);
    } else {
        cell.deformation = Math.max(0, cell.deformation - 0.03);
    }
    
    if (!vesselWall.passed && 
        cell.x > vesselWall.x && 
        cell.x < vesselWall.x + vesselWall.width) {
        const penetration = (cell.x - vesselWall.x) / vesselWall.width;
        cell.deformation = Math.max(cell.deformation, penetration * 0.8);
        
        if (cell.x > vesselWall.x + vesselWall.width - 10) {
            vesselWall.passed = true;
            score += 100;
        }
    }
    
    velocityController.setTarget(moveX * cell.baseSpeed, moveY * cell.baseSpeed);
    const velocity = velocityController.update();
    
    cell.vx = velocity.vx;
    cell.vy = velocity.vy;
    
    cell.x += cell.vx;
    cell.y += cell.vy;
    
    cell.x = Math.max(cell.radius, Math.min(canvas.width - cell.radius, cell.x));
    cell.y = Math.max(cell.radius, Math.min(canvas.height - cell.radius, cell.y));
}

function updatePathogens() {
    for (let i = pathogens.length - 1; i >= 0; i--) {
        const p = pathogens[i];
        
        p.x += p.vx;
        p.y += p.vy;
        
        if (p.x < p.radius || p.x > canvas.width - p.radius) p.vx *= -1;
        if (p.y < p.radius || p.y > canvas.height - p.radius) p.vy *= -1;
        
        const dist = Math.sqrt((p.x - cell.x) ** 2 + (p.y - cell.y) ** 2);
        if (dist < cell.radius + p.radius) {
            pathogens.splice(i, 1);
            pathogensEaten++;
            score += 50;
            
            inflammationLevel = Math.min(100, inflammationLevel + 2);
            
            setTimeout(() => {
                inflammationLevel = Math.max(0, inflammationLevel - 3);
            }, 500);
            
            queueEvent({
                event: 'phagocytosis',
                pathogenEaten: pathogensEaten,
                currentScore: score,
                inflammationDelta: +2,
                cellPosition: { x: cell.x, y: cell.y }
            });
            
            if (pathogens.length < 8) {
                pathogens.push({
                    x: 400 + Math.random() * 450,
                    y: 100 + Math.random() * 400,
                    radius: 12 + Math.random() * 8,
                    vx: (Math.random() - 0.5) * 1.5,
                    vy: (Math.random() - 0.5) * 1.5,
                    color: '#e74c3c'
                });
            }
        }
    }
    
    inflammationLevel = Math.max(0, inflammationLevel - 0.02);
}

function updateNormalCells() {
    for (const nc of normalCells) {
        const distToCell = Math.sqrt((nc.x - cell.x) ** 2 + (nc.y - cell.y) ** 2);
        if (distToCell < cell.radius + nc.radius + 10) {
            nc.health -= 0.1;
            if (nc.health < 0) nc.health = 0;
        }
        
        for (const p of pathogens) {
            const distToPathogen = Math.sqrt((nc.x - p.x) ** 2 + (nc.y - p.y) ** 2);
            if (distToPathogen < nc.radius + p.radius) {
                nc.health -= 0.05;
            }
        }
    }
    
    const avgHealth = normalCells.reduce((sum, nc) => sum + nc.health, 0) / normalCells.length;
    normalCellHealth = avgHealth;
}

function drawVesselWall() {
    const gradient = ctx.createLinearGradient(vesselWall.x, 0, vesselWall.x + vesselWall.width, 0);
    gradient.addColorStop(0, '#5d3a1a');
    gradient.addColorStop(0.5, '#8b5a2b');
    gradient.addColorStop(1, '#5d3a1a');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(vesselWall.x, 0, vesselWall.width, canvas.height);
    
    ctx.strokeStyle = '#3d2a0a';
    ctx.lineWidth = 3;
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(vesselWall.x, y);
        ctx.lineTo(vesselWall.x + vesselWall.width, y + 20);
        ctx.stroke();
    }
}

function drawCell() {
    ctx.save();
    ctx.translate(cell.x, cell.y);
    
    const scaleX = 1 + cell.deformation * 0.3;
    const scaleY = 1 - cell.deformation * 0.2;
    ctx.scale(scaleX, scaleY);
    
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, cell.radius);
    gradient.addColorStop(0, '#7ab8f5');
    gradient.addColorStop(0.7, cell.color);
    gradient.addColorStop(1, '#2a5080');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, cell.radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#1a3050';
    ctx.beginPath();
    ctx.arc(0, 0, cell.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-cell.radius * 0.3, -cell.radius * 0.3, cell.radius * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.restore();
}

function drawPathogens() {
    for (const p of pathogens) {
        ctx.save();
        ctx.translate(p.x, p.y);
        
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.radius);
        gradient.addColorStop(0, '#ff6b6b');
        gradient.addColorStop(0.6, p.color);
        gradient.addColorStop(1, '#a02020');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const r = p.radius * (0.85 + Math.sin(i * 3 + Date.now() * 0.003) * 0.15);
            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = '#500000';
        ctx.beginPath();
        ctx.arc(-p.radius * 0.2, -p.radius * 0.1, p.radius * 0.15, 0, Math.PI * 2);
        ctx.arc(p.radius * 0.2, -p.radius * 0.1, p.radius * 0.15, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

function drawNormalCells() {
    for (const nc of normalCells) {
        const healthRatio = nc.health / 100;
        const r = Math.floor(46 + (1 - healthRatio) * 200);
        const g = Math.floor(204 * healthRatio);
        const b = Math.floor(113 * healthRatio);
        
        ctx.save();
        ctx.translate(nc.x, nc.y);
        
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, nc.radius);
        gradient.addColorStop(0, `rgb(${r + 50}, ${g + 30}, ${b + 30})`);
        gradient.addColorStop(0.7, `rgb(${r}, ${g}, ${b})`);
        gradient.addColorStop(1, `rgb(${Math.max(0, r - 50)}, ${Math.max(0, g - 50)}, ${Math.max(0, b - 50)})`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, nc.radius, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = `rgba(${Math.max(0, r - 30)}, ${Math.max(0, g - 30)}, ${Math.max(0, b - 30)}, 0.8)`;
        ctx.beginPath();
        ctx.arc(0, 0, nc.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        if (nc.health < 50) {
            ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, nc.radius + 3, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
    }
}

function updateUI() {
    gameTime = Math.floor((Date.now() - gameStartTime) / 1000);
    
    frameCount++;
    if (Date.now() - lastFpsUpdate > 1000) {
        currentFps = frameCount;
        frameCount = 0;
        lastFpsUpdate = Date.now();
    }
    
    document.getElementById('score').textContent = score;
    document.getElementById('pathogensEaten').textContent = pathogensEaten;
    document.getElementById('healthBar').style.width = normalCellHealth + '%';
    document.getElementById('inflammationBar').style.width = inflammationLevel + '%';
    document.getElementById('gameTime').textContent = gameTime + 's';
    
    const fieldStats = inflammationField.getStats();
    document.getElementById('fieldUpdates').textContent = fieldStats.updateCount;
    document.getElementById('fieldAvg').textContent = (fieldStats.average * 100).toFixed(1) + '%';
    document.getElementById('currentFps').textContent = currentFps;
    
    if (velocityController) {
        const velStats = velocityController.getStats();
        document.getElementById('currentSpeed').textContent = velStats.currentSpeed.toFixed(2);
        document.getElementById('targetSpeed').textContent = velStats.targetSpeed.toFixed(2);
        document.getElementById('speedRatio').textContent = (velStats.speedRatio * 100).toFixed(0) + '%';
    }
    
    if (normalCellHealth < 20 || inflammationLevel > 95) {
        endGame(false);
    }
}

function endGame(won) {
    gameRunning = false;
    
    const gameOverDiv = document.getElementById('gameOver');
    const title = document.getElementById('gameOverTitle');
    const finalScore = document.getElementById('finalScore');
    const message = document.getElementById('gameOverMessage');
    
    finalScore.textContent = score;
    
    if (won) {
        title.textContent = '🎉 胜利！';
        message.textContent = '你成功清除了感染！';
    } else {
        title.textContent = '💔 失败';
        if (normalCellHealth < 20) {
            message.textContent = '正常细胞损伤过于严重...';
        } else {
            message.textContent = '炎症反应失控，导致组织损伤...';
        }
    }
    
    gameOverDiv.style.display = 'block';
}

function restartGame() {
    initGame();
}

function gameLoop(timestamp) {
    frameCount++;
    
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if (inflammationField) {
        const updated = inflammationField.update(timestamp, pathogens, cell.x, cell.y);
        if (updated) {
            fieldUpdateCount++;
        }
        
        inflammationField.render(ctx);
    }
    
    drawVesselWall();
    drawNormalCells();
    drawPathogens();
    drawCell();
    
    if (gameRunning) {
        updateCell();
        updatePathogens();
        updateNormalCells();
        updateUI();
    }
    
    requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', (e) => {
    switch(e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            keys.up = true;
            break;
        case 's':
        case 'arrowdown':
            keys.down = true;
            break;
        case 'a':
        case 'arrowleft':
            keys.left = true;
            break;
        case 'd':
        case 'arrowright':
            keys.right = true;
            break;
    }
});

document.addEventListener('keyup', (e) => {
    switch(e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
            keys.up = false;
            break;
        case 's':
        case 'arrowdown':
            keys.down = false;
            break;
        case 'a':
        case 'arrowleft':
            keys.left = false;
            break;
        case 'd':
        case 'arrowright':
            keys.right = false;
            break;
    }
});

initGame();
requestAnimationFrame(gameLoop);
