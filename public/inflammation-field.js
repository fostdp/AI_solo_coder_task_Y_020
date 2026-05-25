class InflammationField {
    constructor(width, height, gridSize = 20) {
        this.width = width;
        this.height = height;
        this.gridSize = gridSize;
        this.cols = Math.ceil(width / gridSize);
        this.rows = Math.ceil(height / gridSize);
        
        this.chemokineGrid = [];
        this.pathogenSource = [];
        this.cellInfluence = [];
        
        this.snapshot = {
            chemokineGrid: [],
            timestamp: 0
        };
        
        this.UPDATE_INTERVAL = 100;
        this.lastUpdateTime = 0;
        this.updateCount = 0;
        
        this.DIFFUSION_RATE = 0.15;
        this.DECAY_RATE = 0.02;
        this.PATHOGEN_EMISSION = 0.3;
        this.CELL_ABSORPTION = 0.1;
        
        this.initGrid();
    }
    
    initGrid() {
        for (let i = 0; i < this.cols; i++) {
            this.chemokineGrid[i] = [];
            this.pathogenSource[i] = [];
            this.cellInfluence[i] = [];
            for (let j = 0; j < this.rows; j++) {
                this.chemokineGrid[i][j] = 0;
                this.pathogenSource[i][j] = 0;
                this.cellInfluence[i][j] = 0;
            }
        }
    }
    
    worldToGrid(worldX, worldY) {
        const gridX = Math.floor(worldX / this.gridSize);
        const gridY = Math.floor(worldY / this.gridSize);
        return {
            x: Math.max(0, Math.min(this.cols - 1, gridX)),
            y: Math.max(0, Math.min(this.rows - 1, gridY))
        };
    }
    
    gridToWorld(gridX, gridY) {
        return {
            x: gridX * this.gridSize + this.gridSize / 2,
            y: gridY * this.gridSize + this.gridSize / 2
        };
    }
    
    updatePathogenSources(pathogens) {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                this.pathogenSource[i][j] = 0;
            }
        }
        
        for (const p of pathogens) {
            const pos = this.worldToGrid(p.x, p.y);
            const radius = Math.ceil(p.radius / this.gridSize) + 1;
            
            for (let di = -radius; di <= radius; di++) {
                for (let dj = -radius; dj <= radius; dj++) {
                    const gi = pos.x + di;
                    const gj = pos.y + dj;
                    if (gi >= 0 && gi < this.cols && gj >= 0 && gj < this.rows) {
                        const dist = Math.sqrt(di * di + dj * dj);
                        const influence = Math.max(0, 1 - dist / radius);
                        this.pathogenSource[gi][gj] += influence * this.PATHOGEN_EMISSION;
                    }
                }
            }
        }
    }
    
    updateCellInfluence(cellX, cellY) {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                this.cellInfluence[i][j] = 0;
            }
        }
        
        const pos = this.worldToGrid(cellX, cellY);
        const radius = 2;
        
        for (let di = -radius; di <= radius; di++) {
            for (let dj = -radius; dj <= radius; dj++) {
                const gi = pos.x + di;
                const gj = pos.y + dj;
                if (gi >= 0 && gi < this.cols && gj >= 0 && gj < this.rows) {
                    this.cellInfluence[gi][gj] = this.CELL_ABSORPTION;
                }
            }
        }
    }
    
    diffuse() {
        const tempGrid = [];
        for (let i = 0; i < this.cols; i++) {
            tempGrid[i] = [...this.chemokineGrid[i]];
        }
        
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                let diffusion = 0;
                let neighborCount = 0;
                
                if (i > 0) { diffusion += tempGrid[i-1][j]; neighborCount++; }
                if (i < this.cols - 1) { diffusion += tempGrid[i+1][j]; neighborCount++; }
                if (j > 0) { diffusion += tempGrid[i][j-1]; neighborCount++; }
                if (j < this.rows - 1) { diffusion += tempGrid[i][j+1]; neighborCount++; }
                
                diffusion = diffusion / neighborCount - tempGrid[i][j];
                
                this.chemokineGrid[i][j] = tempGrid[i][j] + diffusion * this.DIFFUSION_RATE;
            }
        }
    }
    
    react() {
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                this.chemokineGrid[i][j] += this.pathogenSource[i][j];
                this.chemokineGrid[i][j] -= this.cellInfluence[i][j];
                this.chemokineGrid[i][j] *= (1 - this.DECAY_RATE);
                this.chemokineGrid[i][j] = Math.max(0, Math.min(1, this.chemokineGrid[i][j]));
            }
        }
    }
    
    update(timestamp, pathogens, cellX, cellY) {
        if (timestamp - this.lastUpdateTime < this.UPDATE_INTERVAL) {
            return false;
        }
        
        this.updatePathogenSources(pathogens);
        this.updateCellInfluence(cellX, cellY);
        this.diffuse();
        this.react();
        
        this.updateSnapshot();
        
        this.lastUpdateTime = timestamp;
        this.updateCount++;
        
        return true;
    }
    
    updateSnapshot() {
        this.snapshot = {
            chemokineGrid: this.chemokineGrid.map(row => [...row]),
            timestamp: this.lastUpdateTime
        };
    }
    
    getChemokineAt(worldX, worldY) {
        const pos = this.worldToGrid(worldX, worldY);
        return this.snapshot.chemokineGrid[pos.x]?.[pos.y] || 0;
    }
    
    getGradientAt(worldX, worldY) {
        const pos = this.worldToGrid(worldX, worldY);
        const { x, y } = pos;
        
        if (x <= 0 || x >= this.cols - 1 || y <= 0 || y >= this.rows - 1) {
            return { x: 0, y: 0 };
        }
        
        const grid = this.snapshot.chemokineGrid;
        if (!grid || !grid[0]) return { x: 0, y: 0 };
        
        const gradX = (grid[x + 1][y] - grid[x - 1][y]) / 2;
        const gradY = (grid[x][y + 1] - grid[x][y - 1]) / 2;
        
        return { x: gradX, y: gradY };
    }
    
    getStats() {
        let total = 0;
        let max = 0;
        let count = 0;
        
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                const val = this.chemokineGrid[i][j];
                total += val;
                max = Math.max(max, val);
                count++;
            }
        }
        
        return {
            average: total / count,
            max: max,
            total: total,
            updateCount: this.updateCount,
            gridCells: count
        };
    }
    
    render(ctx) {
        const grid = this.snapshot.chemokineGrid;
        if (!grid || !grid[0]) return;
        
        for (let i = 0; i < this.cols; i++) {
            for (let j = 0; j < this.rows; j++) {
                const intensity = grid[i][j];
                if (intensity > 0.01) {
                    const alpha = Math.min(0.6, intensity);
                    ctx.fillStyle = `rgba(255, ${Math.floor(100 + intensity * 100)}, 50, ${alpha})`;
                    ctx.fillRect(
                        i * this.gridSize,
                        j * this.gridSize,
                        this.gridSize,
                        this.gridSize
                    );
                }
            }
        }
        
        ctx.strokeStyle = 'rgba(255, 200, 100, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= this.cols; i++) {
            ctx.beginPath();
            ctx.moveTo(i * this.gridSize, 0);
            ctx.lineTo(i * this.gridSize, this.height);
            ctx.stroke();
        }
        for (let j = 0; j <= this.rows; j++) {
            ctx.beginPath();
            ctx.moveTo(0, j * this.gridSize);
            ctx.lineTo(this.width, j * this.gridSize);
            ctx.stroke();
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = InflammationField;
}
