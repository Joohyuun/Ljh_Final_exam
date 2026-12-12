// ============================================================
//  고슴도치 딜레마
//  - 내 고슴도치: 마우스를 부드럽게 따라다녀요.
//  - 라이벌 고슴도치: 랜덤워크로 캔버스를 돌아다녀요.
//  - 마우스를 누르고 있으면 가시가 길어져요.
//  - 가시가 닿으면 피(체력)가 줄고, 0이 되면 게임 오버!
//  - 너무 멀어지면 추위로 둘 다 아파요.
//  - 적당한 거리를 유지하면 체력이 천천히 회복돼요.
// ============================================================

const FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

let player;
let rival;
let blood;          // 피 / 불똥 파티클 시스템
let hitSparks;      // 타격 지점의 반짝임
let fallingQuills;  // 맞았을 때 톡 떨어져 나오는 가시 파티클

let fireflies = [];
let bgLayer;

let gameState = "playing"; // "playing" 또는 "over"
let gameResult = "";       // "win" / "lose" / "draw"
let gameOverAt = 0;

let shake = 0;         // 화면 흔들림
let hurtVignette = 0;  // 맞았을 때 화면 가장자리가 붉어지는 효과
let hintTimer = 0;     // "가시를 세우세요" 안내 문구 타이머

let aimX = 0;          // 내 고슴도치가 따라갈 목표 지점
let aimY = 0;
let hasMovedMouse = false; // 마우스를 한 번이라도 움직였는지

// 너무 멀어지면 "추위"로 둘 다 피가 줄어요.
let coldTimer = 0;         // 멀리 떨어져 있던 시간(프레임)
let coldFlash = 0;         // 추위 경고 효과
let healTimer = 0;         // 적당한 거리에서 회복되는 시간(프레임)
let gameReason = "spikes"; // 게임이 끝난 이유: "spikes" 또는 "cold"

const COLD_TICK = 55;      // 이 프레임마다 추위 피해 (약 0.9초)
const COLD_DAMAGE = 4;     // 추울 때 한 번에 줄어드는 피
const HEAL_TICK = 40;      // 이 프레임마다 체력 회복 (약 0.67초)
const HEAL_AMOUNT = 1;     // 회복될 때 한 번에 차는 피

// "따뜻한" 거리 구간 — 가시가 닿을 듯 말 듯한 아주 좁은 구간이에요.
// (가시를 최대로 뻗으면 약 112px까지 닿아요. 그 바로 바깥부터 따뜻해요.)
const COZY_NEAR = 126;     // 이보다 가까우면 가시에 찔릴 수 있어 회복하지 않아요.
const COZY_FAR = 220;      // 이보다 조금만 멀어져도 바로 추워져요.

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

    // 두 고슴도치가 떨어진 정도(0 ~ 1)를 구해요.
    // 추위가 시작되는 순간부터 라이벌이 더 넓게 서성여요.
    const chill = constrain(
      map(d, comfortDistance(), comfortDistance() * 1.35, 0, 1),
      0,
      1
    );
    rival.wander(chill);
    player.shiver = chill * 0.9;

    handleContact(d);
    handleDistance(d);
    checkDeaths();
  } else {
    // 게임이 끝나면 움직임만 멈추고 가시는 천천히 정리돼요.
    player.spikeTarget = player.dead ? 0 : 0.15;
    rival.spikeTarget = rival.dead ? 0 : 0.3;

    player.updateVisuals();
    rival.updateVisuals();

    player.vel.mult(0.9);
    rival.vel.mult(0.9);
    player.shiver *= 0.9;
    rival.shiver *= 0.9;
  }

  hintTimer = max(0, hintTimer - 1);
  hurtVignette = max(0, hurtVignette - 3);
  coldFlash = max(0, coldFlash - 2);
  shake *= 0.86;

  // ---------- 화면 흔들림과 함께 게임 세계 그리기 ----------
  push();
  const sx = shake > 0.3 ? random(-shake, shake) : 0;
  const sy = shake > 0.3 ? random(-shake, shake) : 0;
  translate(sx, sy);

  // 두 고슴도치 사이의 거리(유대)를 먼저 그려요.
  drawBond();

  // 아래쪽에 있는 고슴도치를 나중에 그려서 앞뒤 느낌을 줍니다.
  const actors = [player, rival].sort((a, b) => a.pos.y - b.pos.y);
  for (const h of actors) {
    h.display();
  }

  blood.run();
  hitSparks.run();
  fallingQuills.run();

  pop();

  // ---------- UI ----------
  drawHUD();
  drawVignette();
  drawColdVignette();

  if (gameState === "playing") {
    drawInstructions();
    drawHint();
    drawColdWarning();
    drawWarmHint();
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
    gameReason = "spikes";
    spawnHitEffect(b, a);
    shake = max(shake, 8);
  }

  // 라이벌의 가시가 나를 찌름
  if (b.spikeExtend > 0.4 && rivalCanHit && a.takeDamage(8)) {
    gameReason = "spikes";
    spawnHitEffect(a, b);
    hurtVignette = 130;
    shake = max(shake, 11);
  }

  // 둘 다 가시를 세우지 않았는데 닿았다면 안내 문구를 보여줘요.
  if (a.spikeExtend <= 0.4 && b.spikeExtend <= 0.4) {
    hintTimer = max(hintTimer, 50);
  }
}

