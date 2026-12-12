// 고슴도치 한 마리
// 몸통 + 여러 개의 가시 파티클(Quill) + 얼굴로 이루어져 있어요.
class Hedgehog {
  constructor(x, y, options = {}) {
    this.pos = createVector(x, y);
    this.vel = createVector(0, 0);

    this.radius = 34;              // 몸통 충돌 반지름
    this.isPlayer = options.isPlayer ?? false;
    this.maxHealth = options.maxHealth ?? 100;
    this.health = this.maxHealth;

    this.dead = false;
    this.hitCooldown = 0;          // 연속으로 맞지 않도록 하는 쿨타임
    this.hurtFlash = 0;            // 맞았을 때 깜빡이는 효과

    this.facing = options.facing ?? 1; // 1: 오른쪽, -1: 왼쪽
    this.walkPhase = random(TWO_PI);
    this.blinkSeed = random(290);      // 깜빡이는 타이밍을 서로 다르게 해요.
    this.shiver = 0;                   // 추워서 부들부들 떠는 정도

    // 클릭하면 이 값이 1에 가까워지면서 가시가 길어져요.
    this.spikeExtend = 0;
    this.spikeTarget = 0.12;

    // 가시 파티클 만들기
    this.quills = [];
    this.createQuills(52);

    // 랜덤워크용 값
    this.noiseSeed = random(1000);
    this.wanderAngle = random(TWO_PI);
  }

