import { Pathfinding } from 'pathfinding';
import { GAME_CONFIG } from './config.js';

export const GRID_CELL_SIZE = 25; // World units per grid cell
let grid;
let finder;

export function initPathfinding() {
    const gridWidth = Math.ceil(GAME_CONFIG.WORLD_WIDTH / GRID_CELL_SIZE);
    const gridHeight = Math.ceil(GAME_CONFIG.WORLD_HEIGHT / GRID_CELL_SIZE);

    grid = new Pathfinding.Grid(gridWidth, gridHeight);
    
    // Mark buildings as obstacles
    GAME_CONFIG.BUILDINGS.forEach(building => {
        const startX = Math.floor(building.x / GRID_CELL_SIZE);
        const endX = Math.ceil((building.x + building.width) / GRID_CELL_SIZE);
        const startY = Math.floor(building.y / GRID_CELL_SIZE);
        const endY = Math.ceil((building.y + building.height) / GRID_CELL_SIZE);

        for (let y = startY; y < endY; y++) {
            for (let x = startX; x < endX; x++) {
                if (grid.isInside(x, y)) {
                    grid.setWalkableAt(x, y, false);
                }
            }
        }
    });

    finder = new Pathfinding.AStarFinder({
        allowDiagonal: true,
        dontCrossCorners: true
    });
}

export function findPath(startPos, endPos) {
    const gridClone = grid.clone();

    const startX = Math.floor(startPos.x / GRID_CELL_SIZE);
    const startY = Math.floor(startPos.y / GRID_CELL_SIZE);
    const endX = Math.floor(endPos.x / GRID_CELL_SIZE);
    const endY = Math.floor(endPos.y / GRID_CELL_SIZE);

    if (!grid.isWalkableAt(endX, endY)) {
        console.warn("Pathfinding target is not walkable.");
        return null; 
    }
    
    const path = finder.findPath(startX, startY, endX, endY, gridClone);
    
    // Convert grid path back to world coordinates
    if (path && path.length > 0) {
        return path.map(node => ({
            x: (node[0] * GRID_CELL_SIZE) + (GRID_CELL_SIZE / 2),
            y: (node[1] * GRID_CELL_SIZE) + (GRID_CELL_SIZE / 2)
        }));
    }
    
    return null;
}