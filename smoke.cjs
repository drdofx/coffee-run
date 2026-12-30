const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ["--no-sandbox"],
  });
  try {
    for (const width of [1280, 360]) {
      let p = await b.newPage({
          viewport: { width, height: 760 },
          hasTouch: true,
        }),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(() =>
        Object.defineProperty(window, "localStorage", {
          get() {
            throw Error("disabled");
          },
        }),
      );
      await p.goto(
        process.env.URL || "file://" + process.cwd() + "/index.html",
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.tap("#start-btn");
      await p.waitForTimeout(340);
      assert(+(await p.innerText("#score")) > 0);
      await p.keyboard.press("p");
      await p.click("#resume");
      await p.tap("#touch-jump");
      await p.waitForTimeout(60);
      assert(await p.evaluate(() => state.player.y < 330));
      console.log(
        await p.evaluate(() => {
          cancelAnimationFrame(state.raf);
          sfx.sfxOn = false;
          function run(auto) {
            startGame();
            cancelAnimationFrame(state.raf);
            let flew = false,
              rush = false;
            for (let i = 0; i < 1650 && state.running; i++) {
              const o = state.obstacles.find((o) => o.x + o.w > 137);
              if (auto && o) {
                setSlide(o.kind === "ping" && o.x < 250);
                if (
                  o.kind !== "ping" &&
                  o.x < 145 + state.speed * 0.36 &&
                  state.player.y === 330
                )
                  requestJump();
              }
              update(1 / 60);
              if (i % 15 === 0) render();
              flew ||= state.flight > 0;
              rush ||= state.rushTimer > 0;
            }
            return [state.phase, state.lives, state.wave, flew, rush];
          }
          Math.random = () => 0.4;
          const result = run(true);
          const dead = run(false);
          if (dead[0] !== "over") throw Error(dead);
          if (!result[3] || !result[4] || result[2] < 10) throw Error(result);
          return [dead, result];
        }),
      );
      await p.tap("#retry-btn");
      assert(await p.evaluate(() => state.lives === 3));
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