  createQuills(count) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);

      // 왼쪽 어깨부터 머리 위를 지나 오른쪽 어깨까지 (약 197° ~ 343°)
      const angle = PI + 0.28 + t * (PI - 0.56);
      const strength = sin(t * PI); // 가운데(머리 위) 가시가 가장 길어요.

      this.quills.push(new Quill(angle, strength));
    }
  }

  // 게임에서 "가시에 닿는 거리"로 사용하는 반지름
  get tipReach() {
    const spikeReach = this.isPlayer ? 40 : 26;
    return this.radius + 4 + this.spikeExtend * spikeReach;
  }

  // ---------- 움직임 ----------

  // 마우스를 부드럽게 따라가는 플레이어용 움직임
  follow(x, y) {
    if (this.dead) return;

    const target = createVector(x, y);
    const toTarget = p5.Vector.sub(target, this.pos);
    const d = toTarget.mag();

    if (d > 5) {
      toTarget.setMag(min(d * 0.09, 11)); // 마우스에서 멀수록 빠르게
      this.vel.lerp(toTarget, 0.2);
    } else {
      this.vel.mult(0.7);
    }

    this.pos.add(this.vel);

    if (abs(this.vel.x) > 0.5) {
      this.facing = this.vel.x > 0 ? 1 : -1;
    }

    this.keepInside(64, 96);
    this.walkPhase += this.vel.mag() * 0.03;
  }

  // 노이즈를 이용한 랜덤워크
  // chill(0~1): 0이면 가까이 있어 따뜻함, 1이면 멀리 떨어져 추움.
  // 추울수록 방향이 더 크게 흔들려서 넓고 불안하게 돌아다녀요.
  wander(chill = 0) {
    if (this.dead) return;

    const cold = constrain(chill, 0, 1);
    this.shiver = cold;

    // 시간에 따라 방향이 조금씩 바뀌어요.
    // 폭이 넓을수록 한 방향으로 더 오래, 더 멀리 걸어가요.
    const wobble = map(cold, 0, 1, 0.07, 0.10);
    const n = noise(this.noiseSeed, frameCount * 0.004);
    this.wanderAngle += map(n, 0, 1, -wobble, wobble);

    // 아주 가끔 크게 방향을 돌려서 예측할 수 없게 만듭니다.
    // 혼자 떨어져 있을수록 더 자주, 더 크게 꺾여서 캔버스 끝까지 갑니다.
    if (random() < 0.004 + 0.014 * cold) {
      const turn = map(cold, 0, 1, 1.6, 2.8);
      this.wanderAngle += random(-turn, turn);
    }

    // 캔버스 가장자리에 가까워지면 중앙 쪽으로 서서히 방향을 틀어요.
    // 추울 때는 가장자리 가까이까지 더 넓게 돌아다녀요.
    const margin = map(cold, 0, 1, 96, 52);
    if (
      this.pos.x < margin ||
      this.pos.x > width - margin ||
      this.pos.y < margin ||
      this.pos.y > height - margin
    ) {
      const toCenter = atan2(
        height / 2 - this.pos.y,
        width / 2 - this.pos.x
      );
      this.wanderAngle = lerpAngle(
        this.wanderAngle,
        toCenter,
        map(cold, 0, 1, 0.035, 0.010)
      );
    }

    // 추울수록 조금 더 빠르게 서성여요.
    const speed = map(cold, 0, 1, 2.4, 3.4);
    const desired = createVector(
      cos(this.wanderAngle) * speed,
      sin(this.wanderAngle) * speed
    );

    this.vel.lerp(desired, 0.07);
    this.pos.add(this.vel);

    if (abs(this.vel.x) > 0.4) {
      this.facing = this.vel.x > 0 ? 1 : -1;
    }

    this.keepInside(68, 100);
    this.walkPhase += this.vel.mag() * 0.03;
  }

  keepInside(marginX, marginY) {
    this.pos.x = constrain(this.pos.x, marginX, width - marginX);
    this.pos.y = constrain(this.pos.y, marginY, height - marginY);
  }

  // 매 프레임 공통으로 처리하는 것들
  updateVisuals() {
    this.hitCooldown = max(0, this.hitCooldown - 1);
    this.hurtFlash = max(0, this.hurtFlash - 1);

    // 플레이어 가시는 빠르게, 라이벌 가시는 천천히 세워서
    // "앗, 가시가 올라온다!" 하고 피할 틈을 줍니다.
    const ease = this.isPlayer ? 0.22 : 0.07;
    this.spikeExtend = lerp(this.spikeExtend, this.spikeTarget, ease);
  }

  // ---------- 체력 ----------

  takeDamage(amount) {
    if (this.dead || this.hitCooldown > 0) return false;

    this.health = max(0, this.health - amount);
    this.hitCooldown = 28;
    this.hurtFlash = 12;

    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
    }

    return true;
  }

  // 추위처럼 "맞은 게 아니라 서서히 아픈" 피해는 쿨타임 없이 적용해요.
  drainHealth(amount) {
    if (this.dead) return false;

    this.health = max(0, this.health - amount);
    this.hurtFlash = max(this.hurtFlash, 6);

    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
    }

    return true;
  }

  // 적당한 거리를 유지하면 체력이 천천히 회복돼요.
  heal(amount) {
    if (this.dead || this.health >= this.maxHealth) return false;

    this.health = min(this.maxHealth, this.health + amount);
    return true;
  }

  // ---------- 그리기 ----------

  display() {
    const bob = sin(this.walkPhase + frameCount * 0.04) * 2;
    const f = this.facing;
    const flash = this.hurtFlash > 0 && frameCount % 6 < 3;

    // 추울 때는 아주 작게 부들부들 떨어요.
    const shiverX = !this.dead && this.shiver > 0.05
      ? sin(frameCount * 1.9 + this.blinkSeed) * this.shiver * 0.9
      : 0;

    // 바닥 그림자 (하얀 배경이라 아주 연하게)
    noStroke();
    fill(140, 105, 70, 26);
    ellipse(this.pos.x, this.pos.y + 38, 86, 16);

    push();
    translate(this.pos.x + shiverX, this.pos.y + bob);
    rotate(constrain(this.vel.x * 0.008, -0.07, 0.07));

    // 동그란 귀 (몸통 뒤에 살짝 보여요)
    fill(150, 108, 74);
    circle(-29, -28, 24);
    circle(29, -28, 24);
    fill(236, 174, 166);
    circle(-29, -28, 12);
    circle(29, -28, 12);

    // 가시를 세우면 위험 범위가 은은하게 보여요.
    if (this.spikeExtend > 0.14) {
      noFill();
      stroke(255, 150, 80, 60 * this.spikeExtend);
      strokeWeight(2);
      circle(0, 0, this.tipReach * 2);
    }

    // 가시 파티클들 (몸통보다 먼저 그려서 몸통이 가시 밑동을 가리게 해요.)
    for (const q of this.quills) {
      q.draw(this.spikeExtend);
    }

    // 몸통
    noStroke();
    fill(flash ? color(255, 178, 178) : color(178, 132, 88));
    ellipse(0, 0, 88, 72);

    // 몸통 윗부분 하이라이트
    fill(flash ? color(255, 208, 208) : color(208, 168, 122));
    ellipse(0, -5, 74, 56);

    // 배
    fill(250, 230, 196);
    ellipse(0, 15, 50, 34);

    // 발
    fill(150, 106, 72);
    ellipse(-16, 33, 19, 10);
    ellipse(16, 33, 19, 10);

    // 얼굴 (크림색)
    fill(253, 236, 204);
    ellipse(f * 14, 4, 58, 50);

    // 볼
    fill(245, 152, 152, 120);
    ellipse(f * -2, 13, 14, 9);
    ellipse(f * 31, 13, 13, 8);

    // 눈 / 깜빡임
    const blinkCycle = (frameCount + this.blinkSeed) % 290;
    const blinking = !this.dead && blinkCycle < 7;

    if (this.dead) {
      stroke(74, 50, 38);
      strokeWeight(2.6);
      line(-4, -13, 4, -3);
      line(4, -13, -4, -3);
      line(f * 20 - 4, -13, f * 20 + 4, -3);
      line(f * 20 + 4, -13, f * 20 - 4, -3);
    } else if (blinking) {
      noFill();
      stroke(74, 50, 38);
      strokeWeight(2.4);
      arc(0, -7, 13, 8, 0.15, PI - 0.15);
      arc(f * 20, -7, 13, 8, 0.15, PI - 0.15);
    } else {
      noStroke();
      fill(62, 43, 34);
      ellipse(0, -8, 13, 15);
      ellipse(f * 20, -8, 13, 15);

      // 반짝이는 눈동자 하이라이트
      fill(255, 255, 255, 240);
      circle(2.5, -11, 4.5);
      circle(f * 20 + 2.5, -11, 4.5);
      fill(255, 255, 255, 190);
      circle(-2, -4, 2.2);
      circle(f * 20 - 2, -4, 2.2);
    }

    // 코
    noStroke();
    fill(86, 58, 44);
    ellipse(f * 14, 9, 10, 8);
    fill(255, 255, 255, 120);
    circle(f * 14 - 2, 7, 2.4);

    // 입 (작고 귀여운 "ω" 모양)
    noFill();
    stroke(120, 82, 60);
    strokeWeight(1.6);
    arc(f * 9, 17, 8, 7, 0.1, PI - 0.1);
    arc(f * 17, 17, 8, 7, 0.1, PI - 0.1);

    // 체력이 낮으면 식은땀 한 방울
    if (!this.dead && this.health / this.maxHealth < 0.35) {
      noStroke();
      fill(150, 205, 255, 200);
      const sx = f * -14;
      ellipse(sx, -22, 6, 8);
      triangle(sx - 3.5, -22, sx + 3.5, -22, sx, -31);
    }

    pop();
  }
}

// 두 각도 사이를 가장 짧은 방향으로 부드럽게 보간합니다.
function lerpAngle(a, b, t) {
  let diff = (b - a + PI) % TWO_PI;
  if (diff < 0) diff += TWO_PI;
  diff -= PI;
  return a + diff * t;
}