// ============================================================
//  거리 규칙 — 너무 멀면 춥고, 적당하면 따뜻해요
// ============================================================

// "이 거리까지만 함께 있어도 따뜻한" 최대 거리
function comfortDistance() {
  return COZY_FAR;
}

function handleDistance(d) {
  const comfort = comfortDistance();

  // ---------- 너무 멀어요 : 추위 ----------
  if (d > comfort) {
    healTimer = 0;
    coldTimer += 1;

    if (coldTimer >= COLD_TICK) {
      coldTimer = 0;
      coldFlash = 110;
      gameReason = "cold";

      player.drainHealth(COLD_DAMAGE);
      rival.drainHealth(COLD_DAMAGE);
      shake = max(shake, 3);

      // 두 고슴도치 사이에서 푸른 파티클이 흩어져요.
      spawnColdEffect(
        (player.pos.x + rival.pos.x) / 2,
        (player.pos.y + rival.pos.y) / 2
      );
    }
    return;
  }

  // 가까워지면 추위가 서서히 풀려요.
  coldTimer = max(0, coldTimer - 2);

  // 너무 가까우면 가시가 위험하니 회복은 잠깐 쉬어요.
  if (d < COZY_NEAR) {
    healTimer = max(0, healTimer - 2);
    return;
  }

  // ---------- 적당한 거리 : 따뜻해서 회복 ----------
  healTimer += 1;

  if (healTimer >= HEAL_TICK) {
    healTimer = 0;

    const healedPlayer = player.heal(HEAL_AMOUNT);
    const healedRival = rival.heal(HEAL_AMOUNT);

    if (healedPlayer || healedRival) {
      spawnHealEffect(
        (player.pos.x + rival.pos.x) / 2,
        (player.pos.y + rival.pos.y) / 2 - 30
      );
    }
  }
}

function spawnColdEffect(x, y) {
  hitSparks.burst(x, y, 12, {
    angle: -HALF_PI,
    spread: PI,
    speedMin: 1,
    speedMax: 3.5,
    lifeMin: 25,
    lifeMax: 50,
    sizeMin: 2,
    sizeMax: 4.5,
    gravity: -0.02,
    colors: [color(150, 195, 240), color(200, 225, 250), color(120, 160, 225)]
  });
}

function spawnHealEffect(x, y) {
  hitSparks.burst(x, y, 6, {
    angle: -HALF_PI,
    spread: PI * 0.8,
    speedMin: 0.8,
    speedMax: 2.6,
    lifeMin: 20,
    lifeMax: 40,
    sizeMin: 2,
    sizeMax: 4,
    gravity: -0.03,
    colors: [color(140, 220, 160), color(255, 225, 150), color(255, 245, 200)]
  });
}

