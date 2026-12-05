import { CONFIG } from '../core/Config.js';

/**
 * Animated Explorer character with backpack, smooth 8-way movement,
 * sprinting, jumping with gravity, terrain collision, and ground/water particles.
 */
export class Player {
  constructor(x, y, elevation = 0) {
    this.x = x;
    this.y = y;
    this.z = elevation;
    this.groundZ = elevation;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;

    this.radius = 14;
    this.facing = 'down';
    this.facingAngle = Math.PI / 2;
    this.animState = 'idle'; // 'idle' | 'walk' | 'run' | 'jump'
    this.animTimer = 0;
    this.stridePhase = 0;

    this.isGrounded = true;
    this.inWater = false;
    this.terrainZone = 'dock';
    this.justLandedHard = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.squash = 1; // Vertical stretch/squash factor for jump & landing feel

    this.particles = [];
    this._dustCooldown = 0;
    this._footprintSide = 1;
  }

  update(dt, input, level) {
    this.animTimer += dt;
    this.justLandedHard = false;

    // 1. Read WASD + Arrow Key movement input
    let moveX = 0;
    let moveY = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveY -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveY += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveX -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveX += 1;

    const isMovingInput = moveX !== 0 || moveY !== 0;
    if (isMovingInput) {
      const len = Math.hypot(moveX, moveY);
      moveX /= len;
      moveY /= len;
      this._updateFacing(moveX, moveY);
      this.facingAngle = Math.atan2(moveY, moveX);
    }

    const isRunning =
      isMovingInput &&
      (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));

    // 2. Smooth horizontal velocity with shallow-water wading damping
    const baseSpeed = isRunning ? CONFIG.PLAYER_RUN_SPEED : CONFIG.PLAYER_WALK_SPEED;
    const speedMultiplier = this.inWater && this.isGrounded ? 0.78 : 1;
    const targetVx = moveX * baseSpeed * speedMultiplier;
    const targetVy = moveY * baseSpeed * speedMultiplier;

    const rate = isMovingInput ? CONFIG.PLAYER_ACCEL : CONFIG.PLAYER_DECEL;
    const blend = 1 - Math.exp(-rate * dt);
    this.vx += (targetVx - this.vx) * blend;
    this.vy += (targetVy - this.vy) * blend;

    if (!isMovingInput && Math.hypot(this.vx, this.vy) < 4) {
      this.vx = 0;
      this.vy = 0;
    }

    // 3. Jump input buffer & coyote time
    if (input.wasJustPressed('Space')) {
      this.jumpBufferTimer = CONFIG.JUMP_BUFFER_TIME;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.isGrounded) {
      this.coyoteTimer = CONFIG.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vz = CONFIG.PLAYER_JUMP_VELOCITY;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squash = 1.18; // Takeoff stretch
      this._spawnBurst(this.inWater ? 'water' : this._terrainParticleKind(), 6);
    }

    // 4. Vertical gravity & horizontal collision resolution
    this.vz -= CONFIG.PLAYER_GRAVITY * dt;
    this.z += this.vz * dt;

    const nextX = this.x + this.vx * dt;
    const nextY = this.y + this.vy * dt;
    const resolved = level.resolveMovement(
      this.x,
      this.y,
      nextX,
      nextY,
      this.radius,
      this.z
    );

    this.x = resolved.x;
    this.y = resolved.y;
    this.groundZ = resolved.groundZ;
    this.inWater = resolved.inWater;
    if (resolved.zone) {
      this.terrainZone = resolved.zone;
    }

    // Ground landing check
    if (this.z <= this.groundZ) {
      if (!this.isGrounded && this.vz < -160) {
        const hardLanding = this.vz < -275;
        this.squash = hardLanding ? 0.74 : 0.82; // Landing squash
        this.justLandedHard = hardLanding;
        this._spawnBurst(this.inWater ? 'water' : this._terrainParticleKind(), hardLanding ? 9 : 6);
      }
      this.z = this.groundZ;
      this.vz = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    // Relax squash/stretch back to 1.0
    this.squash += (1 - this.squash) * Math.min(1, dt * 14);

    // 5. Animation state & stride phase
    const horizontalSpeed = Math.hypot(this.vx, this.vy);
    if (!this.isGrounded) {
      this.animState = 'jump';
    } else if (horizontalSpeed > CONFIG.PLAYER_WALK_SPEED * 1.15) {
      this.animState = 'run';
      this.stridePhase += dt * 14;
    } else if (horizontalSpeed > 18) {
      this.animState = 'walk';
      this.stridePhase += dt * 9;
    } else {
      this.animState = 'idle';
    }

    // Footstep dust, sand prints, grass flecks, or shallow-water ripples
    this._dustCooldown -= dt;
    if (this.isGrounded && horizontalSpeed > 45 && this._dustCooldown <= 0) {
      if (this.inWater) {
        this._spawnParticle('water', this.x, this.y + 4);
        this._dustCooldown = isRunning ? 0.12 : 0.22;
      } else {
        if (this.terrainZone === 'sand') {
          this._spawnFootprint();
        }
        if (isRunning || this.terrainZone === 'sand') {
          this._spawnParticle(this._terrainParticleKind(), this.x, this.y + 5);
        }
        this._dustCooldown = isRunning ? 0.1 : 0.2;
      }
    }

    this._updateParticles(dt);
  }

