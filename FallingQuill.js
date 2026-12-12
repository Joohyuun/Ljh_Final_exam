// 찔렸을 때 몸에서 톡 떨어져 나오는 가시 파티클 하나
// Quill(몸에 붙어 있는 가시)과 비슷하게 생겼지만,
// 중력을 받아 아래로 떨어지고 수명이 끝나면 사라집니다.
class FallingQuill {
  constructor(x, y, options = {}) {
    this.pos = createVector(x, y);
    this.vel = createVector(
      options.vx ?? random(-2, 2),
      options.vy ?? random(-4, -1)
    );

    this.gravity = options.gravity ?? 0.16;
    this.drag = options.drag ?? 0.995;

    this.angle = options.angle ?? random(TWO_PI);      // 가시가 기울어진 방향
    this.angleVel = options.angleVel ?? random(-0.2, 0.2); // 떨어지며 도는 속도

    this.length = options.length ?? random(8, 14);
    this.width = options.width ?? random(3, 5.5);
    this.color = options.color ?? color(146, 106, 72);

    this.life = options.life ?? random(60, 90);
    this.maxLife = this.life;
  }

  update() {
    this.vel.y += this.gravity;
    this.vel.mult(this.drag);
    this.pos.add(this.vel);
    this.angle += this.angleVel;

    this.life -= 1;
  }

  display() {
    const t = constrain(this.life / this.maxLife, 0, 1);
    const alpha = t > 0.6 ? 255 : 255 * (t / 0.6); // 마지막에 서서히 사라져요.
    const c = this.color;

    push();
    translate(this.pos.x, this.pos.y);
    rotate(this.angle);

    // 뾰족한 가시 모양
    noStroke();
    fill(red(c), green(c), blue(c), alpha);
    triangle(-this.width / 2, 0, this.width / 2, 0, 0, this.length);

    // 가시 가운데의 밝은 선
    stroke(255, 228, 185, alpha * 0.65);
    strokeWeight(1);
    line(0, 0, 0, this.length * 0.82);

    pop();
  }

  isDead() {
    return this.life <= 0 || this.pos.y > height + 40;
  }
}

// 떨어지는 가시들을 여러 개 만들고, 움직이고, 다 떨어지면 지워주는 시스템
class FallingQuillSystem {
  constructor() {
    this.quills = [];
  }

  add(x, y, options = {}) {
    this.quills.push(new FallingQuill(x, y, options));
  }

  run() {
    for (let i = this.quills.length - 1; i >= 0; i--) {
      const q = this.quills[i];
      q.update();
      q.display();

      if (q.isDead()) {
        this.quills.splice(i, 1);
      }
    }
  }

  clear() {
    this.quills = [];
  }

  get count() {
    return this.quills.length;
  }
}
