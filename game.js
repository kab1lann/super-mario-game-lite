// Canvas setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game state
let gameState = 'playing'; // 'playing', 'paused', 'gameOver'
let currentLevel = 1;
let score = 0;
let gameTime = 0;

// Camera
const camera = {
    x: 0,
    y: 0,
    width: canvas.width,
    height: canvas.height,
    follow: function(target) {
        this.x = target.x - this.width / 2;
        this.y = target.y - this.height / 2;
        
        // Keep camera in bounds
        this.x = Math.max(0, Math.min(this.x, 2000 - this.width));
        this.y = Math.max(0, Math.min(this.y, 1200 - this.height));
    }
};

// Player class
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 25;
        this.height = 35;
        this.health = 100;
        this.maxHealth = 100;
        this.mana = 50;
        this.maxMana = 50;
        this.speed = 4;
        this.dx = 0;
        this.dy = 0;
        this.grounded = false;
        this.jumping = false;
        this.attacking = false;
        this.attackCooldown = 0;
        this.magicCooldown = 0;
        this.invulnerable = 0;
        this.facing = 1; // 1 = right, -1 = left
        
        // Animation
        this.animFrame = 0;
        this.animSpeed = 0.2;
        this.animState = 'idle'; // 'idle', 'walking', 'jumping', 'attacking'
        
        // Inventory
        this.gold = 0;
        this.potions = 3;
        this.weapon = 'Sword';
        this.shield = 'Basic';
        this.attackDamage = 25;
    }
    
    update() {
        // Handle input
        this.handleInput();
        
        // Apply physics
        this.applyPhysics();
        
        // Update animation
        this.updateAnimation();
        
        // Update cooldowns
        if (this.attackCooldown > 0) this.attackCooldown--;
        if (this.magicCooldown > 0) this.magicCooldown--;
        if (this.invulnerable > 0) this.invulnerable--;
        
        // Regenerate mana
        if (this.mana < this.maxMana && gameTime % 120 === 0) {
            this.mana = Math.min(this.maxMana, this.mana + 1);
        }
        
        // Update camera
        camera.follow(this);
    }
    
    handleInput() {
        this.dx = 0;
        this.animState = 'idle';
        
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
            this.dx = -this.speed;
            this.facing = -1;
            this.animState = 'walking';
        }
        if (keys['ArrowRight'] || keys['d'] || keys['D']) {
            this.dx = this.speed;
            this.facing = 1;
            this.animState = 'walking';
        }
        if ((keys['ArrowUp'] || keys['w'] || keys['W']) && this.grounded) {
            this.dy = -12;
            this.jumping = true;
            this.grounded = false;
            this.animState = 'jumping';
        }
        if (keys[' '] && this.attackCooldown <= 0) {
            this.attack();
        }
        if ((keys['q'] || keys['Q']) && this.potions > 0) {
            this.usePotion();
        }
        if ((keys['e'] || keys['E']) && this.magicCooldown <= 0 && this.mana >= 10) {
            this.castSpell();
        }
    }
    
    applyPhysics() {
        // Gravity
        this.dy += 0.5;
        
        // Update position
        this.x += this.dx;
        this.y += this.dy;
        
        // Platform collision
        this.grounded = false;
        for (let platform of platforms) {
            if (this.x < platform.x + platform.width &&
                this.x + this.width > platform.x &&
                this.y < platform.y + platform.height &&
                this.y + this.height > platform.y) {
                
                if (this.dy > 0 && this.y < platform.y) {
                    this.y = platform.y - this.height;
                    this.dy = 0;
                    this.grounded = true;
                    this.jumping = false;
                }
            }
        }
        
        // World boundaries
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > 2000) this.x = 2000 - this.width;
        if (this.y > 1200) {
            this.takeDamage(20);
            this.x = 100;
            this.y = 300;
        }
    }
    
    updateAnimation() {
        this.animFrame += this.animSpeed;
        if (this.animFrame >= 4) this.animFrame = 0;
        
        if (this.attacking) {
            this.animState = 'attacking';
            if (this.attackCooldown <= 15) {
                this.attacking = false;
            }
        }
    }
    
    attack() {
        this.attacking = true;
        this.attackCooldown = 30;
        
        // Create attack hitbox
        const attackBox = {
            x: this.x + (this.facing === 1 ? this.width : -30),
            y: this.y,
            width: 30,
            height: this.height
        };
        
        // Check for enemy hits
        for (let enemy of enemies) {
            if (enemy.alive && checkCollision(attackBox, enemy)) {
                enemy.takeDamage(this.attackDamage);
                // Knockback
                enemy.dx = this.facing * 3;
                
                // Create damage particle
                particles.push(new DamageParticle(enemy.x, enemy.y, this.attackDamage));
            }
        }
        
        // Create attack effect
        particles.push(new AttackParticle(attackBox.x, attackBox.y, this.facing));
    }
    
    castSpell() {
        if (this.mana >= 10) {
            this.mana -= 10;
            this.magicCooldown = 60;
            
            // Create magic projectile
            projectiles.push(new MagicProjectile(
                this.x + this.width/2,
                this.y + this.height/2,
                this.facing * 8,
                0,
                50
            ));
            
            // Create spell effect
            particles.push(new SpellParticle(this.x + this.width/2, this.y + this.height/2));
        }
    }
    
    usePotion() {
        if (this.potions > 0 && this.health < this.maxHealth) {
            this.potions--;
            this.health = Math.min(this.maxHealth, this.health + 30);
            
            // Create healing particle
            particles.push(new HealParticle(this.x + this.width/2, this.y));
        }
    }
    
    takeDamage(damage) {
        if (this.invulnerable <= 0) {
            this.health -= damage;
            this.invulnerable = 60;
            
            // Create damage particle
            particles.push(new DamageParticle(this.x, this.y, damage));
            
            if (this.health <= 0) {
                gameState = 'gameOver';
                showGameOver();
            }
        }
    }
    
    draw() {
        ctx.save();
        
        // Flash when invulnerable
        if (this.invulnerable > 0 && Math.floor(this.invulnerable / 5) % 2) {
            ctx.globalAlpha = 0.5;
        }
        
        // Draw player body
        ctx.fillStyle = '#4A90E2';
        ctx.fillRect(this.x - camera.x, this.y - camera.y, this.width, this.height);
        
        // Draw face
        ctx.fillStyle = '#FFE4B5';
        ctx.fillRect(this.x - camera.x + 5, this.y - camera.y + 5, 15, 15);
        
        // Draw eyes
        ctx.fillStyle = 'black';
        ctx.fillRect(this.x - camera.x + 7, this.y - camera.y + 8, 2, 2);
        ctx.fillRect(this.x - camera.x + 13, this.y - camera.y + 8, 2, 2);
        
        // Draw weapon
        if (this.attacking) {
            ctx.fillStyle = '#C0C0C0';
            const weaponX = this.x - camera.x + (this.facing === 1 ? this.width : -15);
            const weaponY = this.y - camera.y + 5;
            ctx.fillRect(weaponX, weaponY, 15, 3);
        }
        
        // Draw walking animation
        if (this.animState === 'walking') {
            const bounce = Math.sin(this.animFrame * Math.PI) * 2;
            ctx.translate(0, bounce);
        }
        
        ctx.restore();
        
        // Draw health bar
        this.drawHealthBar();
    }
    
    drawHealthBar() {
        const barWidth = 30;
        const barHeight = 4;
        const x = this.x - camera.x;
        const y = this.y - camera.y - 10;
        
        // Background
        ctx.fillStyle = 'red';
        ctx.fillRect(x, y, barWidth, barHeight);
        
        // Health
        ctx.fillStyle = 'green';
        ctx.fillRect(x, y, barWidth * (this.health / this.maxHealth), barHeight);
        
        // Border
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, barWidth, barHeight);
    }
}

