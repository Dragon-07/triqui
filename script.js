/**
 * Triqui Pro - Game Logic
 */

// Configuration
const BOARD_SIZE = 600;
const NODE_RADIUS = 14;

// State
let state = {
    currentPlayer: 1, // 1 or 2
    scores: { 1: 0, 2: 0 },
    board: {}, // ID -> value (0, 1, 2)
    nodes: [], // List of {id, x, y}
    lines: [], // List of arrays of node indices [n1, n2, n3]
    scoredLines: [], // List of line indices that have already scored
    gameOver: false,
    movesValues: 0
};

// DOM Elements
const elements = {
    svg: document.getElementById('board-svg'),
    nodesLayer: document.getElementById('nodes-layer'),
    linesLayer: document.getElementById('lines-layer'),
    p1Panel: document.getElementById('p1-panel'),
    p2Panel: document.getElementById('p2-panel'),
    p1Indicator: document.getElementById('p1-indicator'),
    p2Indicator: document.getElementById('p2-indicator'),
    scoreP1: document.getElementById('score-p1'),
    scoreP2: document.getElementById('score-p2'),
    restartBtn: document.getElementById('restart-btn'),
    instructionsModal: document.getElementById('instructions-modal'),
    closeModalBtn: document.getElementById('close-modal-btn')
};

/**
 * Initialize the Board Graph (Nine Men's Morris Layout - 24 points)
 */
function initBoardGraph() {
    const nodes = [];
    const lines = [];

    // Define the 3 squares (Inner, Middle, Outer)
    const offset = 80; // Padding from edges
    const size = BOARD_SIZE - 2 * offset;
    const center = BOARD_SIZE / 2;

    // Radii for squares (from center)
    const radii = [
        size * 0.18, // Inner
        size * 0.38, // Middle
        size * 0.58   // Outer - slightly larger to fill space
    ];

    // Create 8 nodes for each square
    radii.forEach((r, sqIdx) => {
        const base = sqIdx * 8;
        nodes.push({ id: base + 0, x: center - r, y: center - r });
        nodes.push({ id: base + 1, x: center, y: center - r });
        nodes.push({ id: base + 2, x: center + r, y: center - r });
        nodes.push({ id: base + 3, x: center + r, y: center });
        nodes.push({ id: base + 4, x: center + r, y: center + r });
        nodes.push({ id: base + 5, x: center, y: center + r });
        nodes.push({ id: base + 6, x: center - r, y: center + r });
        nodes.push({ id: base + 7, x: center - r, y: center });
    });

    // Define Lines... (Same logic as before)
    for (let s = 0; s < 3; s++) {
        const b = s * 8;
        lines.push([b + 0, b + 1, b + 2]);
        lines.push([b + 2, b + 3, b + 4]);
        lines.push([b + 4, b + 5, b + 6]);
        lines.push([b + 6, b + 7, b + 0]);
    }

    // Cross connections
    lines.push([1, 9, 17]);
    lines.push([3, 11, 19]);
    lines.push([5, 13, 21]);
    lines.push([7, 15, 23]);

    // Diagonals (X) - Optional if matching image exactly (Image usually doesn't have diagonals in standard Mill, but prompt image MIGHT. Let's look closer at image).
    // The provided image is Nine Men's Morris. Standard Nine Men's Morris does NOT have diagonal lines connecting corners.
    // However, the previous code INCLUDED diagonals. 
    // Looking at the uploaded image "uploaded_media_1770012373899.png"...
    // It has: 3 squares. Cross connections at midpoints.
    // It DOES have diagonals connecting the corners of the squares? 
    // Wait, let me check the image again.
    // The image has diagonals connecting the corners of the concentric squares. 
    // YES, it clearly shows X shaped connections at the corners.
    // So keep diagonals.
    lines.push([0, 8, 16]);
    lines.push([2, 10, 18]);
    lines.push([4, 12, 20]);
    lines.push([6, 14, 22]);

    state.nodes = nodes;
    state.lines = lines;
}

/**
 * Render the board SVG
 */
function renderBoard() {
    elements.linesLayer.innerHTML = '';
    elements.nodesLayer.innerHTML = '';

    // Draw Lines
    state.lines.forEach((lineIndices, idx) => {
        const n1 = state.nodes[lineIndices[0]];
        const n3 = state.nodes[lineIndices[2]];

        const lineEl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        lineEl.setAttribute('x1', n1.x);
        lineEl.setAttribute('y1', n1.y);
        lineEl.setAttribute('x2', n3.x);
        lineEl.setAttribute('y2', n3.y);
        lineEl.classList.add('board-line');
        lineEl.dataset.lineIdx = idx;
        elements.linesLayer.appendChild(lineEl);
    });

    // Draw Nodes
    state.nodes.forEach(node => {
        const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        group.classList.add('node-group');
        group.setAttribute('transform', `translate(${node.x}, ${node.y})`);
        group.dataset.id = node.id;
        group.onclick = () => handleNodeClick(node.id);

        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.classList.add('board-node');
        group.appendChild(circle);

        // Add a second circle for the gem (visual only, shown via CSS)
        // Actually CSS on same circle is cleaner

        elements.nodesLayer.appendChild(group);
    });
}

