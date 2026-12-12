// 찔렸을 때 몸에서 톡 떨어져 나오는 가시 파티클 하나
// Quill(몸에 붙어 있는 가시)과 비슷하게 생겼지만,
// 중력을 받아 아래로 떨어지고, 바닥에 닿으면 눕습니다.
// 눕고 나서는 사라지지 않고 캔버스에 흔적처럼 남아 있어요.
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

    // 가시가 내려앉는 바닥 높이 (화면 맨 아래쪽)
    this.groundY = options.groundY ?? height - 20;

    this.settled = false; // true가 되면 바닥에 누워 흔적으로 남아요.
  }

  update() {
    // 이미 바닥에 누운 가시는 움직이지 않고 그대로 남아 있어요.
    if (this.settled) return;

    this.vel.y += this.gravity;
    this.vel.mult(this.drag);
    this.pos.add(this.vel);
    this.angle += this.angleVel;

    // 바닥에 닿으면 가로로 누워요.
    if (this.pos.y >= this.groundY) {
      this.settle();
    }
  }

  // 바닥에 내려앉아 흔적이 되는 순간
  settle() {
    this.settled = true;

    // 톡 떨어질 때의 수평 이동을 아주 조금만 더 반영해요.
    this.pos.x += this.vel.x * 1.5;
    this.pos.y = this.groundY;

    this.vel.set(0, 0);
    this.angleVel = 0;

    // 왼쪽 또는 오른쪽으로 나란히 눕습니다.
    const dir = random() < 0.5 ? -1 : 1;
    this.angle = dir * (HALF_PI + random(-0.22, 0.22));
  }

  display() {
    const c = this.color;

    push();
    translate(this.pos.x, this.pos.y);

    // 바닥에 누운 가시는 살짝 그림자가 져요.
    if (this.settled) {
      noStroke();
      fill(130, 100, 70, 24);
      ellipse(0, 3, this.length * 1.6, 4.5);
    }

    rotate(this.angle);

    // 뾰족한 가시 모양
    noStroke();
    fill(red(c), green(c), blue(c), 255);
    triangle(-this.width / 2, 0, this.width / 2, 0, 0, this.length);

    // 가시 밑동을 살짝 둥글게 마무리해요.
    circle(0, 0, this.width * 0.92);

    // 가시 가운데의 밝은 선
    stroke(255, 228, 185, 165);
    strokeWeight(1);
    line(0, 0, 0, this.length * 0.82);

    pop();
  }

  // 바닥에 누운 가시는 지우지 않고 계속 남겨 둬요.
  // (너무 많이 쌓이면 시스템이 오래된 것부터 정리합니다.)
  isDead() {
    return false;
  }
}

// 떨어지는 가시들을 여러 개 만들고 움직이는 시스템
class FallingQuillSystem {
  constructor(maxQuills = 200) {
    this.quills = [];
    this.maxQuills = maxQuills; // 캔버스에 남겨 둘 최대 가시 개수
  }

  add(x, y, options = {}) {
    // 너무 많이 쌓이면 가장 오래된 가시부터 조용히 정리해요.
    while (this.quills.length >= this.maxQuills) {
      this.quills.shift();
    }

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

  // 바닥에 내려앉아 흔적으로 남은 가시 개수
  get settledCount() {
    let n = 0;
    for (const q of this.quills) {
      if (q.settled) n++;
    }
    return n;
  }
}