// Enemy class
class Enemy {
    constructor(x, y, type = 'goblin') {
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 25;
        this.health = 50;
        this.maxHealth = 50;
        this.speed = 1;
        this.dx = this.speed;
        this.dy = 0;
        this.type = type;
        this.alive = true;
        this.attackCooldown = 0;
        this.aggroRange = 100;
        this.attackRange = 30;
        this.damage = 15;
        this.gold = 10;
        this.facing = 1;
        
        // Animation
        this.animFrame = 0;
        this.animSpeed = 0.1;
        
        // AI state
        this.state = 'patrol'; // 'patrol', 'chase', 'attack'
        this.patrolLeft = x - 50;
        this.patrolRight = x + 50;
    }
    
    update() {
        if (!this.alive) return;
        
        this.updateAI();
        this.applyPhysics();
        this.updateAnimation();
        
        if (this.attackCooldown > 0) this.attackCooldown--;
    }
    
    updateAI() {
        const distToPlayer = Math.abs(this.x - player.x);
        
        if (distToPlayer < this.aggroRange) {
            this.state = 'chase';
            if (distToPlayer < this.attackRange && this.attackCooldown <= 0) {
                this.attack();
            }
        } else {
            this.state = 'patrol';
        }
        
        if (this.state === 'chase') {
            this.dx = this.x < player.x ? this.speed * 1.5 : -this.speed * 1.5;
            this.facing = this.dx > 0 ? 1 : -1;
        } else if (this.state === 'patrol') {
            if (this.x <= this.patrolLeft) {
                this.dx = this.speed;
                this.facing = 1;
            } else if (this.x >= this.patrolRight) {
                this.dx = -this.speed;
                this.facing = -1;
            }
        }
    }
    
