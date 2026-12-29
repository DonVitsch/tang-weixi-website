import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

// server.js 会生成站点和缓存版本号，使用临时副本，避免改动文章和后台配置。
const dir = mkdtempSync(resolve(tmpdir(), 'jazz-'));
let browser, server;
try {
  for (const file of ['server.js','assets','data/music.js','index.html','about.html','links.html','archive.html','article.html']) {
    cpSync(file, resolve(dir, file), { recursive: true });
  }
  symlinkSync(resolve('uploads'), resolve(dir,'uploads'), 'dir');
  server = spawn(process.execPath, ['server.js'], {
    cwd: dir, env: {...process.env, NO_OPEN:'1'}, stdio:['ignore','pipe','inherit']
  });
  let base;
  for await (const chunk of server.stdout.iterator({destroyOnReturn:false})) {
    base = chunk.toString().match(/http:\/\/localhost:\d+/)?.[0];
    if (base) break;
  }
  assert.ok(base);
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--mute-audio','--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => {console.error(err.message); errors.push(err.message);});
  page.setDefaultTimeout(6000);
  await page.setRequestInterception(true);
  let repaired = false;
  page.on('request', req => {
    if (repaired && req.url().endsWith('/missing2.mp3')) {
      return req.continue({url:base+'/uploads/music/so-what.mp3'});
    }
    return req.url().startsWith(base + '/') || req.url().startsWith('data:') ? req.continue() : req.abort();
  });
  const goto = async (path = '/') => {
    await page.goto(base + path, {waitUntil:'domcontentloaded'});
    await page.waitForSelector('#jazzBar.is-ready');
  };
  const ready = () => page.waitForFunction(() => document.querySelector('audio')?.readyState >= 2);
  const state = () => page.evaluate(() => {
    const a = document.querySelector('audio');
    return {paused:a.paused, muted:a.muted, time:a.currentTime, duration:a.duration, src:a.src,
      saved:JSON.parse(sessionStorage.getItem('jazz-player-state-v1'))};
  });
  const click = name => page.click('.jp-' + name);
  await goto();
  await ready();
  await page.waitForFunction(() => document.querySelector('audio').currentTime > 0);
  await click('play');
  await delay(1050);
  assert.ok((await state()).paused);
  await click('vol');
  const first = await state();
  assert.ok(first.muted && first.paused);
  await click('next');
  await ready();
  const second = await state();
  assert.ok(second.muted && !second.paused && second.src !== first.src);
  await click('play');
  const bar = await page.$eval('.jp-progress', el => {
    const {x,y,width} = el.getBoundingClientRect();
    return {x,y:y+2,width};
  });
  await page.mouse.move(bar.x+4,bar.y);
  await page.mouse.down();
  await page.mouse.move(bar.x+bar.width*.8,bar.y,{steps:6});
  assert.ok((await state()).time < 3);
  await page.$eval('.jp-scrub', el=>el.releasePointerCapture(1));
  await page.mouse.move(bar.x+bar.width*.7,bar.y);
  await page.mouse.up();
  assert.ok((await state()).time < 3);
  await page.mouse.down();
  await page.mouse.move(bar.x+bar.width*.5,bar.y,{steps:4});
  await page.mouse.up();
  await page.focus('.jp-scrub');
  await page.keyboard.press('ArrowRight');
  const midpoint = await state();
  assert.ok(Math.abs(midpoint.time - midpoint.duration/2 - 5) < 2);
  await goto('/about.html');
  await ready();
  await page.mouse.click(3,3);
  const restored = await state();
  assert.ok(restored.paused && restored.muted && restored.src === second.src);
  assert.ok(Math.abs(restored.time - midpoint.time) < 1);
  await click('prev');
  assert.equal((await state()).time, 0);
  await click('prev');
  assert.equal((await state()).src, first.src);
  await click('next');
  assert.equal((await state()).src, second.src);
  await click('shuffle');
  await page.focus('.jp-next');
  await page.keyboard.press('Space');
  await ready();
  const sequential = await state();
  const count = await page.evaluate(() => MUSIC_LIST.length);
  assert.equal(sequential.saved.idx, (second.saved.idx + 1) % count);
  await page.evaluate(() => {const a = document.querySelector('audio'); a.currentTime = a.duration - .15;});
  await page.waitForFunction(src => document.querySelector('audio').src !== src, {}, sequential.src);
  await ready();
  assert.ok((await state()).muted);
  await goto('/archive.html');
  await ready();
  assert.equal((await state()).paused, false);
  assert.equal((await state()).saved.shuffle, false);
  console.log('通过 暂停、静音、定位、跨页、回退、顺序、自动换曲、键盘');

  const backTrack = await state();
  await goto('/links.html');
  await ready();
  await click('next');
  await ready();
  await click('play');
  const latest = await state();
  assert.notEqual(latest.src,backTrack.src);
  await page.goBack({waitUntil:'domcontentloaded'});
  await ready();
  assert.equal((await state()).src,latest.src);
  assert.ok((await state()).paused);
  await click('list');
  if (process.env.SHOTS) await page.$('.jp-dialog').then(el=>el.screenshot({path:process.env.SHOTS+'/dialog.png'}));
  await page.focus('.jp-dialog input');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  assert.equal((await state()).saved.volume, .01);
  await page.click('.jp-tracks button:first-child');
  await ready();
  assert.equal((await state()).saved.idx, 0);
  await click('shuffle');
  const cycle = await page.evaluate(() => {
    const seen = new Set();
    for (let i = 0; i < MUSIC_LIST.length; i++) {
      seen.add(document.querySelector('audio').src);
      document.querySelector('.jp-next').click();
    }
    return seen.size;
  });
  assert.equal(cycle,count);
  await ready();
  await click('play');
  assert.ok((await state()).paused);
  console.log('通过 选歌、音量、随机一轮不重复、快速连切');

  for (const [path,width] of [['/',320],['/',390],['/',768],['/',840],['/',1024],['/',1440],['/links.html',320],['/article.html',390]]) {
    await page.setViewport({width,height:850});
    await goto(path);
    await delay(450);
    if (process.env.SHOTS) await page.$('#jazzBar').then(el=>el.screenshot({path:process.env.SHOTS+'/'+width+(path==='/'?'':'float')+'.png'}));
    const layout = await page.evaluate(() => {
      const box = document.querySelector('#jazzBar').getBoundingClientRect();
      const items = [...document.querySelectorAll('.jp-list,.jp-artist,.jp-scrub,.jp-btn')].map(el=>el.getBoundingClientRect());
      return [box.width, box.height, Math.min(...items.map(i=>i.top-box.top)), Math.min(...items.map(i=>box.bottom-i.bottom)), Math.min(...items.map(i=>box.right-i.right)), Math.min(...items.slice(3).map(i=>i.width))];
    });
    console.log(path,width,layout.map(Math.round));
    assert.ok(layout.slice(2).every(n => n >= -1));
    assert.ok(layout[5] >= 28);
  }

  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await goto('/');
  await ready();
  await page.tap('.jp-scrub');
  const tapped = await state();
  assert.ok(Math.abs(tapped.time - tapped.duration/2) < 3);
  await page.tap('.jp-list');
  await page.tap('.jp-tracks [aria-current=true]');
  await page.waitForFunction(() => navigator.mediaSession.playbackState === 'playing');
  assert.ok(await page.evaluate(() => navigator.mediaSession.metadata.title === document.querySelector('.jp-title').textContent));
  await page.tap('.jp-play');
  assert.equal(await page.evaluate(() => navigator.mediaSession.playbackState),'paused');
  console.log('通过 触屏定位、歌单、系统媒体标题和播放状态');
  const bad = await page.evaluate(async () => {
    const bad = [];
    for (const {file,cover} of MUSIC_LIST) {
      const a = new Audio();
      a.preload = 'metadata';
      const img = new Image();
      img.src = MUSIC_BASE+'covers/'+cover;
      const ok = await new Promise(resolve => {
        a.onloadedmetadata = () => resolve(a.duration>0);
        a.onerror = () => resolve(false);
        a.src = MUSIC_BASE+file;
      });
      a.removeAttribute('src');
      a.load();
      if (!ok || !await img.decode().then(()=>true,()=>false)) bad.push(file);
    }
    return bad;
  });
  assert.deepEqual(bad,[]);
  console.log('通过',count,'首本地音频元数据和封面');

  const fixture = async mode => {
    const {identifier} = await page.evaluateOnNewDocument(mode => {
      sessionStorage.setItem('jazz-player-state-v1',JSON.stringify({idx:0,volume:17,shuffle:false}));
      Object.defineProperty(window,'MUSIC_LIST',{set(arr){
        const missing = {file:'missing.mp3'};
        this.tracks = mode==='broken' ? [missing,{file:'missing2.mp3'}]
          : mode==='skip' ? [missing,arr[0]] : arr.slice(0,1);
      },get(){return this.tracks;}});
      if (mode==='blocked') {
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          HTMLMediaElement.prototype.play = play;
          return Promise.reject(new DOMException('blocked','NotAllowedError'));
        };
      }
    },mode);
    await goto();
    await page.removeScriptToEvaluateOnNewDocument(identifier);
  };
  await fixture('single');
  await ready();
  await click('shuffle');
  await click('next');
  await ready();
  assert.equal((await state()).saved.idx,0);
  await fixture('blocked');
  assert.ok((await state()).paused);
  await page.mouse.click(3,3);
  await page.waitForFunction(()=>!document.querySelector('audio').paused);
  await fixture('skip');
  await ready();
  assert.equal((await state()).saved.idx,1);
  await fixture('broken');
  await page.waitForFunction(()=>document.querySelector('audio').error && !JSON.parse(sessionStorage.getItem('jazz-player-state-v1')).playing);
  await delay(300);
  assert.equal((await state()).saved.idx,1);
  repaired = true;
  await click('play');
  await ready();
  assert.ok(!(await state()).paused);
  assert.deepEqual(errors,[]);
  console.log('通过 单曲、异常存档、自动播放受限、坏链跳过、全失效停播');
} finally {
  await browser?.close();
  server?.kill();
  rmSync(dir, {recursive:true, force:true});
}