  _terrainParticleKind() {
    if (this.terrainZone === 'grass' || this.terrainZone === 'plateau') {
      return 'leaf';
    }
    return 'dust';
  }

  _spawnFootprint() {
    this._footprintSide *= -1;
    const perpX = -Math.sin(this.facingAngle) * 4 * this._footprintSide;
    const perpY = Math.cos(this.facingAngle) * 3 * this._footprintSide;
    this.particles.push({
      kind: 'footprint',
      x: this.x + perpX,
      y: this.y + 3 + perpY,
      groundZ: this.groundZ,
      vx: 0,
      vy: 0,
      angle: this.facingAngle,
      life: 1.15,
      maxLife: 1.15,
      size: 3.2,
    });
  }

  _updateFacing(mx, my) {
    if (Math.abs(mx) > Math.abs(my) * 1.15) {
      this.facing = mx > 0 ? 'right' : 'left';
    } else {
      this.facing = my > 0 ? 'down' : 'up';
    }
  }

  _spawnParticle(kind, x, y) {
    this.particles.push({
      kind,
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 6,
      groundZ: this.groundZ,
      vx: (Math.random() - 0.5) * 28,
      vy: (Math.random() - 0.5) * 18 - (kind === 'dust' ? 12 : 0),
      life: kind === 'water' ? 0.48 : 0.35,
      maxLife: kind === 'water' ? 0.48 : 0.35,
      size: kind === 'water' ? 4 : 3.5 + Math.random() * 2.5,
    });
  }