    attack() {
        this.attackCooldown = 90;
        
        // Check if player is in range
        if (Math.abs(this.x - player.x) < this.attackRange && 
            Math.abs(this.y - player.y) < this.attackRange) {
            player.takeDamage(this.damage);
        }
    }
    
    applyPhysics() {
        this.dy += 0.5;
        this.x += this.dx;
        this.y += this.dy;
        
        // Platform collision
        for (let platform of platforms) {
            if (this.x < platform.x + platform.width &&
                this.x + this.width > platform.x &&
                this.y < platform.y + platform.height &&
                this.y + this.height > platform.y) {
                
                if (this.dy > 0 && this.y < platform.y) {
                    this.y = platform.y - this.height;
                    this.dy = 0;
                }
            }
        }
    }
    
    updateAnimation() {
        this.animFrame += this.animSpeed;
        if (this.animFrame >= 4) this.animFrame = 0;
    }
    
    takeDamage(damage) {
        this.health -= damage;
        if (this.health <= 0) {
            this.die();
        }
    }
    
    die() {
        this.alive = false;
        score += 50;
        player.gold += this.gold;
        
        // Create death particle
        particles.push(new DeathParticle(this.x + this.width/2, this.y + this.height/2));
        
        // Chance to drop item
        if (Math.random() < 0.3) {
            items.push(new Item(this.x, this.y, 'potion'));
        }
    }
    
    draw() {
        if (!this.alive) return;
        
        // Draw enemy body
        ctx.fillStyle = this.type === 'goblin' ? '#8B4513' : '#FF4500';
        ctx.fillRect(this.x - camera.x, this.y - camera.y, this.width, this.height);
        
        // Draw face
        ctx.fillStyle = '#90EE90';
        ctx.fillRect(this.x - camera.x + 3, this.y - camera.y + 3, 14, 12);
        
        // Draw eyes
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x - camera.x + 5, this.y - camera.y + 6, 2, 2);
        ctx.fillRect(this.x - camera.x + 11, this.y - camera.y + 6, 2, 2);
        
        // Draw health bar
        this.drawHealthBar();
    }
    
    drawHealthBar() {
        const barWidth = 20;
        const barHeight = 3;
        const x = this.x - camera.x;
        const y = this.y - camera.y - 8;
        
        // Background
        ctx.fillStyle = 'red';
        ctx.fillRect(x, y, barWidth, barHeight);
        
        // Health
        ctx.fillStyle = 'green';
        ctx.fillRect(x, y, barWidth * (this.health / this.maxHealth), barHeight);
    }
}

// Projectile class
class MagicProjectile {
    constructor(x, y, dx, dy, damage) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.damage = damage;
        this.width = 8;
        this.height = 8;
        this.life = 180;
        this.trail = [];
    }
    
    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.life--;
        
        // Add trail
        this.trail.push({x: this.x, y: this.y});
        if (this.trail.length > 5) {
            this.trail.shift();
        }
        
        // Check enemy collision
        for (let enemy of enemies) {
            if (enemy.alive && checkCollision(this, enemy)) {
                enemy.takeDamage(this.damage);
                this.life = 0;
                particles.push(new ExplosionParticle(this.x, this.y));
                break;
            }
        }
        
        // Check platform collision
        for (let platform of platforms) {
            if (checkCollision(this, platform)) {
                this.life = 0;
                particles.push(new ExplosionParticle(this.x, this.y));
                break;
            }
        }
    }
    
    draw() {
        // Draw trail
        ctx.save();
        for (let i = 0; i < this.trail.length; i++) {
            const alpha = (i + 1) / this.trail.length * 0.5;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#00FFFF';
            ctx.fillRect(this.trail[i].x - camera.x, this.trail[i].y - camera.y, 4, 4);
        }
        ctx.restore();
        
        // Draw projectile
        ctx.fillStyle = '#00FFFF';
        ctx.fillRect(this.x - camera.x, this.y - camera.y, this.width, this.height);
        
        // Glow effect
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#00FFFF';
        ctx.fillRect(this.x - camera.x - 2, this.y - camera.y - 2, this.width + 4, this.height + 4);
        ctx.restore();
    }
    
    isDead() {
        return this.life <= 0;
    }
}

