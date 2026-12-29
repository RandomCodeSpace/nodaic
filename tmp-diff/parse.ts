import { chromium, firefox, webkit } from 'playwright';
for (const type of [chromium, firefox, webkit]) {
  const b = await type.launch();
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:4392/?kind=parse');
  await p.waitForFunction(() => 'parse' in window);
  console.log(type.name(), JSON.stringify(await p.evaluate(() => Reflect.get(window, 'parse'))));
  await b.close();
}