  _spawnBurst(kind, count) {
    for (let i = 0; i < count; i++) {
      this._spawnParticle(kind, this.x, this.y + 4);
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(ctx) {
    // 1. Ground particles (footprints, grass flecks, dust puffs, water ripples)
    for (const p of this.particles) {
      const t = 1 - p.life / p.maxLife;
      ctx.save();
      if (p.kind === 'water') {
        ctx.strokeStyle = `rgba(226, 250, 255, ${(1 - t) * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - p.groundZ, p.size + t * 11, (p.size + t * 11) * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'footprint') {
        ctx.translate(p.x, p.y - p.groundZ);
        ctx.rotate(p.angle || 0);
        ctx.fillStyle = `rgba(148, 118, 68, ${(1 - t) * 0.42})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'leaf') {
        ctx.fillStyle = `rgba(102, 187, 85, ${(1 - t) * 0.72})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - p.groundZ, p.size * 0.9, p.size * 0.45, t * 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(235, 220, 185, ${(1 - t) * 0.55})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.groundZ, p.size * (1 - t * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const heightAboveGround = Math.max(0, this.z - this.groundZ);
    const shadowScale = Math.max(0.45, 1 - heightAboveGround / 120);

    // 2. Ground shadow
    ctx.save();
    ctx.translate(this.x, this.y - this.groundZ + 4);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Explorer character at (x, y - z)
    ctx.save();
    ctx.translate(this.x, this.y - this.z);

    // Subtle water immersion mask ring if wading
    if (this.inWater && this.isGrounded) {
      ctx.strokeStyle = 'rgba(220, 250, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const isMoving = this.animState === 'walk' || this.animState === 'run';
    const isRunning = this.animState === 'run';
    const isJumping = this.animState === 'jump';

    const stride = isMoving ? Math.sin(this.stridePhase) : 0;
    const bob = isMoving
      ? Math.abs(Math.sin(this.stridePhase)) * (isRunning ? -4.2 : -2.4)
      : Math.sin(this.animTimer * 3.2) * 0.9; // Idle breathing bob

    const lean = isRunning
      ? this.facing === 'right'
        ? 0.12
        : this.facing === 'left'
          ? -0.12
          : 0
      : 0;

    // Apply squash & stretch anchored at feet
    const scaleX = 2 - this.squash;
    const scaleY = this.squash;
    ctx.scale(scaleX, scaleY);
    ctx.rotate(lean);

    this._drawExplorerCharacter(ctx, {
      facing: this.facing,
      stride,
      bob,
      isRunning,
      isJumping,
    });

    ctx.restore();
  }

  _drawExplorerCharacter(ctx, { facing, stride, bob, isRunning, isJumping }) {
    const legSwing = isJumping ? 3.5 : stride * (isRunning ? 7.5 : 5);
    const armSwing = isJumping ? -6 : stride * (isRunning ? 8 : 5);

    // Draw backpack behind character when facing down/left/right; drawn AFTER torso when facing up
    const drawBackpack = () => {
      ctx.save();
      let bx = 0;
      let bw = 19;
      if (facing === 'left') {
        bx = 7;
        bw = 11;
      } else if (facing === 'right') {
        bx = -7;
        bw = 11;
      }

      const by = -18 + bob * 1.1;

      // Main canvas pack
      ctx.fillStyle = '#9a5b2c';
      ctx.strokeStyle = '#4e2c14';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2, by, bw, 17, 4);
      ctx.fill();
      ctx.stroke();

      // Top sleeping-bag roll
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2 + 1, by - 4, bw - 2, 5, 2.5);
      ctx.fill();
      ctx.stroke();

      // Flap & brass buckle (most visible from behind)
      if (facing === 'up') {
        ctx.fillStyle = '#b9733d';
        ctx.beginPath();
        ctx.roundRect(bx - bw / 2 + 1, by + 2, bw - 2, 7, 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx - 2, by + 7, 4, 3);
      }

      // Side water canteen
      if (facing !== 'down') {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(bx + (facing === 'left' ? 4 : -4), by + 11, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    if (facing !== 'up') {
      drawBackpack();
    }

    // Legs & Boots
    ctx.save();
    const leftLegY = (isJumping ? -3 : -1) + bob * 0.4 + Math.min(0, legSwing * 0.35);
    const rightLegY = (isJumping ? -4 : -1) + bob * 0.4 + Math.min(0, -legSwing * 0.35);

    if (facing === 'left' || facing === 'right') {
      // Side stride legs
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1, -8 + bob);
      ctx.lineTo(-legSwing * 0.85, leftLegY);
      ctx.moveTo(1, -8 + bob);
      ctx.lineTo(legSwing * 0.85, rightLegY);
      ctx.stroke();

      // Boots
      ctx.fillStyle = '#4a2c18';
      ctx.beginPath();
      ctx.ellipse(-legSwing * 0.85, leftLegY + 1, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(legSwing * 0.85, rightLegY + 1, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Front/back legs
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-6.5, -9 + bob, 5, 9 + legSwing * 0.35, 2);
      ctx.roundRect(1.5, -9 + bob, 5, 9 - legSwing * 0.35, 2);
      ctx.fill();

      // Boots
      ctx.fillStyle = '#4a2c18';
      ctx.beginPath();
      ctx.ellipse(-4, bob + legSwing * 0.35, 3.8, 2.4, 0, 0, Math.PI * 2);
      ctx.ellipse(4, bob - legSwing * 0.35, 3.8, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Torso (Explorer vest & shirt)
    ctx.save();
    ctx.translate(0, bob);
    ctx.fillStyle = '#d4a373';
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -21, 16, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Inner teal shirt + backpack shoulder straps when facing front
    if (facing === 'down') {
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(-3.5, -20, 7, 12);
      ctx.fillStyle = '#7c451d';
      ctx.fillRect(-6.5, -20.5, 2.5, 11);
      ctx.fillRect(4, -20.5, 2.5, 11);
    }

    // Swinging Arms
    ctx.fillStyle = '#eab68b';
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1.3;
    if (facing === 'left' || facing === 'right') {
      const dir = facing === 'right' ? 1 : -1;
      ctx.save();
      ctx.translate(dir * 1, -18);
      ctx.rotate((armSwing * 0.08) * dir);
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Left & right arms
      ctx.beginPath();
      ctx.roundRect(-11.5, -19 - armSwing * 0.45, 4.5, 10, 2.2);
      ctx.roundRect(7, -19 + armSwing * 0.45, 4.5, 10, 2.2);
      ctx.fill();
      ctx.stroke();
    }

    // Head
    ctx.fillStyle = '#f2c29b';
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -27, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blinking eyes (except when facing up)
    const isBlinking = !isJumping && Math.sin(this.animTimer * 1.9) > 0.97;
    if (facing !== 'up') {
      ctx.fillStyle = '#1e293b';
      const eyeOffsetX = facing === 'left' ? -3 : facing === 'right' ? 3 : 0;
      if (isBlinking) {
        ctx.fillRect(eyeOffsetX - 3.5, -26.5, 2.5, 1);
        ctx.fillRect(eyeOffsetX + 1, -26.5, 2.5, 1);
      } else if (facing === 'down') {
        ctx.beginPath();
        ctx.arc(-2.6, -26.5, 1.3, 0, Math.PI * 2);
        ctx.arc(2.6, -26.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(eyeOffsetX, -26.5, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Explorer Hat (wide brim + crown + band)
    ctx.fillStyle = '#c89b62';
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -31.5, 12.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#deb47b';
    ctx.beginPath();
    ctx.roundRect(-6.5, -38.5, 13, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Hatband + fluttering surveyor scarf tail when running
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(-6.2, -33.5, 12.4, 2.4);

    if (facing !== 'down') {
      const flutter = isRunning
        ? Math.sin(this.animTimer * 18) * 2.5
        : Math.sin(this.animTimer * 4) * 0.9;
      const tailDir = facing === 'right' ? -1 : facing === 'left' ? 1 : 0;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailDir * 4, -20);
      ctx.quadraticCurveTo(tailDir * 9, -18 + flutter, tailDir * (isRunning ? 14 : 9), -15 + flutter);
      ctx.stroke();
    }

    ctx.restore();

    if (facing === 'up') {
      drawBackpack();
    }
  }
}
