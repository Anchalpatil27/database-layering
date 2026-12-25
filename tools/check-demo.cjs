// Install playwright-core and Chrome, then run node tools/check-demo.cjs [URL].
const { chromium } = require("playwright-core"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-first-run"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1380, height: 900 } });
    const errs = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errs.push(e);
    });
    p.setDefaultTimeout(5000);
    const url =
      process.argv[2] || "https://anchalpatil27.github.io/database-layering/";
    await p.goto(url);
    await p.waitForSelector("#run:enabled");
    await p.waitForSelector(".meter");
    const read = async () => {
      await p.click("#run");
      return p.innerText("#output");
    };
    assert.match(await read(), /Cache miss/);
    assert.match(await read(), /Cache hit/);
    await p.click(".toggle button:nth-child(2)");
    await read();
    await p.click(".toggle button:first-child");
    assert.match(await read(), /Cache miss/);
    await p.click("#expand");
    await p.click("dialog .node >> nth=1");
    await p.keyboard.press("Escape");
    for (let i = 0; i < 11; i++) {
      await p.goto(url + "#l" + i);
      await p.waitForFunction(
        (i) => document.querySelector(".tag")?.textContent === "L" + i,
        i,
      );
      await p.click(".toggle button:nth-child(2)");
      await p.fill("#value", "Test <sample> " + i);
      await read();
      await p.click(".toggle button:first-child");
      if ([3, 6, 7].includes(i))
        await p.waitForFunction(
          () => !document.querySelector("#stats").innerText.includes("pending"),
        );
      assert.ok((await read()).includes("Test <sample> " + i), "L" + i);
    }
    await p.setViewportSize({ width: 375, height: 810 });
    await p.goto(url + "#l2");
    await p.waitForSelector(".meter");
    for (const dest of ["benchmarks", "guide", "l4", "l5", "l8", "l10"]) {
      await p.goto(url + "#" + dest);
      await p.waitForSelector(
        dest === "benchmarks"
          ? "#metric"
          : dest === "guide"
            ? "details"
            : ".tag",
      );
      if (dest === "benchmarks") await p.selectOption("#metric", "Throughput");
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        dest,
      );
    }
    assert(!errs.length);
    console.log("All checks passed", url);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
