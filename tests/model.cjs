const assert = require('node:assert/strict');
const fs = require('node:fs');
const H = require('../web/hesap.js');
const M = JSON.parse(fs.readFileSync('artifacts/model.json','utf8'));
const R = M.rapor;
assert.equal(M.kayitlar.length,1500);
assert.equal(new Set(M.kayitlar.map(x=>x.id)).size,1500);
assert.equal(M.kayitlar.filter(x=>x.ariza).length,51);
assert.equal(M.agaclar.length,M.agirlik.length);
assert.ok(M.agaclar.length>0);
let fark = 0;
for(const o of M.kayitlar) {
  H.kontrol(o);
  const p = H.puan(M,o);
  assert.ok(Number.isFinite(p) && p>=0 && p<=1);
  fark = Math.max(fark,Math.abs(o.p-p));
  assert.ok(Math.abs(o.p-p)<1e-5,'ML.NET ile skor farklı. UDI '+o.id+' / '+o.p+' / '+p);
  assert.equal(p*100>=R.secim.esik,o.p*100>=R.secim.esik);
}
console.log('ML.NET ve JavaScript arasında 1500 tahmin doğrulandı. En büyük mutlak fark',fark);
for(const referans of [R.sonuc,R.kontrol]) {
  const m = H.say(M.kayitlar,referans.esik);
  for(const k of Object.keys(m))assert.ok(Math.abs(m[k]-referans[k])<1e-8,k);
}
assert.equal(H.say([{ariza:true,p:.5}],50).tp,1);
assert.equal(H.say([{ariza:true,p:0}],50).kesinlik,0);
const ornek=fs.readFileSync('veri/ornek.csv','utf8');
assert.equal(H.csv(ornek).length,6);
for(const hata of ['hatalı',ornek.replace('L,','X,'),ornek.replace('42.8','NaN'),
 ornek.replace('1551','15.1'),ornek.replace('298.1','500'),ornek.replace('308.6',''),
 ornek.replace('42.8','=1+1'),ornek.replace('M,','M,,')])assert.throws(()=>H.csv(hata));
console.log('Metrikler, sınır değerleri ve CSV doğrulamaları geçti.');
