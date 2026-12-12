// ============================================================
//  고슴도치 딜레마
//  - 내 고슴도치: 마우스를 부드럽게 따라다녀요.
//  - 라이벌 고슴도치: 랜덤워크로 캔버스를 돌아다녀요.
//  - 마우스를 누르고 있으면 가시가 길어져요.
//  - 가시가 닿으면 피(체력)가 줄고, 0이 되면 게임 오버!
// ============================================================

const FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

let player;
let rival;
let blood;          // 피 / 불똥 파티클 시스템
let hitSparks;      // 타격 지점의 반짝임

let fireflies = [];
let bgLayer;

let gameState = "playing"; // "playing" 또는 "over"
let gameResult = "";       // "win" / "lose" / "draw"
let gameOverAt = 0;

let shake = 0;         // 화면 흔들림
let hurtVignette = 0;  // 맞았을 때 화면 가장자리가 붉어지는 효과
let hintTimer = 0;     // "가시를 세우세요" 안내 문구 타이머

let aimX = 0;          //내 고슴도치가 따라갈 목표 지점
let aimY = 0;
let hasMovedMouse = false; // 마우스를 한 번이라도 움직였는지

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont(FONT);
  noiseDetail(2, 0.5);

  createBackground();
  createFireflies();
  restartGame();
}

function draw() {
  // 배경
  image(bgLayer, 0, 0);
  drawFireflies();

  // 마우스를 아직 움직이지 않았다면 화면 가운데를 바라보게 해요.
  if (hasMovedMouse) {
    aimX = mouseX;
    aimY = mouseY;
  } else {
    aimX = width / 2;
    aimY = height / 2;
  }

  if (gameState === "playing") {
    // 내 고슴도치: 마우스를 누르고 있으면 가시를 세워요.
    player.spikeTarget = mouseIsPressed ? 1 : 0.15;

    // 라이벌: 플레이어가 가까이 오면 가시를 세워요.
    const d = dist(player.pos.x, player.pos.y, rival.pos.x, rival.pos.y);
    rival.spikeTarget = d < 210 ? 0.95 : 0.3;

    player.updateVisuals();
    rival.updateVisuals();

    player.follow(aimX, aimY);
    rival.wander();

    handleContact(d);
  } else {
    // 게임이 끝나면 움직임만 멈추고 가시는 천천히 정리돼요.
    player.spikeTarget = player.dead ? 0 : 0.15;
    rival.spikeTarget = rival.dead ? 0 : 0.3;

    player.updateVisuals();
    rival.updateVisuals();

    player.vel.mult(0.9);
    rival.vel.mult(0.9);
  }

  hintTimer = max(0, hintTimer - 1);
  hurtVignette = max(0, hurtVignette - 3);
  shake *= 0.86;

  // ---------- 화면 흔들림과 함께 게임 세계 그리기 ----------
  push();
  const sx = shake > 0.3 ? random(-shake, shake) : 0;
  const sy = shake > 0.3 ? random(-shake, shake) : 0;
  translate(sx, sy);

  // 아래쪽에 있는 고슴도치를 나중에 그려서 앞뒤 느낌을 줍니다.
  const actors = [player, rival].sort((a, b) => a.pos.y - b.pos.y);
  for (const h of actors) {
    h.display();
  }

  blood.run();
  hitSparks.run();

  pop();

  // ---------- UI ----------
  drawHUD();
  drawVignette();

  if (gameState === "playing") {
    drawInstructions();
    drawHint();
  }

  if (gameState === "over") {
    drawGameOver();
  }

  drawCursor();
}

// ============================================================
//  게임 규칙
// ============================================================