function checkDeaths() {
  if (gameState === "over") return;

  if (player.dead && rival.dead) {
    endGame("draw");
  } else if (player.dead) {
    endGame("lose");
  } else if (rival.dead) {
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

  // 시적 허용: 찔린 고슴도치의 가시 몇 개가 톡 떨어져 나와요.
  spawnFallingQuills(victim, attacker);
}

// 맞은 고슴도치 몸에서 가시 파티클을 흩뿌려요.
function spawnFallingQuills(victim, attacker) {
  const away = atan2(
    victim.pos.y - attacker.pos.y,
    victim.pos.x - attacker.pos.x
  );

  for (let i = 0; i < 7; i++) {
    const a = away + random(-1.3, 1.3);
    const radius = random(20, 34);
    const px = victim.pos.x + cos(a) * radius;
    const py = victim.pos.y + sin(a) * radius * 0.8 - 6;
    const speed = random(1.2, 3.2);

    fallingQuills.add(px, py, {
      vx: cos(a) * speed,
      // 살짝 튀어오른 뒤 곧바로 아래로 떨어지게 해요.
      vy: sin(a) * 0.8 + random(-1.8, -0.3),
      angle: random(TWO_PI),
      angleVel: random(-0.25, 0.25),
      length: random(8, 14),
      width: random(3, 5.5),
      color: random(quillPalette())
    });
  }
}

function quillPalette() {
  return [
    color(120, 86, 60),
    color(146, 106, 72),
    color(170, 128, 88),
    color(198, 160, 112)
  ];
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
  fallingQuills = new FallingQuillSystem();

  gameState = "playing";
  gameResult = "";
  gameReason = "spikes";
  gameOverAt = 0;
  shake = 0;
  hurtVignette = 0;
  hintTimer = 0;
  coldTimer = 0;
  coldFlash = 0;
  healTimer = 0;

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

  // 하얀 종이 같은 아주 밝은 배경
  const paper = ctx.createLinearGradient(0, 0, 0, height);
  paper.addColorStop(0, "#ffffff");
  paper.addColorStop(0.55, "#fffdf8");
  paper.addColorStop(1, "#fdf4e7");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);

  // 아주 옅은 파스텔 빛 번짐
  const blobs = [
    { x: width * 0.18, y: height * 0.22, r: max(width, height) * 0.34, c: "rgba(255, 214, 170, 0.20)" },
    { x: width * 0.82, y: height * 0.18, r: max(width, height) * 0.30, c: "rgba(198, 235, 214, 0.18)" },
    { x: width * 0.5, y: height * 0.95, r: max(width, height) * 0.42, c: "rgba(226, 210, 255, 0.16)" }
  ];

  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // 아주 작은 종이 점 무늬
  ctx.fillStyle = "rgba(190, 160, 120, 0.10)";
  const gap = 34;
  for (let y = gap; y < height; y += gap) {
    for (let x = gap; x < width; x += gap) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 아주 옅은 가장자리 음영
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    min(width, height) * 0.45,
    width / 2,
    height / 2,
    max(width, height) * 0.85
  );
  vig.addColorStop(0, "rgba(200, 170, 130, 0)");
  vig.addColorStop(1, "rgba(200, 170, 130, 0.10)");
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

    fill(255, 206, 130, 34 * glow);
    circle(x, y, f.size * 6);

    fill(240, 188, 108, 120 * glow);
    circle(x, y, f.size);
  }
}

// ============================================================
//  두 고슴도치의 거리(유대) 표시
// ============================================================

function drawBond() {
  if (!player || !rival || gameState === "over") return;

  const d = dist(player.pos.x, player.pos.y, rival.pos.x, rival.pos.y);
  const comfort = comfortDistance();
  const tooFar = d > comfort;
  const tooClose = d < COZY_NEAR;
  const warm = !tooFar && !tooClose;

  let lineColor = color(120, 190, 150, 95);
  let heartColor = color(238, 120, 140, 170);

  if (tooFar) {
    lineColor = color(90, 150, 220, 130);
    heartColor = color(110, 165, 230, 180);
  } else if (tooClose) {
    lineColor = color(240, 120, 110, 110);
    heartColor = color(240, 120, 120, 175);
  }

  const ax = player.pos.x;
  const ay = player.pos.y - 52;
  const bx = rival.pos.x;
  const by = rival.pos.y - 52;

  // 두 고슴도치를 잇는 점선
  noFill();
  stroke(lineColor);
  strokeWeight(2);
  const steps = 26;
  for (let i = 2; i < steps - 2; i += 2) {
    const t1 = i / steps;
    const t2 = (i + 1) / steps;
    line(
      lerp(ax, bx, t1),
      lerp(ay, by, t1),
      lerp(ax, bx, t2),
      lerp(ay, by, t2)
    );
  }

  // 가운데에 두근거리는 하트
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const closeness = constrain(1 - d / (comfort * 1.35), 0.18, 1);
  const beat = 1 + sin(frameCount * 0.12) * 0.12;
  const heartY = my + sin(frameCount * 0.06) * 4;

  // 적당한 거리에서는 하트 주변이 따뜻하게 빛나요.
  if (warm) {
    noStroke();
    const glow = 0.5 + 0.5 * sin(frameCount * 0.1);
    fill(150, 220, 165, 26 + 20 * glow);
    circle(mx, heartY, 48 + glow * 10);
  }

  drawHeart(mx, heartY, 16 * closeness * beat, heartColor);

  if (tooFar) {
    drawHeart(mx - 30, my + 12, 8, color(110, 165, 230, 110));
    drawHeart(mx + 28, my - 8, 6, color(110, 165, 230, 85));
  }
}

