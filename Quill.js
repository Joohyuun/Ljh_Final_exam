// 고슴도치의 가시 하나 = 파티클 하나
// 몸통 둘레에 가시 파티클을 52개 정도 배치해서 고슴도치를 만듭니다.
class Quill {
  constructor(angle, strength) {
    this.angle = angle;       // 몸통 중심에서 가시가 뻗어 나가는 각도
    this.strength = strength; // 0(옆) ~ 1(위) : 위쪽 가시일수록 길어요

    this.baseLength = random(8, 14) + strength * random(8, 14);
    this.extraLength = random(20, 30) * (0.45 + strength * 0.55);

    this.phase = random(TWO_PI); // 가시마다 조금씩 다르게 흔들리도록
    this.speed = random(0.8, 1.8);
    this.width = random(5, 8) * (0.8 + strength * 0.35);

    const palette = [
      color(120, 86, 60),
      color(146, 106, 72),
      color(170, 128, 88),
      color(198, 160, 112)
    ];
    this.color = random(palette);
  }

  // extend: 0이면 짧은 가시, 1이면 길게 세운 가시
  draw(extend) {
    const sway =
      sin(frameCount * 0.035 * this.speed + this.phase) *
      (0.025 + extend * 0.035);

    const a = this.angle + sway;

    // 몸통 가장자리에서 시작하는 가시의 밑동
    const bx = cos(a) * 43;
    const by = sin(a) * 35 - 2;

    // 가시 끝
    const len = this.baseLength + this.extraLength * extend;
    const tx = bx + cos(a) * len;
    const ty = by + sin(a) * len;

    // 가시의 폭
    const w = this.width * (1 + extend * 0.35);
    const px = cos(a + HALF_PI) * w * 0.5;
    const py = sin(a + HALF_PI) * w * 0.5;

    // 뾰족한 삼각형 모양의 가시
    noStroke();
    fill(this.color);
    triangle(bx - px, by - py, bx + px, by + py, tx, ty);

    // 가시 가운데의 은은한 하이라이트
    stroke(255, 214, 150, 35 + extend * 45);
    strokeWeight(1.2);
    line(bx, by, tx, ty);

    // 가시를 세우면 끝이 살짝 반짝여요.
    if (extend > 0.45) {
      noStroke();
      fill(255, 190, 100, 130 * ((extend - 0.45) / 0.55));
      circle(tx, ty, 2.5 + extend * 2);
    }
  }
}