function handleContact(d) {
  const a = player;
  const b = rival;

  // 몸통끼리 겹치면 서로 밀어내요.
  const bodyDist = a.radius + b.radius;
  if (d < bodyDist && d > 0.001) {
    const push = (bodyDist - d) * 0.5;
    const nx = (b.pos.x - a.pos.x) / d;
    const ny = (b.pos.y - a.pos.y) / d;

    a.pos.x -= nx * push;
    a.pos.y -= ny * push;
    b.pos.x += nx * push;
    b.pos.y += ny * push;

    a.keepInside(64, 96);
    b.keepInside(68, 100);
  }

  // 가시 끝이 상대 몸통에 닿는지 각각 따로 계산해요.
  // 내 가시가 더 길기 때문에, 멀리서 찌르면 라이벌의 반격을 피할 수 있어요.
  const playerCanHit = d < a.tipReach + b.radius;
  const rivalCanHit = d < b.tipReach + a.radius;
  const touching = playerCanHit || rivalCanHit;
  if (!touching) return;

  // 내 가시가 라이벌을 찌름
  if (a.spikeExtend > 0.4 && playerCanHit && b.takeDamage(8)) {
    spawnHitEffect(b, a);
    shake = max(shake, 8);
  }

  // 라이벌의 가시가 나를 찌름
  if (b.spikeExtend > 0.4 && rivalCanHit && a.takeDamage(8)) {
    spawnHitEffect(a, b);
    hurtVignette = 130;
    shake = max(shake, 11);
  }

  // 둘 다 가시를 세우지 않았는데 닿았다면 안내 문구를 보여줘요.
  if (a.spikeExtend <= 0.4 && b.spikeExtend <= 0.4) {
    hintTimer = max(hintTimer, 50);
  }

  if (a.dead && b.dead) {
    endGame("draw");
  } else if (a.dead) {
    endGame("lose");
  } else if (b.dead) {
    endGame("win");
  }
}

function spawnHitEffect(victim, attacker) {
  const angle = atan2(
    victim.pos.y - attacker.pos.y,
    victim.pos.x - attacker.pos.x
  );

  // 피 방울
  blood.burst(victim.pos.x, victim.pos.y, 16, {
    angle: angle,
    spread: 2.8,
    speedMin: 1.5,
    speedMax: 7,
    lifeMin: 22,
    lifeMax: 55,
    sizeMin: 3,
    sizeMax: 8,
    gravity: 0.26,
    colors: bloodPalette()
  });

  // 불똥
  hitSparks.burst(victim.pos.x, victim.pos.y, 6, {
    angle: angle,
    spread: 2.0,
    speedMin: 3,
    speedMax: 9,
    lifeMin: 8,
    lifeMax: 20,
    sizeMin: 2,
    sizeMax: 4,
    gravity: 0.05,
    colors: [color(255, 220, 150), color(255, 150, 80)]
  });
}

function bloodPalette() {
  return [
    color(214, 38, 52),
    color(245, 76, 80),
    color(150, 24, 38),
    color(110, 16, 28)
  ];
}

function endGame(result) {
  if (gameState === "over") return;

  gameState = "over";
  gameResult = result;
  gameOverAt = millis();
  shake = max(shake, 10);
}

function restartGame() {
  player = new Hedgehog(width * 0.35, height * 0.55, {
    isPlayer: true,
    maxHealth: 100,
    facing: 1
  });

  rival = new Hedgehog(width * 0.68, height * 0.4, {
    isPlayer: false,
    maxHealth: 100,
    facing: -1
  });

  blood = new ParticleSystem();
  hitSparks = new ParticleSystem();

  gameState = "playing";
  gameResult = "";
  gameOverAt = 0;
  shake = 0;
  hurtVignette = 0;
  hintTimer = 0;

  if (!hasMovedMouse) {
    aimX = width / 2;
    aimY = height / 2;
  }
}

// ============================================================
//  배경과 불빛
// ============================================================

