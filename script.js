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

    let time = 0;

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

    function update() {
        updateSpores();
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawCavernBackground();
        drawMyceliumTendrils();
        for (const m of mushrooms) {
            drawMushroom(m);
        }
        drawSpores();
    }

    function gameLoop() {
        update();
        render();
        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
});