function drawHeart(x, y, size, c) {
  push();
  translate(x, y);
  noStroke();
  fill(c);
  circle(-size * 0.22, -size * 0.12, size * 0.62);
  circle(size * 0.22, -size * 0.12, size * 0.62);
  triangle(-size * 0.48, 0, size * 0.48, 0, 0, size * 0.55);
  pop();
}

// ============================================================
//  UI
// ============================================================

function drawHUD() {
  textAlign(CENTER, TOP);

  // 제목
  noStroke();
  fill(92, 66, 48, 245);
  textStyle(BOLD);
  textSize(min(28, width * 0.038));
  text("고슴도치 딜레마", width / 2, 18);

  textStyle(NORMAL);
  textSize(12);
  fill(150, 118, 92, 185);
  text("가까우면 가시, 멀면 추위", width / 2, 54);

  // 체력 카드
  const cardW = min(250, (width - 80) / 2);
  const cardH = 66;
  const top = height < 560 ? 68 : 84;

  drawHealthCard(24, top, cardW, cardH, player, "나", "마우스를 따라와요");
  drawHealthCard(width - 24 - cardW, top, cardW, cardH, rival, "라이벌", "랜덤워크 중");
}

function drawHealthCard(x, y, w, h, hedgehog, title, subtitle) {
  // 카드 배경 (하얀 배경 위에 떠 있는 느낌)
  noStroke();
  fill(255, 252, 246, 232);
  rect(x, y, w, h, 14);

  stroke(196, 166, 132, 105);
  noFill();
  rect(x, y, w, h, 14);
  noStroke();

  // 피 한 방울 아이콘
  fill(225, 65, 80);
  circle(x + 22, y + 25, 12);
  triangle(x + 16, y + 23, x + 28, y + 23, x + 22, y + 12);

  // 이름
  textAlign(LEFT, CENTER);
  textSize(14);
  textStyle(BOLD);
  fill(92, 66, 48, 240);
  text(title, x + 42, y + 19);

  textStyle(NORMAL);
  if (w > 185) {
    textSize(10.5);
    fill(150, 118, 92, 160);
    text(subtitle, x + 42, y + 34);
  }

  // 체력 숫자
  textAlign(RIGHT, CENTER);
  textSize(12);
  fill(120, 88, 62, 205);
  text(`${ceil(hedgehog.health)}`, x + w - 16, y + 20);

  // 체력 바
  const barX = x + 44;
  const barY = y + 46;
  const barW = w - 60;
  const ratio = hedgehog.health / hedgehog.maxHealth;

  fill(226, 208, 190, 150);
  rect(barX, barY, barW, 9, 4.5);

  fill(lerpColor(color(178, 52, 64), color(240, 92, 108), ratio));
  rect(barX, barY, barW * ratio, 9, 4.5);

  if (ratio < 0.35 && !hedgehog.dead) {
    fill(235, 60, 80, 60 * (0.5 + 0.5 * sin(frameCount * 0.25)));
    rect(barX, barY, barW * ratio, 9, 4.5);
  }
}

function drawInstructions() {
  const line1 = "마우스로 이동  ·  클릭(누르고 있기)으로 가시 세우기";
  const line2 = "가시가 닿을 듯 말 듯한 거리에서만 피가 천천히 회복돼요";

  // 화면이 좁으면 글씨를 자동으로 줄여요.
  let fontSize = 13;
  textSize(fontSize);
  while (max(textWidth(line1), textWidth(line2)) > width - 70 && fontSize > 9) {
    fontSize -= 0.5;
    textSize(fontSize);
  }

  const w = max(textWidth(line1), textWidth(line2)) + 44;
  const h = 52;
  const x = width / 2 - w / 2;
  const y = height - 76;

  noStroke();
  fill(255, 252, 246, 228);
  rect(x, y, w, h, 18);

  stroke(196, 166, 132, 100);
  noFill();
  rect(x, y, w, h, 18);

  noStroke();
  textAlign(CENTER, CENTER);
  fill(100, 74, 52, 220);
  text(line1, width / 2, y + 17);

  textSize(max(10, fontSize - 1.5));
  fill(198, 108, 68, 205);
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
  stroke(126, 90, 60, 135);
  strokeWeight(1.5);
  circle(aimX, aimY, 20 + pulse);

  noStroke();
  fill(110, 76, 50, 220);
  circle(aimX, aimY, 3);
}

