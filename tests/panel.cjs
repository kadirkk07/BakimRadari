const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const model = JSON.parse(fs.readFileSync('artifacts/model.json','utf8'));

(async()=>{
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:1040},locale:'tr-TR',offline:true});
  const p=await ctx.newPage(), hatalar=[];
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>hatalar.push(e.message));
  p.on('console',m=>{if(m.type()==='error')hatalar.push(m.text());});
  await p.goto(pathToFileURL('BakimRadari.html').href);
  const metin=id=>p.locator('#'+id).innerText();
  const cek=ad=>p.screenshot({path:'docs/'+ad+'.png',fullPage:true});
  const sigiyor=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Yatay taşma');
  await p.waitForSelector('#satirlar tr[data-id]');
  assert.equal(await p.locator('#satirlar tr').count(),8);
  assert.equal(await metin('bekleyen'),String(model.rapor.sonuc.tp+model.rapor.sonuc.fp));
  await sigiyor();await cek('panel');
  await p.click('#ileri');assert.match(await metin('sayfa'),/^2 /);await p.click('#geri');
  await p.fill('#ara','999999');assert.ok(await p.isDisabled('#indir'));await p.fill('#ara','');
  await p.click('#satirlar button >> nth=0');
  await p.waitForSelector('#sim');
  await p.click('[data-case=yuksek]');
  await cek('simulator');
  const once=await metin('risk');
  await p.click('[data-case=dusuk]');assert.notEqual(once,await metin('risk'));
  await p.fill('#ntork','90');assert.equal(await metin('risk'),'–');
  await p.click('#sifirla');assert.notEqual(await metin('risk'),'–');
  await p.click('[data-case=yuksek]');await p.click('#isaretle');await p.click('#don');
  await p.click('[data-filter=done]');assert.equal(await p.locator('#satirlar tr[data-id]').count(),1);
  await p.click('#temizle');await p.click('#onay button[value=sil]');await p.waitForSelector('.empty');
  await p.click('nav a[href="#rapor"]');
  await p.waitForSelector('#matris button');
  await p.waitForSelector('#mesaj',{state:'hidden'});
  await cek('rapor');
  await p.locator('#raporEsik input').press('End');
  assert.equal(await p.locator('#esikKutusu input').inputValue(),'99');
  await p.click('#raporEsik .link');assert.equal(await p.locator('#esikKutusu input').inputValue(),String(model.rapor.secim.esik));
  await p.click('#matris button[data-key=tp]');await p.waitForSelector('#sim');await p.click('#don');
  await p.click('#yukle');
  await p.setInputFiles('#dosya',{name:'hata.csv',mimeType:'text/csv',buffer:Buffer.from('yanlis')});
  await p.click('#oku');await p.waitForSelector('#dosyaHata');assert.match(await metin('dosyaHata'),/başlık/);
  await p.setInputFiles('#dosya','veri/ornek.csv');await p.click('#oku');await p.waitForSelector('#geriVeri');
  assert.equal(await p.locator('#satirlar tr').count(),6);
  await p.selectOption('#tipSec','L');assert.equal(await p.locator('#satirlar tr').count(),2);
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#indir')]);
  assert.equal(fs.readFileSync(await download.path(),'utf8').trim().split('\n').length,3);
  await p.click('#geriVeri');
  await p.setViewportSize({width:390,height:844});
  for(const ad of ['sira','sim','rapor']){
   await p.click('nav a[href="#'+ad+'"]');await p.waitForSelector('#'+ad);await sigiyor();
  }
  assert.deepEqual(hatalar,[]);
  console.log('Çevrimdışı masaüstü ve mobil panel, CSV, simülatör ve rapor doğrulandı.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
