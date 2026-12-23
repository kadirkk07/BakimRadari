/* Tarayıcı ve Node aynı kodu kullanır. Hiçbir ağ isteği gerekmez. */
const Hesap = (() => {
  const alanlar = [
    ['hava', 'Hava sıcaklığı', 'K', 295, 305, .1],
    ['islem', 'İşlem sıcaklığı', 'K', 305, 315, .1],
    ['devir', 'Dönüş hızı', 'rpm', 1100, 2900, 1],
    ['tork', 'Tork', 'Nm', 0, 80, .1],
    ['asinma', 'Takım aşınması', 'dk', 0, 260, 1]
  ];

  function ozellikler(o) {
    return [+(o.tip === 'L'), +(o.tip === 'M'), +(o.tip === 'H'),
      o.hava, o.islem, o.devir, o.tork, o.asinma, o.islem - o.hava,
      o.tork * o.devir * (2 * Math.PI / 60), o.tork * o.asinma].map(Math.fround);
  }

  function puan(model, o) {
    const x = ozellikler(o);
    let skor = model.bias;
    for (let i = 0; i < model.agaclar.length; i++) {
      const a = model.agaclar[i];
      let dal = 0;
      // ML.NET negatif yaprak adreslerini bit düzeyinde tersleyerek saklar.
      while (dal >= 0) dal = x[a.f[dal]] <= Math.fround(a.v[dal]) ? a.l[dal] : a.r[dal];
      skor += model.agirlik[i] * a.y[~dal];
    }
    return Math.fround(1 / (1 + Math.exp(model.slope * Math.fround(skor) + model.offset)));
  }

  function say(kayitlar, esik) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const o of kayitlar) {
      const alarm = o.p * 100 >= esik;
      if (o.ariza) { if (alarm) tp++; else fn++; }
      else { if (alarm) fp++; else tn++; }
    }
    const bol = (a,b) => b === 0 ? 0 : a / b;
    return { tp, fp, fn, tn, kesinlik:bol(tp,tp+fp), duyarlilik:bol(tp,tp+fn),
      dogruluk:bol(tp+tn,kayitlar.length), f1:bol(2*tp,2*tp+fp+fn), f2:bol(5*tp,5*tp+fp+4*fn) };
  }

  function kontrol(o) {
    if (!['L','M','H'].includes(o.tip)) throw new Error('Tip L, M veya H olmalı.');
    for (const [key, ad, birim, min, max, adim] of alanlar) {
      const n = o[key];
      if (!Number.isFinite(n) || n < min || n > max || Math.abs(n/adim - Math.round(n/adim)) > 1e-6)
        throw new Error(ad+' için '+min+'–'+max+' '+birim+' aralığında '+(adim===1?'tam sayı':'en çok bir ondalık basamak')+' kullanın.');
    }
    if (o.islem <= o.hava) throw new Error('İşlem sıcaklığı hava sıcaklığından yüksek olmalı.');
  }

  function csv(metin) {
    const satirlar = metin.trim().split(/\r?\n/);
    if (satirlar.shift().trim().toLowerCase() !== 'tip,hava,islem,devir,tork,asinma')
      throw new Error('Sütun başlıkları örnek CSV ile aynı sırada olmalı. Ayırıcı olarak virgül kullanın.');
    if (!satirlar.length || satirlar.length > 2000) throw new Error('1 ile 2.000 ölçüm yükleyebilirsiniz.');
    return satirlar.map((s, i) => {
      try {
        const hucre = s.split(',').map(h => h.trim());
        if (hucre.length !== 6 || hucre.slice(1).some(h => !/^\d+(\.\d+)?$/.test(h)))
          throw new Error('Altı alan girin. Sayılarda ondalık için nokta kullanın.');
        const [hava,islem,devir,tork,asinma] = hucre.slice(1).map(Number);
        const o = {id:i+1, tip:hucre[0].toUpperCase(), hava,islem,devir,tork,asinma};
        kontrol(o);
        return o;
      } catch (e) { throw new Error('Satır '+(i+2)+' · '+e.message); }
    });
  }
  return {alanlar, ozellikler, puan, say, kontrol, csv};
})();
if (typeof module !== 'undefined') module.exports = Hesap;