function createBackground() {
  bgLayer = createGraphics(width, height);
  const ctx = bgLayer.drawingContext;

  // 밤하늘 같은 세로 그라데이션
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#0a1418");
  sky.addColorStop(0.5, "#10231f");
  sky.addColorStop(1, "#07100d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 달빛
  const moonX = width * 0.8;
  const moonY = height * 0.14;
  const moon = ctx.createRadialGradient(
    moonX,
    moonY,
    10,
    moonX,
    moonY,
    max(width, height) * 0.55
  );
  moon.addColorStop(0, "rgba(150, 210, 170, 0.20)");
  moon.addColorStop(0.4, "rgba(90, 150, 120, 0.08)");
  moon.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, width, height);

  // 아래쪽 안개
  const mist = ctx.createLinearGradient(0, height * 0.6, 0, height);
  mist.addColorStop(0, "rgba(40, 80, 60, 0)");
  mist.addColorStop(1, "rgba(60, 110, 85, 0.12)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, width, height);

  // 가장자리 비네트
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    min(width, height) * 0.2,
    width / 2,
    height / 2,
    max(width, height) * 0.75
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

function createFireflies() {
  fireflies = [];
  const count = constrain(floor((width * height) / 60000), 10, 34);

  for (let i = 0; i < count; i++) {
    fireflies.push({
      x: random(width),
      y: random(height),
      phase: random(TWO_PI),
      speed: random(0.5, 1.5),
      size: random(1.5, 3.5)
    });
  }
}

function drawFireflies() {
  noStroke();

  for (const f of fireflies) {
    const glow = 0.25 + 0.75 * (0.5 + 0.5 * sin(frameCount * 0.02 * f.speed + f.phase));
    const x = f.x + sin(frameCount * 0.004 * f.speed + f.phase) * 14;
    const y = f.y + cos(frameCount * 0.003 * f.speed + f.phase * 1.3) * 10;

    fill(160, 255, 170, 26 * glow);
    circle(x, y, f.size * 5);

    fill(210, 255, 190, 150 * glow);
    circle(x, y, f.size);
  }
}

// ============================================================
//  UI
// ============================================================

function drawHUD() {
  textAlign(CENTER, TOP);

  // 제목
  noStroke();
  fill(255, 238, 210, 245);
  textStyle(BOLD);
  textSize(min(28, width * 0.038));
  text("고슴도치 딜레마", width / 2, 18);

  textStyle(NORMAL);
  textSize(12);
  fill(255, 255, 255, 115);
  text("가까이 있으면 서로 다친다", width / 2, 54);

  // 체력 카드
  const cardW = min(250, (width - 80) / 2);
  const cardH = 66;
  const top = height < 560 ? 68 : 84;

  drawHealthCard(24, top, cardW, cardH, player, "나", "마우스를 따라와요");
  drawHealthCard(width - 24 - cardW, top, cardW, cardH, rival, "라이벌", "랜덤워크 중");
}

function drawHealthCard(x, y, w, h, hedgehog, title, subtitle) {
  // 카드 배경
  noStroke();
  fill(6, 14, 13, 180);
  rect(x, y, w, h, 14);

  stroke(255, 255, 255, 22);
  noFill();
  rect(x, y, w, h, 14);
  noStroke();

  // 피 한 방울 아이콘
  fill(225, 55, 70);
  circle(x + 22, y + 25, 12);
  triangle(x + 16, y + 23, x + 28, y + 23, x + 22, y + 12);

  // 이름
  textAlign(LEFT, CENTER);
  textSize(14);
  textStyle(BOLD);
  fill(255, 240, 215, 235);
  text(title, x + 42, y + 19);

  textStyle(NORMAL);
  if (w > 185) {
    textSize(10.5);
    fill(255, 255, 255, 105);
    text(subtitle, x + 42, y + 34);
  }

  // 체력 숫자
  textAlign(RIGHT, CENTER);
  textSize(12);
  fill(255, 255, 255, 190);
  text(`${ceil(hedgehog.health)}`, x + w - 16, y + 20);

  // 체력 바
  const barX = x + 44;
  const barY = y + 46;
  const barW = w - 60;
  const ratio = hedgehog.health / hedgehog.maxHealth;

  fill(255, 255, 255, 22);
  rect(barX, barY, barW, 9, 4.5);

  fill(lerpColor(color(120, 25, 35), color(240, 65, 80), ratio));
  rect(barX, barY, barW * ratio, 9, 4.5);

  if (ratio < 0.35 && !hedgehog.dead) {
    fill(255, 90, 100, 70 * (0.5 + 0.5 * sin(frameCount * 0.25)));
    rect(barX, barY, barW * ratio, 9, 4.5);
  }
}

function drawInstructions() {
  const line1 = "마우스로 이동  ·  클릭(누르고 있기)으로 가시 세우기";
  const line2 = "가시에 닿으면 피가 줄어요 — 라이벌의 가시를 조심!";

  // 화면이 좁으면 글씨를 자동으로 줄여요.
  let fontSize = 13;
  textSize(fontSize);
  while (textWidth(line1) > width - 70 && fontSize > 9) {
    fontSize -= 0.5;
    textSize(fontSize);
  }

  const w = max(textWidth(line1), textWidth(line2)) + 44;
  const h = 52;
  const x = width / 2 - w / 2;
  const y = height - 76;

  noStroke();
  fill(5, 12, 11, 175);
  rect(x, y, w, h, 18);

  stroke(255, 255, 255, 18);
  noFill();
  rect(x, y, w, h, 18);

  noStroke();
  textAlign(CENTER, CENTER);
  fill(255, 255, 255, 185);
  text(line1, width / 2, y + 17);

  textSize(max(10, fontSize - 1.5));
  fill(255, 200, 150, 150);
  text(line2, width / 2, y + 37);
}

function drawHint() {
  if (hintTimer <= 0) return;

  const a = min(1, hintTimer / 30);
  const msg = "가시를 세우고 찌르세요! (마우스 클릭)";

  textSize(15);
  const w = textWidth(msg) + 34;
  const x = width / 2 - w / 2;
  const y = height - 128;

  noStroke();
  fill(255, 170, 90, 205 * a);
  rect(x, y, w, 34, 17);

  fill(25, 12, 8, 235 * a);
  textAlign(CENTER, CENTER);
  text(msg, width / 2, y + 17);
}

function drawVignette() {
  if (hurtVignette <= 0) return;

  const ctx = drawingContext;
  const g = ctx.createRadialGradient(
    width / 2,
    height / 2,
    min(width, height) * 0.25,
    width / 2,
    height / 2,
    max(width, height) * 0.72
  );

  const alpha = 0.42 * (hurtVignette / 130);
  g.addColorStop(0, "rgba(200, 0, 20, 0)");
  g.addColorStop(1, `rgba(200, 0, 20, ${alpha})`);

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function drawCursor() {
  const pulse = sin(frameCount * 0.1) * 2;

  noFill();
  stroke(255, 235, 200, 85);
  strokeWeight(1.5);
  circle(aimX, aimY, 20 + pulse);

  noStroke();
  fill(255, 235, 200, 210);
  circle(aimX, aimY, 3);
}

function drawGameOver() {
  const t = constrain((millis() - gameOverAt) / 450, 0, 1);

  noStroke();
  fill(4, 8, 8, 205 * t);
  rect(0, 0, width, height);

  let title = "";
  let subtitle = "";

  if (gameResult === "win") {
    title = "라이벌이 쓰러졌다";
    subtitle = "하지만 가시는 양쪽에 있었다.";
  } else if (gameResult === "lose") {
    title = "당신이 쓰러졌다";
    subtitle = "가까이 다가간 만큼, 더 아팠다.";
  } else {
    title = "서로가 서로를 찔렀다";
    subtitle = "너무 가까웠던 두 고슴도치의 끝.";
  }

  const cy = height * 0.46;

  textAlign(CENTER, CENTER);
  fill(255, 233, 200, 255 * t);
  textStyle(BOLD);
  textSize(min(50, width * 0.065));
  text(title, width / 2, cy - 50);

  textStyle(NORMAL);
  fill(255, 255, 255, 205 * t);
  textSize(15);
  text(subtitle, width / 2, cy + 8);

  fill(255, 195, 135, 225 * t);
  textSize(13);
  text("고슴도치 딜레마 — 가까이 있으면 서로를 다치게 한다.", width / 2, cy + 48);

  fill(255, 255, 255, 140 * t);
  textSize(13);
  text("R 키를 누르거나 화면을 클릭하면 다시 시작", width / 2, cy + 88);
}

// ============================================================
//  입력 / 창 크기
// ============================================================

function mouseMoved() {
  hasMovedMouse = true;
}

function mousePressed() {
  hasMovedMouse = true;

  // 게임 오버 화면에서 잠시 뒤 클릭하면 다시 시작
  if (gameState === "over" && millis() - gameOverAt > 650) {
    restartGame();
  }
}

function keyPressed() {
  if (gameState === "over" && (key === "r" || key === "R")) {
    restartGame();
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  createBackground();
  createFireflies();

  if (player) {
    player.keepInside(64, 96);
    rival.keepInside(68, 100);
  }

  if (!hasMovedMouse) {
    aimX = width / 2;
    aimY = height / 2;
  }
}