// Item class
class Item {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.width = 15;
        this.height = 15;
        this.collected = false;
        this.animFrame = 0;
        this.bobOffset = 0;
    }
    
    update() {
        this.animFrame += 0.1;
        this.bobOffset = Math.sin(this.animFrame) * 3;
        
        // Check player collision
        if (checkCollision(this, player)) {
            this.collect();
        }
    }
    
    collect() {
        this.collected = true;
        
        switch (this.type) {
            case 'potion':
                player.potions++;
                break;
            case 'gold':
                player.gold += 25;
                break;
            case 'mana':
                player.mana = Math.min(player.maxMana, player.mana + 20);
                break;
        }
        
        particles.push(new CollectParticle(this.x, this.y));
        score += 10;
    }
    
    draw() {
        if (this.collected) return;
        
        const drawY = this.y - camera.y + this.bobOffset;
        
        switch (this.type) {
            case 'potion':
                ctx.fillStyle = '#FF69B4';
                ctx.fillRect(this.x - camera.x, drawY, this.width, this.height);
                ctx.fillStyle = '#FFB6C1';
                ctx.fillRect(this.x - camera.x + 3, drawY + 3, this.width - 6, this.height - 6);
                break;
            case 'gold':
                ctx.fillStyle = '#FFD700';
                ctx.fillRect(this.x - camera.x, drawY, this.width, this.height);
                break;
            case 'mana':
                ctx.fillStyle = '#4169E1';
                ctx.fillRect(this.x - camera.x, drawY, this.width, this.height);
                break;
        }
    }
}

// Particle classes
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.life = 60;
        this.maxLife = 60;
    }
    
    update() {
        this.life--;
    }
    
    isDead() {
        return this.life <= 0;
    }
}

class DamageParticle extends Particle {
    constructor(x, y, damage) {
        super(x, y);
        this.damage = damage;
        this.dy = -2;
        this.life = 30;
    }
    
    update() {
        super.update();
        this.y += this.dy;
        this.dy += 0.1;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life / 30;
        ctx.fillStyle = '#FF0000';
        ctx.font = '12px Arial';
        ctx.fillText(`-${this.damage}`, this.x - camera.x, this.y - camera.y);
        ctx.restore();
    }
}

class AttackParticle extends Particle {
    constructor(x, y, direction) {
        super(x, y);
        this.direction = direction;
        this.life = 15;
        this.maxLife = 15;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = '#FFFF00';
        ctx.fillRect(this.x - camera.x, this.y - camera.y, 30, 5);
        ctx.restore();
    }
}

class SpellParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.particles = [];
        for (let i = 0; i < 8; i++) {
            this.particles.push({
                x: x,
                y: y,
                dx: Math.random() * 4 - 2,
                dy: Math.random() * 4 - 2,
                life: 30
            });
        }
    }
    
    update() {
        super.update();
        for (let p of this.particles) {
            p.x += p.dx;
            p.y += p.dy;
            p.life--;
        }
    }
    
    draw() {
        ctx.save();
        for (let p of this.particles) {
            if (p.life > 0) {
                ctx.globalAlpha = p.life / 30;
                ctx.fillStyle = '#00FFFF';
                ctx.fillRect(p.x - camera.x, p.y - camera.y, 3, 3);
            }
        }
        ctx.restore();
    }
}

class HealParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.dy = -1;
        this.life = 60;
    }
    
    update() {
        super.update();
        this.y += this.dy;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life / 60;
        ctx.fillStyle = '#00FF00';
        ctx.font = '14px Arial';
        ctx.fillText('+Health', this.x - camera.x, this.y - camera.y);
        ctx.restore();
    }
}

class DeathParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.particles = [];
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x: x,
                y: y,
                dx: Math.random() * 6 - 3,
                dy: Math.random() * 6 - 3,
                life: 60,
                color: Math.random() < 0.5 ? '#FF0000' : '#FFFF00'
            });
        }
    }
    
    update() {
        super.update();
        for (let p of this.particles) {
            p.x += p.dx;
            p.y += p.dy;
            p.dy += 0.1;
            p.life--;
        }
    }
    
    draw() {
        ctx.save();
        for (let p of this.particles) {
            if (p.life > 0) {
                ctx.globalAlpha = p.life / 60;
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x - camera.x, p.y - camera.y, 4, 4);
            }
        }
        ctx.restore();
    }
}

class ExplosionParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.particles = [];
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            this.particles.push({
                x: x,
                y: y,
                dx: Math.cos(angle) * 3,
                dy: Math.sin(angle) * 3,
                life: 30
            });
        }
    }
    
    update() {
        super.update();
        for (let p of this.particles) {
            p.x += p.dx;
            p.y += p.dy;
            p.dx *= 0.95;
            p.dy *= 0.95;
            p.life--;
        }
    }
    
    draw() {
        ctx.save();
        for (let p of this.particles) {
            if (p.life > 0) {
                ctx.globalAlpha = p.life / 30;
                ctx.fillStyle = '#FF8C00';
                ctx.fillRect(p.x - camera.x, p.y - camera.y, 3, 3);
            }
        }
        ctx.restore();
    }
}

class CollectParticle extends Particle {
    constructor(x, y) {
        super(x, y);
        this.dy = -2;
        this.life = 30;
    }
    
    update() {
        super.update();
        this.y += this.dy;
    }
    
    draw() {
        ctx.save();
        ctx.globalAlpha = this.life / 30;
        ctx.fillStyle = '#FFD700';
        ctx.font = '12px Arial';
        ctx.fillText('+10', this.x - camera.x, this.y - camera.y);
        ctx.restore();
    }
}

// Platform class
class Platform {
    constructor(x, y, width, height, color = '#8B4513') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
    }
    
    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - camera.x, this.y - camera.y, this.width, this.height);
        
        // Add texture
        ctx.fillStyle = '#A0522D';
        for (let i = 0; i < this.width; i += 20) {
            ctx.fillRect(this.x - camera.x + i, this.y - camera.y, 2, this.height);
        }
    }
}

// Game objects
let player;
let enemies = [];
let platforms = [];
let projectiles = [];
let particles = [];
let items = [];

// Input handling
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === 'r' || e.key === 'R') {
        if (gameState === 'gameOver') {
            restartGame();
        }
    }
});
window.addEventListener('keyup', (e) => keys[e.key] = false);

// Utility functions
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function distance(obj1, obj2) {
    return Math.sqrt(Math.pow(obj1.x - obj2.x, 2) + Math.pow(obj1.y - obj2.y, 2));
}

// Level generation
function generateLevel(level) {
    enemies = [];
    platforms = [];
    items = [];
    
    // Ground platforms
    platforms.push(new Platform(0, 550, 2000, 50));
    
    // Level-specific platforms
    switch (level) {
        case 1:
            platforms.push(new Platform(200, 450, 150, 20));
            platforms.push(new Platform(400, 350, 150, 20));
            platforms.push(new Platform(600, 250, 150, 20));
            platforms.push(new Platform(800, 150, 150, 20));
            
            enemies.push(new Enemy(300, 425));
            enemies.push(new Enemy(500, 325));
            enemies.push(new Enemy(700, 225));
            
            items.push(new Item(250, 430, 'potion'));
            items.push(new Item(450, 330, 'gold'));
            break;
            
        case 2:
            platforms.push(new Platform(150, 480, 100, 20));
            platforms.push(new Platform(300, 400, 100, 20));
            platforms.push(new Platform(450, 320, 100, 20));
            platforms.push(new Platform(600, 240, 100, 20));
            platforms.push(new Platform(750, 160, 100, 20));
            platforms.push(new Platform(900, 80, 100, 20));
            
            enemies.push(new Enemy(200, 455));
            enemies.push(new Enemy(350, 375));
            enemies.push(new Enemy(500, 295));
            enemies.push(new Enemy(650, 215));
            enemies.push(new Enemy(800, 135));
            
            items.push(new Item(175, 460, 'mana'));
            items.push(new Item(325, 380, 'potion'));
            items.push(new Item(475, 300, 'gold'));
            break;
            
        case 3:
            // More complex level
            platforms.push(new Platform(100, 500, 80, 20));
            platforms.push(new Platform(220, 450, 60, 20));
            platforms.push(new Platform(320, 400, 80, 20));
            platforms.push(new Platform(450, 350, 60, 20));
            platforms.push(new Platform(550, 300, 80, 20));
            platforms.push(new Platform(680, 250, 60, 20));
            platforms.push(new Platform(780, 200, 80, 20));
            platforms.push(new Platform(900, 150, 60, 20));
            platforms.push(new Platform(1000, 100, 80, 20));
            
            enemies.push(new Enemy(150, 475));
            enemies.push(new Enemy(250, 425));
            enemies.push(new Enemy(370, 375));
            enemies.push(new Enemy(480, 325));
            enemies.push(new Enemy(600, 275));
            enemies.push(new Enemy(710, 225));
            enemies.push(new Enemy(830, 175));
            
            items.push(new Item(125, 480, 'potion'));
            items.push(new Item(245, 430, 'mana'));
            items.push(new Item(395, 380, 'gold'));
            items.push(new Item(575, 280, 'potion'));
            break;
    }
}

