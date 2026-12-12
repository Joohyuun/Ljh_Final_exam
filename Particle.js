// 피, 불똥처럼 잠깐 나타났다 사라지는 작은 입자 하나를 담당하는 클래스
class Particle {
  constructor(x, y, options = {}) {
    this.pos = createVector(x, y);
    this.vel = createVector(
      options.vx ?? random(-2, 2),
      options.vy ?? random(-4, -1)
    );
    this.acc = createVector(0, 0);

    this.gravity = options.gravity ?? 0.22; // 아래로 떨어지는 힘
    this.drag = options.drag ?? 0.99;       // 공기 저항
    this.life = options.life ?? random(30, 60);
    this.maxLife = this.life;
    this.size = options.size ?? random(3, 8);
    this.color = options.color ?? color(220, 50, 60);
  }

  applyForce(force) {
    this.acc.add(force);
  }

  update() {
    this.vel.add(this.acc);
    this.vel.mult(this.drag);
    this.vel.y += this.gravity;
    this.pos.add(this.vel);
    this.acc.mult(0);
    this.life -= 1;
  }

  display() {
    const t = constrain(this.life / this.maxLife, 0, 1);
    const c = this.color;

    noStroke();
    fill(red(c), green(c), blue(c), 255 * t);
    circle(this.pos.x, this.pos.y, this.size * (0.4 + t * 0.6));
  }

  isDead() {
    return this.life <= 0;
  }
}