/**
 * Handle user interaction
 */
function handleNodeClick(nodeId) {
    if (state.gameOver) return;
    if (state.board[nodeId] !== undefined) return;

    placePiece(nodeId, state.currentPlayer);

    // Check for "Mill" (3 in a row)
    const MillMade = checkScoring(); // This updates scores internally

    if (state.movesValues >= 24) {
        endGame();
        return;
    }

    switchTurn();
}

function placePiece(nodeId, player) {
    state.board[nodeId] = player;
    state.movesValues++;

    const nodeGroup = document.querySelector(`.node-group[data-id="${nodeId}"]`);
    if (nodeGroup) {
        nodeGroup.dataset.player = player;

        // Add a pop animation
        const anim = document.createElementNS('http://www.w3.org/2000/svg', 'animateTransform');
        anim.setAttribute('attributeName', 'transform');
        anim.setAttribute('type', 'scale');
        anim.setAttribute('from', '0');
        anim.setAttribute('to', '1');
        anim.setAttribute('dur', '0.2s');
        anim.setAttribute('fill', 'freeze');
        // This is tricky on 'g' with existing transform. 
        // Better to animate CSS radius or opacity.
    }
}

function checkScoring() {
    let scored = false;

    state.lines.forEach((line, idx) => {
        const p1 = state.board[line[0]];
        const p2 = state.board[line[1]];
        const p3 = state.board[line[2]];

        if (p1 && p1 === p2 && p2 === p3) {
            if (!state.scoredLines.includes(idx)) {
                state.scoredLines.push(idx);
                addScore(p1);
                highlightLine(idx, p1);
                scored = true;
            }
        }
    });
    return scored;
}

function addScore(player) {
    state.scores[player]++;
    document.getElementById(`score-p${player}`).textContent = state.scores[player];
}

function highlightLine(lineIdx, player) {
    const lineIndices = state.lines[lineIdx];
    const n1 = state.nodes[lineIndices[0]];
    const n3 = state.nodes[lineIndices[2]];

    const lineEl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    lineEl.setAttribute('x1', n1.x);
    lineEl.setAttribute('y1', n1.y);
    lineEl.setAttribute('x2', n3.x);
    lineEl.setAttribute('y2', n3.y);
    lineEl.classList.add('scored-line');
    lineEl.classList.add(`p${player}`);

    elements.linesLayer.appendChild(lineEl);
}

function switchTurn() {
    state.currentPlayer = state.currentPlayer === 1 ? 2 : 1;

    // Toggle active panel
    if (state.currentPlayer === 1) {
        elements.p1Panel.classList.add('active');
        elements.p2Panel.classList.remove('active');
        elements.p1Indicator.classList.remove('hidden');
        elements.p2Indicator.classList.add('hidden');
    } else {
        elements.p1Panel.classList.remove('active');
        elements.p2Panel.classList.add('active');
        elements.p1Indicator.classList.add('hidden');
        elements.p2Indicator.classList.remove('hidden');
    }
}

function endGame() {
    state.gameOver = true;
}

function restartGame() {
    state = {
        currentPlayer: 1,
        scores: { 1: 0, 2: 0 },
        board: {},
        nodes: state.nodes,
        lines: state.lines,
        scoredLines: [],
        gameOver: false,
        movesValues: 0
    };

    elements.nodesLayer.innerHTML = '';
    elements.linesLayer.innerHTML = '';
    renderBoard();

    elements.scoreP1.textContent = '0';
    elements.scoreP2.textContent = '0';

    // Reset Turn UI
    elements.p1Panel.classList.add('active');
    elements.p2Panel.classList.remove('active');
    elements.p1Indicator.classList.remove('hidden');
    elements.p2Indicator.classList.add('hidden');
}

// Init
initBoardGraph();
renderBoard();

// Initial Turn UI
elements.p1Panel.classList.add('active');

// Event Listeners
if (elements.restartBtn) elements.restartBtn.addEventListener('click', restartGame);
if (elements.closeModalBtn) {
    elements.closeModalBtn.addEventListener('click', () => {
        elements.instructionsModal.style.display = 'none';
        // Alternativamente: elements.instructionsModal.remove(); para eliminarlo del DOM.
    });
}