// 추울 때 화면 가장자리가 푸르스름하게 물들어요.
function drawColdVignette() {
  if (coldFlash <= 0) return;

  const ctx = drawingContext;
  const g = ctx.createRadialGradient(
    width / 2,
    height / 2,
    min(width, height) * 0.3,
    width / 2,
    height / 2,
    max(width, height) * 0.72
  );

  const alpha = 0.22 * (coldFlash / 110);
  g.addColorStop(0, "rgba(90, 140, 215, 0)");
  g.addColorStop(1, `rgba(90, 140, 215, ${alpha})`);

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

// 너무 멀어졌을 때 띄우는 경고 문구
function drawColdWarning() {
  if (coldTimer <= 0) return;

  const d = dist(player.pos.x, player.pos.y, rival.pos.x, rival.pos.y);
  if (d <= comfortDistance()) return; // 이미 따뜻한 거리면 숨겨요.

  const pulse = 0.6 + 0.4 * sin(frameCount * 0.18);
  const msg = "너무 멀어요! 추워서 둘 다 피가 줄어요";

  textSize(13);
  textStyle(BOLD);
  const w = textWidth(msg) + 42;
  const x = width / 2 - w / 2;
  const y = height - 178;

  noStroke();
  fill(90, 145, 215, 95 + 70 * pulse);
  rect(x, y, w, 34, 17);

  fill(255, 255, 255, 245);
  textAlign(CENTER, CENTER);
  text(msg, width / 2, y + 17);
  textStyle(NORMAL);
}

// 적당한 거리를 유지하면 체력이 회복된다는 안내
function drawWarmHint() {
  if (gameState !== "playing") return;

  const d = dist(player.pos.x, player.pos.y, rival.pos.x, rival.pos.y);
  if (d < COZY_NEAR || d > comfortDistance()) return;
  if (player.health >= player.maxHealth && rival.health >= rival.maxHealth) return;

  const pulse = 0.6 + 0.4 * sin(frameCount * 0.12);
  const msg = "따뜻해요! 피가 천천히 회복되고 있어요";

  textSize(13);
  textStyle(BOLD);
  const w = textWidth(msg) + 42;
  const x = width / 2 - w / 2;
  const y = height - 178;

  noStroke();
  fill(100, 180, 130, 90 + 60 * pulse);
  rect(x, y, w, 34, 17);

  fill(255, 255, 255, 245);
  textAlign(CENTER, CENTER);
  text(msg, width / 2, y + 17);
  textStyle(NORMAL);
}

function drawGameOver() {
  const t = constrain((millis() - gameOverAt) / 450, 0, 1);

  noStroke();
  fill(255, 252, 246, 228 * t);
  rect(0, 0, width, height);

  let title = "";
  let subtitle = "";

  if (gameResult === "win") {
    title = "라이벌이 쓰러졌다";
    subtitle = "가시는 양쪽에 있었다.";
  } else if (gameResult === "lose") {
    title = "당신이 쓰러졌다";
    subtitle = "가까이 다가간 만큼, 더 아팠다.";
  } else if (gameReason === "cold") {
    title = "둘 다 추위에 쓰러졌다";
    subtitle = "서로의 온기가 필요했다.";
  } else {
    title = "서로가 서로를 찔렀다";
    subtitle = "너무 가까웠던 두 고슴도치의 끝.";
  }

  const cy = height * 0.46;

  textAlign(CENTER, CENTER);
  fill(92, 62, 44, 255 * t);
  textStyle(BOLD);
  textSize(min(50, width * 0.065));
  text(title, width / 2, cy - 50);

  textStyle(NORMAL);
  fill(120, 96, 76, 215 * t);
  textSize(15);
  text(subtitle, width / 2, cy + 8);

  fill(198, 112, 74, 235 * t);
  textSize(13);
  text("고슴도치 딜레마 — 가까우면 아프고, 멀면 춥다.", width / 2, cy + 48);

  fill(140, 110, 88, 175 * t);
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
    return;
  }

  // 가시를 세울 때 몸 주변에서 반짝이는 파티클이 터져요.
  if (gameState === "playing" && player) {
    hitSparks.burst(player.pos.x, player.pos.y, 16, {
      angle: random(TWO_PI),
      spread: TWO_PI,
      speedMin: 2.5,
      speedMax: 6,
      lifeMin: 10,
      lifeMax: 24,
      sizeMin: 2,
      sizeMax: 4.5,
      gravity: 0,
      colors: [color(255, 220, 150), color(255, 170, 90)]
    });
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
