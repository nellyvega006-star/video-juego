// Realistic 2D Vehicle & Platforming Physics:
// Weight, Inertia, Load Transfer (pitch), Active Front/Rear Suspension, Ramps & Collisions

class CarPhysics {
  constructor(startX, startY) {
    this.reset(startX, startY);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.angularVel = 0;

    // Physical properties
    this.width = 132;
    this.height = 44;
    this.wheelBase = 86;
    this.wheelRadius = 17;
    this.gravity = 1320;
    this.mass = 1350; // kg feel

    // Active suspension state (front & rear compression in px)
    this.frontSusp = 0;
    this.rearSusp = 0;
    this.frontSuspVel = 0;
    this.rearSuspVel = 0;
    this.restSusp = 12;

    // Load transfer pitch (nose up on accel, nose down on brake)
    this.pitchOffset = 0;

    // Driving state
    this.grounded = false;
    this.frontGrounded = false;
    this.rearGrounded = false;
    this.wheelSpin = 0;
    this.isBraking = false;
    this.isAccelerating = false;
    this.isNitro = false;
    this.nitro = 100;
    this.hp = 100;

    // Cooldowns & timers
    this.jumpCooldown = 0;
    this.damageCooldown = 0;
    this.lastSafeX = x;
    this.lastSafeY = y;
    this.airTime = 0;
  }

  update(dt, input, level, callbacks) {
    if (this.jumpCooldown > 0) this.jumpCooldown -= dt;
    if (this.damageCooldown > 0) this.damageCooldown -= dt;

    const maxSpeed = 760;
    const nitroBonus = 360;
    const accelForce = 920;
    const brakeForce = 1250;
    const reverseMax = -260;

    // Nitro handling
    this.isNitro = Boolean(input.nitro && this.nitro > 0 && (input.right || Math.abs(this.vx) > 60));
    if (this.isNitro) {
      this.nitro = Math.max(0, this.nitro - dt * 28);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * 4.5);
    }

    // Acceleration / Braking / Load Transfer
    this.isAccelerating = false;
    this.isBraking = false;
    let targetPitch = 0;

    if (this.grounded) {
      if (input.right) {
        this.isAccelerating = true;
        const boost = this.isNitro ? 1.65 : 1.0;
        this.vx += accelForce * boost * dt;
        targetPitch = -0.055 * (this.isNitro ? 1.4 : 1.0); // Nose lifts slightly on acceleration
      } else if (input.left) {
        if (this.vx > 20) {
          this.isBraking = true;
          this.vx -= brakeForce * dt;
          targetPitch = 0.075; // Nose dives on braking
        } else {
          this.vx -= accelForce * 0.55 * dt;
          targetPitch = 0.03;
        }
      } else {
        // Rolling resistance + aerodynamic drag
        this.vx *= Math.pow(0.45, dt);
      }

      const cap = maxSpeed + (this.isNitro ? nitroBonus : 0);
      if (this.vx > cap) this.vx += (cap - this.vx) * Math.min(1, dt * 6);
      if (this.vx < reverseMax) this.vx = reverseMax;
    } else {
      // Mid-air inertia + slight air control
      if (input.right) {
        this.vx += 180 * dt;
        this.angularVel -= 1.6 * dt;
      }
      if (input.left) {
        this.vx -= 180 * dt;
        this.angularVel += 1.6 * dt;
      }
      if (this.isNitro) {
        this.vx += 420 * dt;
      }
      // Subtle aerodynamic drag
      this.vx *= Math.pow(0.92, dt);
    }

    // Smooth load transfer pitch
    this.pitchOffset += (targetPitch - this.pitchOffset) * Math.min(1, dt * 9);

    // Jump / Hydraulic Ramp Boost
    if (input.jump && this.grounded && this.jumpCooldown <= 0) {
      this.vy = -565 - Math.min(130, Math.abs(this.vx) * 0.14);
      this.grounded = false;
      this.jumpCooldown = 0.32;
      this.rearSusp = 10;
      this.frontSusp = -6;
      if (callbacks.onJump) callbacks.onJump();
    }

    // Gravity
    this.vy += this.gravity * dt;

    // Integrate position
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(-180, this.x);

    // Wheel world X positions
    const cosA = Math.cos(this.angle);
    const halfWB = this.wheelBase * 0.5;
    const frontX = this.x + cosA * halfWB;
    const rearX = this.x - cosA * halfWB;

    const frontSurf = getSurfaceAt(level.segments, frontX, this.y + 18);
    const rearSurf = getSurfaceAt(level.segments, rearX, this.y + 18);

    const wasGrounded = this.grounded;
    this.frontGrounded = false;
    this.rearGrounded = false;

    const wheelBottomOffset = 22;
    let targetY = this.y;
    let targetAngle = this.angle;

