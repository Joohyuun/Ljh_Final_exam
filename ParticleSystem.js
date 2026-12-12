// 여러 개의 Particle을 만들고, 움직이고, 수명이 끝나면 지워주는 "파티클 시스템"
class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  /**
   * 한 지점에서 파티클을 우르르 터뜨립니다.
   * angle: 터지는 중심 방향, spread: 퍼지는 각도
   */
  burst(x, y, count, options = {}) {
    const angle = options.angle ?? random(TWO_PI);
    const spread = options.spread ?? TWO_PI;
    const speedMin = options.speedMin ?? 1;
    const speedMax = options.speedMax ?? 6;
    const lifeMin = options.lifeMin ?? 25;
    const lifeMax = options.lifeMax ?? 55;
    const sizeMin = options.sizeMin ?? 3;
    const sizeMax = options.sizeMax ?? 8;
    const gravity = options.gravity ?? 0.24;
    const colors = options.colors ?? [color(220, 45, 60)];

    for (let i = 0; i < count; i++) {
      const a = angle + random(-spread / 2, spread / 2);
      const speed = random(speedMin, speedMax);

      this.particles.push(
        new Particle(x, y, {
          vx: cos(a) * speed,
          vy: sin(a) * speed,
          gravity: gravity,
          life: random(lifeMin, lifeMax),
          size: random(sizeMin, sizeMax),
          color: random(colors)
        })
      );
    }
  }

  add(force) {
    for (const p of this.particles) {
      p.applyForce(force);
    }
  }

  run() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update();
      p.display();

      if (p.isDead()) {
        this.particles.splice(i, 1);
      }
    }
  }

  clear() {
    this.particles = [];
  }

  get count() {
    return this.particles.length;
  }
}