// UI functions
function updateUI() {
    document.getElementById('health').textContent = player.health;
    document.getElementById('mana').textContent = player.mana;
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = currentLevel;
    document.getElementById('gold').textContent = player.gold;
    document.getElementById('potions').textContent = player.potions;
    document.getElementById('weapon').textContent = player.weapon;
    document.getElementById('shield').textContent = player.shield;
}

function showLevelTransition(level) {
    const indicator = document.getElementById('levelIndicator');
    indicator.textContent = `LEVEL ${level}`;
    indicator.style.display = 'block';
    
    setTimeout(() => {
        indicator.style.display = 'none';
    }, 2000);
}

function showGameOver() {
    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalLevel').textContent = currentLevel;
    document.getElementById('gameOver').style.display = 'block';
}

function restartGame() {
    gameState = 'playing';
    currentLevel = 1;
    score = 0;
    gameTime = 0;
    
    // Reset player
    player = new Player(100, 400);
    
    // Reset game objects
    projectiles = [];
    particles = [];
    
    // Generate first level
    generateLevel(currentLevel);
    
    // Hide game over screen
    document.getElementById('gameOver').style.display = 'none';
    
    // Show level transition
    showLevelTransition(currentLevel);
}

// Game loop
function gameLoop() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (gameState === 'playing') {
        gameTime++;
        
        // Update game objects
        player.update();
        
        for (let enemy of enemies) {
            enemy.update();
        }
        
        for (let projectile of projectiles) {
            projectile.update();
        }
        
        for (let particle of particles) {
            particle.update();
        }
        
        for (let item of items) {
            item.update();
        }
        
        // Remove dead objects
        projectiles = projectiles.filter(p => !p.isDead());
        particles = particles.filter(p => !p.isDead());
        items = items.filter(i => !i.collected);
        
        // Check level completion
        const aliveEnemies = enemies.filter(e => e.alive);
        if (aliveEnemies.length === 0 && currentLevel < 3) {
            currentLevel++;
            generateLevel(currentLevel);
            showLevelTransition(currentLevel);
            
            // Bonus for completing level
            score += 100 * currentLevel;
            player.gold += 50;
        }
        
        // Draw everything
        drawBackground();
        
        for (let platform of platforms) {
            platform.draw();
        }
        
        for (let item of items) {
            item.draw();
        }
        
        for (let enemy of enemies) {
            enemy.draw();
        }
        
        for (let projectile of projectiles) {
            projectile.draw();
        }
        
        player.draw();
        
        for (let particle of particles) {
            particle.draw();
        }
        
        // Update UI
        updateUI();
    }
    
    requestAnimationFrame(gameLoop);
}

function drawBackground() {
    // Sky gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(0.7, '#98FB98');
    gradient.addColorStop(1, '#8B4513');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let i = 0; i < 5; i++) {
        const x = (i * 200 + gameTime * 0.1) % (canvas.width + 100) - 50;
        const y = 50 + i * 20;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.arc(x + 25, y, 35, 0, Math.PI * 2);
        ctx.arc(x + 50, y, 30, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Initialize game
function init() {
    player = new Player(100, 400);
    generateLevel(currentLevel);
    showLevelTransition(currentLevel);
    gameLoop();
}

// Start game when page loads
window.addEventListener('load', init);