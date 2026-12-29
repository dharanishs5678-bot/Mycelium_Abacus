document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // Pre-generated floating bioluminescent spores
    const spores = Array.from({ length: 45 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: 1 + Math.random() * 2,
        speedY: -0.15 - Math.random() * 0.25,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.5,
        color: Math.random() > 0.4 ? '#5eead4' : '#a7f3d0'
    }));

    // Static mushroom placements in the grove
    const mushrooms = [
        { x: 95, y: 435, scale: 1.1, capColor: '#0d9488', glowColor: 'rgba(45, 212, 191, 0.28)' },
        { x: 145, y: 445, scale: 0.65, capColor: '#14b8a6', glowColor: 'rgba(94, 234, 212, 0.25)' },
        { x: 250, y: 448, scale: 0.5, capColor: '#6366f1', glowColor: 'rgba(129, 140, 248, 0.25)' },
        { x: 560, y: 446, scale: 0.75, capColor: '#0d9488', glowColor: 'rgba(45, 212, 191, 0.25)' },
        { x: 675, y: 432, scale: 1.25, capColor: '#7c3aed', glowColor: 'rgba(167, 139, 250, 0.28)' },
        { x: 730, y: 444, scale: 0.6, capColor: '#14b8a6', glowColor: 'rgba(94, 234, 212, 0.22)' }
    ];

    // Hyphae-network abacus structure
    const abacus = {
        x: 160,
        y: 85,
        width: 480,
        height: 290,
        paddingX: 36,
        paddingY: 42,
        rodCount: 5,
        beadsPerRod: 5,
        beadRadius: 14,
        rods: []
    };

    // Initialize hyphae rods and colourful spore bead counters
    const rodSpacing = (abacus.height - abacus.paddingY * 2) / (abacus.rodCount - 1);
    const beadPalette = ['#f43f5e', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#a78bfa', '#f472b6'];

    for (let r = 0; r < abacus.rodCount; r++) {
        const rodY = abacus.y + abacus.paddingY + r * rodSpacing;
        const startX = abacus.x + abacus.paddingX + abacus.beadRadius + 6;
        const stepX = abacus.beadRadius * 2 + 6;
        const beads = [];

        for (let b = 0; b < abacus.beadsPerRod; b++) {
            const restX = startX + b * stepX;
            const activeX = abacus.x + abacus.width - abacus.paddingX - abacus.beadRadius - 42 - (abacus.beadsPerRod - 1 - b) * stepX;
            beads.push({
                x: restX,
                targetX: restX,
                restX,
                activeX,
                y: rodY,
                value: b + 1,
                color: beadPalette[(r + b) % beadPalette.length],
                active: false,
                lockedTimer: 0
            });
        }

        const rodX1 = abacus.x + 18;
        const rodX2 = abacus.x + abacus.width - 54;
        const deadEnd = (r === 1 || r === 3) ? { x: rodX2 - 18, radius: 12 } : null;

        abacus.rods.push({
            y: rodY,
            x1: rodX1,
            x2: rodX2,
            deadEnd,
            boundaryFlash: { side: null, timer: 0 },
            beads
        });
    }

    let time = 0;
    let hoveredBead = null;
    let draggedBead = null;
    let draggedRod = null;
    let draggedIndex = -1;
    let dragStartX = 0;
    let beadStartX = 0;
    let hasDragged = false;
    let selectedRodIndex = 0;
    let selectedBeadIndex = 0;

    // Level & progression state
    const levels = [
        {
            number: 1,
            title: 'Tutorial Puzzle — Match Column Targets',
            targetColumnSums: [2, 4, 6, 8, 5],
            targetTotal: null
        },
        {
            number: 2,
            title: 'Dual-Target Balancing — Balance Lane A (15) & Lane B (25)',
            targetColumnSums: [3, 6, 9, 12, 10],
            targetTotal: 40,
            laneTargets: { laneA: 15, laneB: 25 }
        }
    ];
    let currentLevel = 1;
    let targetColumnSums = levels[0].targetColumnSums;
    let targetTotal = levels[0].targetTotal;

    // Ledge timer system (tighter time limit)
    const LEDGE_DURATION = 35;
    let ledgeTimer = LEDGE_DURATION;
    let isLedgeLocked = false;
    let lastTimestamp = performance.now();

    // Score system
    let score = 0;
    let awardedColumns = Array(abacus.beadsPerRod).fill(false);
    let levelBonusAwarded = false;

    // Periodic EMP pulse obstacle
    const EMP_INTERVAL = 9;
    function getEmpInterval() {
        return currentLevel >= 2 ? 6 : EMP_INTERVAL;
    }
    let empCooldown = getEmpInterval();
    let empWave = { active: false, radius: 0, maxRadius: 520, alpha: 0 };
    let lastUsedBead = null;

    function drawCavernBackground() {
        // Deep subterranean sky/cavern gradient
        const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        bgGrad.addColorStop(0, '#070b14');
        bgGrad.addColorStop(0.55, '#0f1b24');
        bgGrad.addColorStop(1, '#132a23');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Distant cavern rock silhouettes (ceiling & stalactites)
        ctx.fillStyle = '#05080f';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 70);
        ctx.lineTo(65, 45);
        ctx.lineTo(110, 95);
        ctx.lineTo(175, 40);
        ctx.lineTo(240, 75);
        ctx.lineTo(310, 30);
        ctx.lineTo(395, 85);
        ctx.lineTo(470, 35);
        ctx.lineTo(545, 68);
        ctx.lineTo(620, 28);
        ctx.lineTo(700, 88);
        ctx.lineTo(760, 48);
        ctx.lineTo(canvas.width, 65);
        ctx.lineTo(canvas.width, 0);
        ctx.closePath();
        ctx.fill();

        // Distant background rock mounds
        ctx.fillStyle = '#0b151a';
        ctx.beginPath();
        ctx.moveTo(0, 430);
        ctx.quadraticCurveTo(180, 350, 380, 420);
        ctx.quadraticCurveTo(580, 340, 800, 425);
        ctx.lineTo(800, 500);
        ctx.lineTo(0, 500);
        ctx.closePath();
        ctx.fill();

        // Mossy subterranean floor
        const floorGrad = ctx.createLinearGradient(0, 425, 0, canvas.height);
        floorGrad.addColorStop(0, '#14332a');
        floorGrad.addColorStop(1, '#091813');
        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        ctx.moveTo(0, 440);
        ctx.quadraticCurveTo(200, 422, 400, 438);
        ctx.quadraticCurveTo(600, 452, 800, 430);
        ctx.lineTo(800, 500);
        ctx.lineTo(0, 500);
        ctx.closePath();
        ctx.fill();
    }

    function drawMyceliumTendrils() {
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.14)';
        ctx.lineWidth = 1.5;

        const paths = [
            [40, 455, 160, 470, 290, 450],
            [260, 465, 410, 485, 570, 462],
            [520, 475, 650, 455, 770, 478]
        ];

        for (const [x1, y1, cx, cy, x2, y2] of paths) {
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.quadraticCurveTo(cx, cy, x2, y2);
            ctx.stroke();
        }
    }

    function drawMushroom({ x, y, scale, capColor, glowColor }) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        // Soft bioluminescent aura
        const glow = ctx.createRadialGradient(0, -35, 4, 0, -35, 55);
        glow.addColorStop(0, glowColor);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -35, 55, 0, Math.PI * 2);
        ctx.fill();

        // Stem
        ctx.fillStyle = '#d1fae5';
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.quadraticCurveTo(-4, -22, -5, -36);
        ctx.lineTo(5, -36);
        ctx.quadraticCurveTo(4, -22, 6, 0);
        ctx.closePath();
        ctx.fill();

        // Cap
        ctx.fillStyle = capColor;
        ctx.beginPath();
        ctx.ellipse(0, -36, 26, 15, 0, Math.PI, 0);
        ctx.quadraticCurveTo(0, -30, -26, -36);
        ctx.fill();

        // Glowing spots on cap
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(-10, -42, 2.5, 0, Math.PI * 2);
        ctx.arc(8, -44, 2, 0, Math.PI * 2);
        ctx.arc(2, -39, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function updateSpores() {
        time += 0.02;
        for (const s of spores) {
            s.y += s.speedY;
            s.x += Math.sin(time + s.driftPhase) * 0.25;

            if (s.y < -5) {
                s.y = canvas.height + 5;
                s.x = Math.random() * canvas.width;
            }
        }
    }

    function drawSpores() {
        for (const s of spores) {
            ctx.save();
            ctx.globalAlpha = s.alpha * (0.7 + 0.3 * Math.sin(time * 2 + s.driftPhase));
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    function getColumnSums() {
        const sums = Array(abacus.beadsPerRod).fill(0);
        for (const rod of abacus.rods) {
            for (let b = 0; b < rod.beads.length; b++) {
                if (rod.beads[b].active) {
                    sums[b] += rod.beads[b].value;
                }
            }
        }
        return sums;
    }

    function getLaneSums() {
        let laneA = 0;
        let laneB = 0;
        abacus.rods.forEach((rod, idx) => {
            const rodSum = rod.beads.filter((b) => b.active).reduce((s, b) => s + b.value, 0);
            if (idx < 2) laneA += rodSum;
            else laneB += rodSum;
        });
        return { laneA, laneB };
    }

    function validatePuzzle(columnSums) {
        const columnStates = columnSums.map((sum, idx) => {
            const target = targetColumnSums[idx];
            if (sum === target) return 'match';
            return sum > target ? 'over' : 'under';
        });
        const matchedCount = columnStates.filter((state) => state === 'match').length;
        const totalValue = columnSums.reduce((a, b) => a + b, 0);
        const totalMatched = targetTotal === null || totalValue === targetTotal;
        const laneTargets = levels[currentLevel - 1].laneTargets;
        const laneSums = getLaneSums();
        const lanesMatched = !laneTargets || (laneSums.laneA === laneTargets.laneA && laneSums.laneB === laneTargets.laneB);
        return {
            isSolved: matchedCount === targetColumnSums.length && totalMatched && lanesMatched,
            matchedCount,
            totalColumns: targetColumnSums.length,
            totalMatched,
            lanesMatched,
            laneSums,
            columnStates
        };
    }

    function drawAbacus() {
        const { x, y, width, height, beadRadius, rods } = abacus;

        // Outer frame backing
        ctx.save();
        ctx.fillStyle = 'rgba(10, 20, 24, 0.78)';
        ctx.strokeStyle = '#1f4d3f';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, 16);
        ctx.fill();
        ctx.stroke();

        // Subtle inner bioluminescent rim
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x + 6, y + 6, width - 12, height - 12, 12);
        ctx.stroke();

        // Column alignment guides, labels, and column sums
        const columnSums = getColumnSums();
        const validation = validatePuzzle(columnSums);
        ctx.save();
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.12)';
        ctx.lineWidth = 1;
        for (let b = 0; b < abacus.beadsPerRod; b++) {
            const colX = rods[0].beads[b].restX;
            ctx.beginPath();
            ctx.moveTo(colX, y + 24);
            ctx.lineTo(colX, y + height - 38);
            ctx.stroke();

            ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
            ctx.font = '11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`C${b + 1}`, colX, y + 18);

            // Current / Target sum below each column
            const current = columnSums[b];
            const target = targetColumnSums[b];
            const isMatch = current === target;
            const isOver = current > target;
            ctx.fillStyle = isMatch ? '#34d399' : isOver ? '#f87171' : 'rgba(209, 250, 229, 0.75)';
            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.fillText(`${current}/${target}`, colX, y + height - 30);
        }
        ctx.restore();

        // Split-lane divider between upper lane (Rods 1-2) and lower lane (Rods 3-5)
        const splitY = (rods[1].y + rods[2].y) / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x + 14, splitY);
        ctx.lineTo(x + width - 14, splitY);
        ctx.stroke();
        ctx.setLineDash([]);

        const laneTargets = levels[currentLevel - 1].laneTargets;
        ctx.fillStyle = 'rgba(167, 243, 208, 0.5)';
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
            laneTargets ? `LANE A: ${validation.laneSums.laneA}/${laneTargets.laneA}` : 'LANE A',
            x + 16,
            rods[0].y - 18
        );
        ctx.fillText(
            laneTargets ? `LANE B: ${validation.laneSums.laneB}/${laneTargets.laneB}` : 'LANE B',
            x + 16,
            splitY + 12
        );
        ctx.restore();

        // Hyphae rods & spore beads
        for (const rod of rods) {
            // Glowing hyphae strand
            ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(rod.x1, rod.y);
            ctx.lineTo(rod.x2, rod.y);
            ctx.stroke();

            // Dormant spore dead-end obstacle
            if (rod.deadEnd) {
                const { x: dx, radius: dr } = rod.deadEnd;
                ctx.save();
                ctx.fillStyle = '#374151';
                ctx.strokeStyle = '#9ca3af';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(dx, rod.y, dr, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Dormant X mark
                ctx.strokeStyle = '#f87171';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(dx - 4, rod.y - 4);
                ctx.lineTo(dx + 4, rod.y + 4);
                ctx.moveTo(dx + 4, rod.y - 4);
                ctx.lineTo(dx - 4, rod.y + 4);
                ctx.stroke();
                ctx.restore();
            }

            // Path boundary collision flash
            if (rod.boundaryFlash.timer > 0) {
                const flashX = rod.boundaryFlash.side === 'left' ? rod.x1 : rod.x2;
                ctx.save();
                ctx.strokeStyle = `rgba(248, 113, 113, ${rod.boundaryFlash.timer / 12})`;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(flashX, rod.y - 16);
                ctx.lineTo(flashX, rod.y + 16);
                ctx.stroke();
                ctx.restore();
            }

            // Spore beads
            const rodIndex = rods.indexOf(rod);
            for (let bIdx = 0; bIdx < rod.beads.length; bIdx++) {
                const bead = rod.beads[bIdx];
                const glow = ctx.createRadialGradient(
                    bead.x - 3, bead.y - 3, 2,
                    bead.x, bead.y, beadRadius + 4
                );
                glow.addColorStop(0, '#ffffff');
                glow.addColorStop(0.35, bead.color);
                glow.addColorStop(1, 'rgba(0, 0, 0, 0)');

                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(bead.x, bead.y, beadRadius + 4, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = bead.color;
                ctx.beginPath();
                ctx.arc(bead.x, bead.y, beadRadius, 0, Math.PI * 2);
                ctx.fill();

                // Specular highlight
                ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
                ctx.beginPath();
                ctx.arc(bead.x - 4, bead.y - 4, 3.5, 0, Math.PI * 2);
                ctx.fill();

                // Bead numerical value
                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 12px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(bead.value), bead.x, bead.y + 1);

                // Hover / drag ring
                if (bead === hoveredBead || bead === draggedBead) {
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(bead.x, bead.y, beadRadius + 3, 0, Math.PI * 2);
                    ctx.stroke();
                }

                // Keyboard selection ring
                if (rodIndex === selectedRodIndex && bIdx === selectedBeadIndex) {
                    ctx.save();
                    ctx.setLineDash([4, 3]);
                    ctx.strokeStyle = '#fde047';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(bead.x, bead.y, beadRadius + 6, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }

                // Temporary EMP switch-lock ring
                if (bead.lockedTimer > 0) {
                    ctx.save();
                    ctx.strokeStyle = '#ef4444';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    ctx.arc(bead.x, bead.y, beadRadius + 4, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                }
            }
            // Rod value sum badge
            const rodValue = rod.beads
                .filter((b) => b.active)
                .reduce((sum, b) => sum + b.value, 0);
            const badgeX = abacus.x + abacus.width - 30;
            ctx.fillStyle = rodValue > 0 ? 'rgba(45, 212, 191, 0.2)' : 'rgba(255, 255, 255, 0.06)';
            ctx.strokeStyle = rodValue > 0 ? '#2dd4bf' : 'rgba(255, 255, 255, 0.18)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(badgeX, rod.y, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = rodValue > 0 ? '#5eead4' : '#9ca3af';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(rodValue), badgeX, rod.y + 1);
        }

        // Total value & puzzle validation status
        const totalValue = rods.reduce(
            (sum, rod) => sum + rod.beads.filter((b) => b.active).reduce((s, b) => s + b.value, 0),
            0
        );
        ctx.fillStyle = validation.isSolved ? '#34d399' : '#a7f3d0';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
            validation.isSolved
                ? `Puzzle Solved! All ${validation.totalColumns} Columns Validated (Total: ${totalValue})`
                : `Columns Validated: ${validation.matchedCount}/${validation.totalColumns}  |  Total Value: ${totalValue}`,
            x + width / 2,
            y + height - 14
        );

        // Ledge timer bar above the abacus
        const barWidth = width;
        const barHeight = 10;
        const barX = x;
        const barY = y - 24;
        const ratio = Math.max(0, ledgeTimer / LEDGE_DURATION);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barWidth, barHeight, 5);
        ctx.fill();

        ctx.fillStyle = isLedgeLocked ? '#ef4444' : ledgeTimer <= 10 ? '#ef4444' : ratio < 0.35 ? '#f59e0b' : '#2dd4bf';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barWidth * ratio, barHeight, 5);
        ctx.fill();

        ctx.fillStyle = isLedgeLocked ? '#fca5a5' : ledgeTimer <= 10 ? '#fca5a5' : '#d1fae5';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(
            isLedgeLocked ? 'TIME EXPIRED — LOCKED (Press R)' : `Time Left: ${Math.ceil(ledgeTimer)}s`,
            barX + barWidth,
            barY - 8
        );

        ctx.fillStyle = empCooldown <= 3 ? '#38bdf8' : 'rgba(186, 230, 253, 0.8)';
        ctx.textAlign = 'left';
        ctx.fillText(`EMP Pulse: ${Math.ceil(empCooldown)}s`, barX, barY - 8);

        // Level title & tutorial hint
        const levelCfg = levels[currentLevel - 1];
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Level ${currentLevel}: ${levelCfg.title}`, x + width / 2, 24);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Score: ${score}`, canvas.width - 20, 24);

        // Locked overlay when timer expires (Lose Condition)
        if (isLedgeLocked) {
            ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
            ctx.beginPath();
            ctx.roundRect(x, y, width, height, 16);
            ctx.fill();

            ctx.fillStyle = '#fca5a5';
            ctx.font = 'bold 20px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('FAILURE! Ledger Locked — Time Expired', x + width / 2, y + height / 2 - 12);
            ctx.fillStyle = '#fee2e2';
            ctx.font = '13px system-ui, sans-serif';
            ctx.fillText(`Final Score: ${score}  |  Press R to Retry`, x + width / 2, y + height / 2 + 16);
        } else if (validation.isSolved) {
            ctx.fillStyle = 'rgba(6, 78, 59, 0.45)';
            ctx.beginPath();
            ctx.roundRect(x, y, width, height, 16);
            ctx.fill();

            ctx.fillStyle = '#34d399';
            ctx.font = 'bold 20px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
                currentLevel === levels.length
                    ? 'VICTORY! All Target Sums Balanced!'
                    : `Level ${currentLevel} Complete!`,
                x + width / 2,
                y + height / 2 - 12
            );
            ctx.fillStyle = '#d1fae5';
            ctx.font = '13px system-ui, sans-serif';
            ctx.fillText(
                currentLevel < levels.length
                    ? 'Press N for Level 2  |  R to Replay'
                    : `Final Score: ${score}  |  Press R to Play Again`,
                x + width / 2,
                y + height / 2 + 16
            );
        }

        ctx.restore();
    }

    function updateBeads(dt) {
        for (const rod of abacus.rods) {
            if (rod.boundaryFlash.timer > 0) {
                rod.boundaryFlash.timer -= 1;
            }
            const leftBound = rod.x1 + abacus.beadRadius;
            const rightBound = rod.deadEnd
                ? rod.deadEnd.x - rod.deadEnd.radius - abacus.beadRadius
                : rod.x2 - abacus.beadRadius;

            for (const bead of rod.beads) {
                if (bead.lockedTimer > 0) {
                    bead.lockedTimer = Math.max(0, bead.lockedTimer - dt);
                }
                if (bead !== draggedBead) {
                    bead.x += (bead.targetX - bead.x) * 0.2;
                }
                bead.x = Math.max(leftBound, Math.min(rightBound, bead.x));
            }
        }
    }

    function getCanvasCoords(event) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * (canvas.width / rect.width),
            y: (event.clientY - rect.top) * (canvas.height / rect.height)
        };
    }

    function findBeadAt(x, y) {
        for (const rod of abacus.rods) {
            for (let i = 0; i < rod.beads.length; i++) {
                const bead = rod.beads[i];
                if (Math.hypot(x - bead.x, y - bead.y) <= abacus.beadRadius + 4) {
                    return { bead, rod, index: i };
                }
            }
        }
        return null;
    }

    function startDrag(x, y) {
        if (isLedgeLocked) return;
        const hit = findBeadAt(x, y);
        if (hit && hit.bead.lockedTimer <= 0) {
            draggedBead = hit.bead;
            draggedRod = hit.rod;
            draggedIndex = hit.index;
            dragStartX = x;
            beadStartX = draggedBead.x;
            hasDragged = false;
            canvas.style.cursor = 'grabbing';
        }
    }

    function moveDrag(x, y) {
        if (draggedBead && draggedRod) {
            const dx = x - dragStartX;
            if (Math.abs(dx) > 4) {
                hasDragged = true;
            }
            const minGap = abacus.beadRadius * 2 + 4;
            const prevBead = draggedRod.beads[draggedIndex - 1];
            const nextBead = draggedRod.beads[draggedIndex + 1];
            const leftBound = draggedRod.x1 + abacus.beadRadius;
            const rightBound = draggedRod.deadEnd
                ? draggedRod.deadEnd.x - draggedRod.deadEnd.radius - abacus.beadRadius
                : draggedRod.x2 - abacus.beadRadius;
            const minX = prevBead ? prevBead.x + minGap : leftBound;
            const maxX = nextBead ? nextBead.x - minGap : rightBound;

            const desiredX = beadStartX + dx;
            if (desiredX <= leftBound) {
                draggedRod.boundaryFlash = { side: 'left', timer: 12 };
            } else if (desiredX >= rightBound) {
                draggedRod.boundaryFlash = { side: 'right', timer: 12 };
            }

            draggedBead.x = Math.max(minX, Math.min(maxX, desiredX));
            return;
        }

        const hit = findBeadAt(x, y);
        hoveredBead = hit ? hit.bead : null;
        canvas.style.cursor = hoveredBead ? 'grab' : 'default';
    }

    function isPathBlocked(rod, targetX) {
        if (!rod.deadEnd) return false;
        const maxAllowedX = rod.deadEnd.x - rod.deadEnd.radius - abacus.beadRadius;
        return targetX > maxAllowedX;
    }

    function releaseBead() {
        if (!draggedBead) return;

        if (hasDragged) {
            const midX = (draggedBead.restX + draggedBead.activeX) / 2;
            const wantsActive = draggedBead.x >= midX;
            if (wantsActive && isPathBlocked(draggedRod, draggedBead.activeX)) {
                draggedBead.active = false;
                draggedRod.boundaryFlash = { side: 'right', timer: 12 };
            } else {
                draggedBead.active = wantsActive;
            }
        } else {
            const wantsActive = !draggedBead.active;
            if (wantsActive && isPathBlocked(draggedRod, draggedBead.activeX)) {
                draggedRod.boundaryFlash = { side: 'right', timer: 12 };
            } else {
                draggedBead.active = wantsActive;
            }
        }

        draggedBead.targetX = draggedBead.active ? draggedBead.activeX : draggedBead.restX;
        lastUsedBead = draggedBead;
        draggedBead = null;
        draggedRod = null;
        draggedIndex = -1;
        canvas.style.cursor = hoveredBead ? 'grab' : 'default';
    }

    canvas.addEventListener('mousedown', (event) => {
        const { x, y } = getCanvasCoords(event);
        startDrag(x, y);
    });

    canvas.addEventListener('mousemove', (event) => {
        const { x, y } = getCanvasCoords(event);
        moveDrag(x, y);
    });

    canvas.addEventListener('mouseup', releaseBead);
    canvas.addEventListener('mouseleave', () => {
        hoveredBead = null;
        releaseBead();
    });

    // Touch support for sliding beads along hyphae paths
    canvas.addEventListener('touchstart', (event) => {
        if (event.touches.length === 1) {
            event.preventDefault();
            const { x, y } = getCanvasCoords(event.touches[0]);
            startDrag(x, y);
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (event) => {
        if (event.touches.length === 1) {
            event.preventDefault();
            const { x, y } = getCanvasCoords(event.touches[0]);
            moveDrag(x, y);
        }
    }, { passive: false });

    canvas.addEventListener('touchend', releaseBead);

    // Keyboard controls for bead selection and movement
    document.addEventListener('keydown', (event) => {
        const key = event.key;

        if (key === 'ArrowUp' || key === 'w' || key === 'W') {
            event.preventDefault();
            selectedRodIndex = (selectedRodIndex - 1 + abacus.rodCount) % abacus.rodCount;
        } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
            event.preventDefault();
            selectedRodIndex = (selectedRodIndex + 1) % abacus.rodCount;
        } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
            event.preventDefault();
            selectedBeadIndex = (selectedBeadIndex - 1 + abacus.beadsPerRod) % abacus.beadsPerRod;
        } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
            event.preventDefault();
            selectedBeadIndex = (selectedBeadIndex + 1) % abacus.beadsPerRod;
        } else if (key === ' ' || key === 'Enter') {
            event.preventDefault();
            if (isLedgeLocked) return;
            const rod = abacus.rods[selectedRodIndex];
            const bead = rod.beads[selectedBeadIndex];
            if (bead.lockedTimer > 0) return;
            const wantsActive = !bead.active;
            if (wantsActive && isPathBlocked(rod, bead.activeX)) {
                rod.boundaryFlash = { side: 'right', timer: 12 };
                return;
            }
            bead.active = wantsActive;
            bead.targetX = bead.active ? bead.activeX : bead.restX;
            lastUsedBead = bead;
        } else if (key === 'n' || key === 'N') {
            const validation = validatePuzzle(getColumnSums());
            if (validation.isSolved && currentLevel < levels.length) {
                currentLevel += 1;
                const cfg = levels[currentLevel - 1];
                targetColumnSums = cfg.targetColumnSums;
                targetTotal = cfg.targetTotal;
                ledgeTimer = LEDGE_DURATION;
                isLedgeLocked = false;
                empCooldown = EMP_INTERVAL;
                empWave.active = false;
                lastUsedBead = null;
                for (const rod of abacus.rods) {
                    for (const bead of rod.beads) {
                        bead.active = false;
                        bead.targetX = bead.restX;
                        bead.lockedTimer = 0;
                    }
                }
            }
        } else if (key === 'r' || key === 'R') {
            if (event.shiftKey) {
                restartGame();
            } else {
                replayLevel();
            }
        } else if (key === 'l' || key === 'L') {
            for (const rod of abacus.rods) {
                for (const bead of rod.beads) {
                    bead.targetX = bead.active ? bead.activeX : bead.restX;
                }
            }
        }
    });

    function replayLevel() {
        ledgeTimer = LEDGE_DURATION;
        isLedgeLocked = false;
        empCooldown = getEmpInterval();
        empWave.active = false;
        lastUsedBead = null;
        awardedColumns.fill(false);
        levelBonusAwarded = false;
        for (const rod of abacus.rods) {
            for (const bead of rod.beads) {
                bead.active = false;
                bead.targetX = bead.restX;
                bead.lockedTimer = 0;
            }
        }
    }

    function restartGame() {
        currentLevel = 1;
        targetColumnSums = levels[0].targetColumnSums;
        targetTotal = levels[0].targetTotal;
        score = 0;
        replayLevel();
    }

    document.getElementById('replayBtn').addEventListener('click', replayLevel);
    document.getElementById('restartBtn').addEventListener('click', restartGame);

    function triggerEmpPulse() {
        empWave = { active: true, radius: 10, maxRadius: 520, alpha: 0.9 };

        // Scramble up to 2 active beads back to resting position
        const activeBeads = [];
        for (const rod of abacus.rods) {
            for (const bead of rod.beads) {
                if (bead.active) activeBeads.push(bead);
            }
        }
        const scrambleCount = currentLevel >= 2 ? 3 : 2;
        for (let i = 0; i < scrambleCount && activeBeads.length > 0; i++) {
            const idx = Math.floor(Math.random() * activeBeads.length);
            const [bead] = activeBeads.splice(idx, 1);
            bead.active = false;
            bead.targetX = bead.restX;
        }

        // Temporarily lock the most recently used bead switch
        if (lastUsedBead) {
            lastUsedBead.lockedTimer = currentLevel >= 2 ? 6 : 5;
        }
    }

    function drawEmpWave() {
        if (!empWave.active) return;
        const cx = abacus.x + abacus.width / 2;
        const cy = abacus.y + abacus.height / 2;

        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${empWave.alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, empWave.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    function update(now) {
        const dt = Math.min(0.1, (now - lastTimestamp) / 1000);
        lastTimestamp = now;

        if (!isLedgeLocked) {
            const validation = validatePuzzle(getColumnSums());
            validation.columnStates.forEach((state, idx) => {
                if (state === 'match' && !awardedColumns[idx]) {
                    awardedColumns[idx] = true;
                    score += 100;
                }
            });

            if (validation.isSolved && !levelBonusAwarded) {
                levelBonusAwarded = true;
                score += 500 + Math.ceil(ledgeTimer) * 10;
            }

            if (!validation.isSolved) {
                ledgeTimer = Math.max(0, ledgeTimer - dt);
                if (ledgeTimer === 0) {
                    isLedgeLocked = true;
                    draggedBead = null;
                }

                empCooldown -= dt;
                if (empCooldown <= 0) {
                    empCooldown = getEmpInterval();
                    triggerEmpPulse();
                }
            }
        }

        if (empWave.active) {
            empWave.radius += 10;
            empWave.alpha = Math.max(0, 1 - empWave.radius / empWave.maxRadius);
            if (empWave.radius >= empWave.maxRadius) {
                empWave.active = false;
            }
        }

        updateSpores();
        updateBeads(dt);
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawCavernBackground();
        drawMyceliumTendrils();
        for (const m of mushrooms) {
            drawMushroom(m);
        }
        drawAbacus();
        drawEmpWave();
        drawSpores();
    }

    function gameLoop(now) {
        update(now);
        render();
        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
});
