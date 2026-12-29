import { chromium, webkit } from 'playwright';
for (const type of [chromium, webkit]) {
  const b = await type.launch();
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:4391/');
  await p.setContent('<textarea id=a>one\ntwo</textarea><textarea id=b></textarea>');
  await p.focus('#a');
  await p.keyboard.press('ControlOrMeta+A');
  await p.keyboard.press('ControlOrMeta+C');
  await p.focus('#b');
  await p.keyboard.press('ControlOrMeta+V');
  await p.waitForTimeout(300);
  console.log(type.name(), 'plain copy and paste:', JSON.stringify(await p.inputValue('#b')));
  await b.close();
}