    if (frontSurf && rearSurf) {
      const avgSurfY = (frontSurf.y + rearSurf.y) * 0.5;
      const roadAngle = Math.atan2(frontSurf.y - rearSurf.y, frontX - rearX);

      if (this.y + wheelBottomOffset >= avgSurfY - 4 && this.vy >= -40) {
        const impactVel = this.vy;
        targetY = avgSurfY - wheelBottomOffset;
        targetAngle = roadAngle;

        this.y = targetY;
        this.vy = 0;
        this.grounded = true;
        this.frontGrounded = true;
        this.rearGrounded = true;

        // Ramp launch bonus when cresting off an upward ramp at high speed
        if (frontSurf.segment.type === 'ramp' && this.vx > 340) {
          this.vy = Math.min(this.vy, Math.sin(roadAngle) * this.vx * 0.95);
        }

        if (!wasGrounded && impactVel > 190) {
          const intensity = Math.min(1, impactVel / 750);
          // Compress suspension on landing
          this.frontSusp = 14 * intensity;
          this.rearSusp = 14 * intensity;
          if (callbacks.onLand) callbacks.onLand(intensity);
          if (impactVel > 680) {
            this.applyDamage(12, callbacks);
          }
        }
      } else {
        this.grounded = false;
      }
    } else if (frontSurf || rearSurf) {
      // Partial contact (edge of bridge or ramp)
      const active = frontSurf || rearSurf;
      if (this.y + wheelBottomOffset >= active.y - 4 && this.vy >= -30) {
        this.y = active.y - wheelBottomOffset;
        this.vy = 0;
        this.grounded = true;
        this.frontGrounded = Boolean(frontSurf);
        this.rearGrounded = Boolean(rearSurf);
        targetAngle = active.angle;
      } else {
        this.grounded = false;
      }
    } else {
      this.grounded = false;
    }

    // Angle & Angular Velocity
    if (this.grounded) {
      const diff = targetAngle - this.angle;
      this.angle += diff * Math.min(1, dt * 16);
      this.angularVel *= 0.6;
      this.airTime = 0;

      // Save safe checkpoint on flat/solid highway
      if (frontSurf && rearSurf && frontSurf.segment.type !== 'platform') {
        this.lastSafeX = this.x;
        this.lastSafeY = this.y;
      }
    } else {
      this.airTime += dt;
      this.angle += this.angularVel * dt;
      // Gentle self-leveling stabilization so car stays fun & playable
      this.angularVel += (-this.angle * 1.4 - this.angularVel * 1.8) * dt;
      this.angle = Math.max(-0.75, Math.min(0.75, this.angle));
    }

    // Active Spring-Damper Suspension Simulation
    const springK = 145;
    const damperC = 14;
    const fAcc = -springK * this.frontSusp - damperC * this.frontSuspVel;
    const rAcc = -springK * this.rearSusp - damperC * this.rearSuspVel;
    this.frontSuspVel += fAcc * dt;
    this.rearSuspVel += rAcc * dt;
    this.frontSusp += this.frontSuspVel * dt;
    this.rearSusp += this.rearSuspVel * dt;

    // Clamp suspension travel
    this.frontSusp = Math.max(-10, Math.min(15, this.frontSusp));
    this.rearSusp = Math.max(-10, Math.min(15, this.rearSusp));

    // Wheel rotation
    this.wheelSpin += (this.vx / this.wheelRadius) * dt;

    // Obstacle Collisions
    this._checkObstacles(level.obstacles, callbacks);

    // Abyss check
    if (this.y > level.abyssY) {
      if (callbacks.onAbyss) callbacks.onAbyss();
    }
  }

  _checkObstacles(obstacles, callbacks) {
    const carLeft = this.x - 52;
    const carRight = this.x + 52;
    const carBottom = this.y + 22;
    const carTop = this.y - 22;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.type === 'pothole') {
        if (this.grounded && this.x > obs.x && this.x < obs.x + obs.width && Math.abs(carBottom - obs.y) < 16) {
          if (!obs.hitCooldown || obs.hitCooldown <= 0) {
            obs.hitCooldown = 0.6;
            this.frontSusp = 13;
            this.rearSusp = 11;
            this.vx *= 0.84;
            this.applyDamage(9, callbacks);
            if (callbacks.onObstacleHit) callbacks.onObstacleHit(obs, this.x, this.y + 12);
          }
        }
      } else {
        // Construction or Traffic barrier
        const obsLeft = obs.x;
        const obsRight = obs.x + obs.width;
        const obsTop = obs.y - obs.height;
        const obsBottom = obs.y;

        if (carRight > obsLeft + 8 && carLeft < obsRight - 8 && carBottom > obsTop + 6 && carTop < obsBottom) {
          if (this.damageCooldown <= 0) {
            // If jumping onto top of traffic/barrier, bounce up slightly
            if (this.vy > 0 && carBottom - obsTop < 22) {
              this.vy = -340;
              this.applyDamage(8, callbacks);
            } else {
              this.vx = Math.min(this.vx * 0.42, 160);
              this.vy = -190;
              this.applyDamage(obs.type === 'traffic' ? 18 : 14, callbacks);
            }
            if (callbacks.onObstacleHit) callbacks.onObstacleHit(obs, this.x + 35, this.y);
          }
        }
      }

      if (obs.hitCooldown && obs.hitCooldown > 0) {
        obs.hitCooldown -= 0.016;
      }
    }
  }

  applyDamage(amount, callbacks) {
    if (this.damageCooldown > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageCooldown = 0.55;
    if (callbacks.onDamage) callbacks.onDamage(amount, this.hp);
  }
}
