(() => {
'use strict';
const $ = id => document.getElementById(id);
const hepsi = q => [...document.querySelectorAll(q)];
const yaz = (id,s) => { $(id).textContent = s; };
const sayi = (n,d=0) => n.toLocaleString('tr-TR',{maximumFractionDigits:d, minimumFractionDigits:d});
const yuzde = p => '%' + sayi(p * 100,1);
const ikonlar = {
 liste:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
 ayar:'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 grafik:'M4 4v16h16M9 15v-4m5 4V5m5 10V9',
 yukle:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 indir:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 ara:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 geri:'M3 5v6h6m-6 0a9 9 0 1 1 3 8',
 makine:'m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5',
 ok:'m9 6 6 6-6 6'
};
function ikon(ad){
 return '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+ikonlar[ad]+'"/></svg>';
}
hepsi('[data-icon]').forEach(x=>x.insertAdjacentHTML('afterbegin',ikon(x.dataset.icon)));
const R = Model.rapor, ilkEsik = R.secim.esik;
let esik = ilkEsik, liste = Model.kayitlar, harici = false, filtre = 'all', azalan = true, sayfa = 1;
const sayfaBoyu = 8, anahtar = 'bakim-radari:ai4i:v1:'+R.tohum;
let yerel = new Set(), dis = new Set(), zaman;
try { yerel = new Set(JSON.parse(localStorage.getItem(anahtar)||'[]')); } catch {}
const isaretler = () => harici ? dis : yerel;
const alarm = o => o.p * 100 >= esik;
const kod = o => (harici ? 'CSV-' : '#') + String(o.id).padStart(4,'0');
function bildir(s){
 clearTimeout(zaman); yaz('mesaj',s); $('mesaj').hidden=false;
 zaman=setTimeout(()=>{$('mesaj').hidden=true;},3100);
}
function sakla(){
 if (!harici) {
   try { localStorage.setItem(anahtar,JSON.stringify([...yerel])); }
   catch { bildir('İşaretler yalnızca bu sekmede saklanabiliyor.'); }
 }
}
function aktif(grup,ozellik,deger){
 hepsi('#'+grup+' button').forEach(b=>{
   const secili=b.dataset[ozellik]===deger;
   b.classList.toggle('active',secili);
   b.setAttribute('aria-pressed',String(secili));
 });
}
function dolgu(x){ x.style.setProperty('--doluluk',((+x.value-x.min)/(x.max-x.min)*100)+'%'); }
function etiket(o){
 return isaretler().has(o.id) ? ['done','İncelendi'] : alarm(o) ? ['warn','Bekliyor'] : ['','Eşik altı'];
}
function filtreli(){
 const ara=$('ara').value.trim().replace(/^(#|CSV-)/i,''), tip=$('tipSec').value;
 return liste.filter(o=>(!tip||tip===o.tip) && kod(o).includes(ara)
   && (filtre==='all'||(filtre==='done'?isaretler().has(o.id):alarm(o)&&!isaretler().has(o.id))))
   .sort((a,b)=>(azalan?b.p-a.p:a.p-b.p)||a.id-b.id);
}
function tablo(){
 const satirlar=filtreli(), son=Math.max(1,Math.ceil(satirlar.length/sayfaBoyu));
 sayfa=Math.min(sayfa,son);
 const ilk=(sayfa-1)*sayfaBoyu;
 aktif('filtreler','filter',filtre);
 $('satirlar').innerHTML=satirlar.slice(ilk,ilk+sayfaBoyu).map(o=>{
   const [renk,durum]=etiket(o);
   return '<tr data-id="'+o.id+'"><td><button class="rowid link" aria-label="'+kod(o)+' ölçümünü aç">'+ikon('makine')+kod(o)+'</button></td><td>'+o.tip+'</td><td>'+sayi(o.devir)+'</td><td>'+sayi(o.tork,1)+'</td><td>'+o.asinma+'</td>'+
   '<td><div class="meter '+(alarm(o)?'hot':'')+'"><span class="track"><i style="width:'+(o.p*100)+'%"></i></span><strong>'+yuzde(o.p)+'</strong></div></td>'+
   '<td><span class="tag '+renk+'">'+durum+'</span></td><td>'+ikon('ok')+'</td></tr>';
 }).join('')||'<tr><td colspan="8" class="empty">Bu filtrelere uyan ölçüm yok.</td></tr>';
 yaz('sayi',satirlar.length ? (ilk+1)+'–'+Math.min(ilk+sayfaBoyu,satirlar.length)+' / '+sayi(satirlar.length)+' ölçüm' : '0 ölçüm');
 yaz('sayfa',sayfa+' / '+son);
 $('geri').disabled=sayfa<=1; $('ileri').disabled=sayfa>=son; $('indir').disabled=!satirlar.length;
 $('temizle').disabled=!isaretler().size;
 yaz('sirala','Risk skoru '+(azalan?'↓':'↑'));
 $('sirala').parentElement.setAttribute('aria-sort',azalan?'descending':'ascending');
}
function ozet(){
 const uyarilar=liste.filter(alarm), tamam=uyarilar.filter(o=>isaretler().has(o.id)).length;
 yaz('bekleyen',sayi(uyarilar.length-tamam)); yaz('alarm',sayi(uyarilar.length)); yaz('incelendi',sayi(tamam));
 $('kaynak').innerHTML=harici ? 'Yüklenen CSV · '+sayi(liste.length)+' ölçüm &nbsp; <button class="link" id="geriVeri">Test kümesine dön</button>' :
   'AI4I 2020 test kümesi · '+sayi(liste.length)+' makine ölçümü';
 if(harici) $('geriVeri').onclick=()=>degistir(Model.kayitlar,false);
 const bilgi=$('esikKutusu').querySelector('.readings');
 if(harici) bilgi.innerHTML='<span><b>'+sayi(uyarilar.length)+'</b>Alarm</span><span><b>'+sayi(liste.length-uyarilar.length)+'</b>Eşik altı</span><span>Etiket yok</span>';
 else {
   const m=Hesap.say(liste,esik);
   bilgi.innerHTML='<span><b>'+m.tp+'</b>Yakalanan</span><span><b>'+m.fp+'</b>Yanlış alarm</span><span><b>'+m.fn+'</b>Kaçırılan</span>';
 }
 tablo();
}
function degistir(veri,disMi){
 liste=veri; harici=disMi; dis=new Set(); sayfa=1; filtre='all'; azalan=true;
 $('ara').value=''; $('tipSec').value=''; ozet(); ornek('sinir'); rapor();
}
$('satirlar').onclick=e=>{
 const tr=e.target.closest('tr[data-id]');
 if(tr) { sec(liste.find(o=>o.id===+tr.dataset.id)); location.hash='sim'; }
};
$('filtreler').onclick=e=>{if(e.target.dataset.filter){filtre=e.target.dataset.filter;sayfa=1;tablo();}};
$('ara').oninput=$('tipSec').onchange=()=>{sayfa=1;tablo();};
$('geri').onclick=()=>{sayfa--;tablo();};
$('ileri').onclick=()=>{sayfa++;tablo();};
$('sirala').onclick=()=>{azalan=!azalan;sayfa=1;tablo();};
$('temizle').onclick=()=>{$('onay').returnValue='';$('onay').showModal();};
$('onay').onclose=()=>{
 if($('onay').returnValue==='sil'){isaretler().clear();sakla();ozet();simule();}
};
function indir(ad,metin){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\uFEFF',metin],{type:'text/csv;charset=utf-8'}));
 a.download=ad;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
$('indir').onclick=()=>{
 const satirlar=filtreli().map(o=>[harici?'CSV':'AI4I',o.id,o.tip,o.hava,o.islem,o.devir,o.tork,o.asinma,
  (o.p*100).toFixed(4),esik,+alarm(o),+isaretler().has(o.id),harici?'':+o.ariza].join(','));
 indir('BakimRadari-rapor.csv','kaynak,id,tip,hava_K,islem_K,devir_rpm,tork_Nm,asinma_dk,skor_yuzde,esik,alarm,incelendi,gercek_ariza\r\n'+satirlar.join('\r\n'));
};
$('yukle').onclick=()=>{yaz('dosyaHata','');$('dosya').value='';$('aktar').showModal();};
$('ornegiAl').onclick=()=>indir('ornek.csv',/*CSV*/);
$('oku').onclick=async()=>{
 try {
   const dosya=$('dosya').files[0];
   if(!dosya||dosya.size>512000) throw new Error('En fazla 500 KB büyüklüğünde bir CSV dosyası seçin.');
   const satirlar=Hesap.csv(await dosya.text()).map(o=>({...o,p:Hesap.puan(Model,o)}));
   degistir(satirlar,true); $('aktar').close(); bildir(satirlar.length+' ölçüm yerel olarak analiz edildi.');
 } catch(e) { yaz('dosyaHata',e.message); }
};

let orijinal;
$('alanlar').innerHTML=Hesap.alanlar.map(([k,ad,birim,min,max,step])=>{
 const sinir=' min="'+min+'" max="'+max+'" step="'+step+'"';
 return '<div class="field"><div class="line"><label for="n'+k+'">'+ad+'</label><div><input id="n'+k+'" type="number" required'+sinir+'><small>'+birim+'</small></div></div>'+
 '<input id="r'+k+'" type="range" aria-label="'+ad+' kaydırıcısı"'+sinir+'></div>';
}).join('');
let tip;
for(const [k] of Hesap.alanlar){
 const n=$('n'+k),r=$('r'+k);
 r.oninput=()=>{n.value=r.value;dolgu(r);simule();};
 n.oninput=()=>{if(n.validity.valid){r.value=n.value;dolgu(r);}simule();};
}
$('tipler').onclick=e=>{if(e.target.dataset.type){tip=e.target.dataset.type;simule();}};
function sec(o,ad=''){
 orijinal=o;tip=o.tip;aktif('ornekler','case',ad);
 for(const [k] of Hesap.alanlar){
   const r=$('r'+k);r.value=$('n'+k).value=o[k];dolgu(r);
 }
 yaz('simBaslik','Ölçüm '+kod(o));
 yaz('orijinal','Kaynak kayıt · '+kod(o));
 yaz('gercek','İlk skor '+yuzde(o.p)+'. '+(harici?'CSV satırında gerçek arıza etiketi yok.':'Veri setinde bu ölçüm '+(o.ariza?'arızalı':'arızasız')+' olarak etiketlenmiş.')+' İnceleme işareti kaynak kayda eklenir.');
 simule();
}
function ornek(ad){
 const hedef=ad==='yuksek'?1:ad==='dusuk'?0:esik/100;
 sec(liste.reduce((a,b)=>Math.abs(a.p-hedef)<=Math.abs(b.p-hedef)?a:b),ad);
}
$('ornekler').onclick=e=>{if(e.target.dataset.case)ornek(e.target.dataset.case);};
$('sifirla').onclick=()=>sec(orijinal);
$('don').onclick=()=>{location.hash='sira';};
$('isaretle').onclick=()=>{
 const set=isaretler(), id=orijinal.id;
 if(set.has(id))set.delete(id);else set.add(id);
 bildir(kod(orijinal)+(set.has(id)?' incelendi olarak işaretlendi.':' için işaret kaldırıldı.'));
 sakla();ozet();simule();
};
function simule(){
 aktif('tipler','type',tip);
 const o={tip};
 for(const [k] of Hesap.alanlar)o[k]=$('n'+k).valueAsNumber;
 yaz('isaretle',isaretler().has(orijinal.id)?'İnceleme işaretini kaldır':'İncelendi olarak işaretle');
 $('gaugeMark').setAttribute('transform','rotate('+(1.8*esik)+' 140 136)');
 try { Hesap.kontrol(o); yaz('simHata',''); }
 catch(e){
   yaz('simHata',e.message);['risk','fark','guc','yuk'].forEach(i=>yaz(i,'–'));
   yaz('karsilastir','');yaz('karar','Geçersiz giriş');$('karar').className='tag warn';
   $('gaugeBar').setAttribute('stroke-dasharray','0 100');return;
 }
 const p=Hesap.puan(Model,o), a=p*100>=esik, x=Hesap.ozellikler(o), degisim=(p-orijinal.p)*100;
 $('gaugeBar').setAttribute('stroke-dasharray',(p*100)+' 100');
 $('gaugeBar').style.color=a?'#e47743':'#0a927b';
 yaz('risk',yuzde(p));yaz('karar',a?'İnceleme önerisi':'Eşik altı');$('karar').className='tag'+(a?' warn':'');
 yaz('karsilastir','Eşik %'+esik+' · İlk skora göre '+(Math.abs(degisim)<.05?'fark yok':sayi(Math.abs(degisim),1)+' puan '+(degisim>0?'artış':'azalış')));
 yaz('fark',sayi(x[8],1)+' K');yaz('guc',sayi(x[9])+' W');yaz('yuk',sayi(x[10],1)+' Nm·dk');
}

for(const id of ['esikKutusu','raporEsik']){
 const kutu=$(id);
 kutu.innerHTML='<div class="line"><h2>Alarm eşiği</h2><strong></strong></div>'+
 '<p>Bu skora ulaşan ölçümler incelemeye alınır.</p><input aria-label="Alarm eşiği" type="range" min="1" max="99" step="1">'+
 '<div class="line ends"><span>Daha çok alarm</span><button class="link">Seçilen eşiğe dön (%'+ilkEsik+')</button></div>'+
 (id==='esikKutusu'?'<div class="readings"></div>':'<div class="metrics"></div><p id="f2Bilgi"></p>');
 kutu.querySelector('input').oninput=e=>esikAyarla(+e.target.value);
 kutu.querySelector('button').onclick=()=>esikAyarla(ilkEsik);
}
function esikAyarla(n){
 esik=n;sayfa=1;
 for(const kutu of hepsi('.threshold')){
   const g=kutu.querySelector('input');g.value=esik;dolgu(g);g.setAttribute('aria-valuetext','%'+n);
   kutu.querySelector('strong').textContent='%'+esik;
 }
 ozet();rapor();simule();
}
function rapor(){
 const m=Hesap.say(Model.kayitlar,esik);
 yaz('testBilgi',(harici?'Bu raporda yalnızca test kayıtları var. Bir örnek açıldığında CSV listesi kapanır. ':'')+'Bir hücreye tıklayarak örnek bir test kaydını açabilirsiniz.');
 $('matris').innerHTML=[['tp','Yakalanan arıza'],['fp','Yanlış alarm'],['fn','Kaçırılan arıza'],['tn','Doğru normal']].map(([k,ad])=>
   '<button data-key="'+k+'" '+(m[k]?'':'disabled')+'><b>'+sayi(m[k])+'</b>'+ad+'</button>').join('');
 yaz('yorum',sayi(R.test.toplam)+' test ölçümünde '+R.test.ariza+' arıza var. Eşik %'+esik+' iken '+(m.tp+m.fp)+' alarm üretiliyor. Bunların '+m.fp+' tanesi yanlış alarm.');
 $('raporEsik').querySelector('.metrics').innerHTML=[['Duyarlılık',m.duyarlilik],['Kesinlik',m.kesinlik],['F1 skoru',m.f1],['Doğruluk',m.dogruluk]].map(([ad,x])=>'<div>'+ad+'<b>'+yuzde(x)+'</b></div>').join('');
 yaz('f2Bilgi','Duyarlılık, arızaların ne kadarını bulduğumuzu gösterir. Kesinlik, alarmların ne kadarının doğru olduğunu gösterir.'+(m.tp+m.fp?'':' Alarm yoksa kesinlik sıfır gösterilir.'));
}
$('matris').onclick=e=>{
 const b=e.target.closest('button[data-key]');if(!b)return;
 const o=Model.kayitlar.find(o=>(o.ariza?(alarm(o)?'tp':'fn'):(alarm(o)?'fp':'tn'))===b.dataset.key);
 if(harici)degistir(Model.kayitlar,false);
 sec(o);location.hash='sim';
};
for(const [ad,k,renk] of [['Eğitim','egitim','#007d6c'],['Doğrulama','dogrulama','#82ccb9'],['Test','test','#34547b']]){
 const v=R[k];
 $('bolum').insertAdjacentHTML('beforeend','<i style="flex:'+v.toplam+';--c:'+renk+'"></i>');
 $('veriler').insertAdjacentHTML('beforeend','<div class="line" style="--c:'+renk+'"><span>'+ad+'</span><b>'+sayi(v.toplam)+'</b> · '+v.ariza+' arıza</div>');
}
yaz('taban','Tüm ölçümlere normal diyen bir kural bile '+yuzde(R.hepNormal)+' doğruluk alır. Ancak tek bir arızayı bile yakalayamaz. Bu nedenle kaçırılan arızalar da sayılır.');
yaz('auc','Test kümesinde ROC-AUC '+sayi(R.roc,3)+', PR-AUC '+sayi(R.pr,3)+'. Bu iki ölçü farklı eşiklerdeki sıralama kalitesini özetler.');
yaz('secim','Doğrulama kümesinde duyarlılığa ağırlık veren F2 skoru ile %'+ilkEsik+' eşiği seçildi. Bu eşiğin test F2 skoru '+sayi(R.sonuc.f2,3)+', %50 eşiğindeki skor '+sayi(R.kontrol.f2,3)+'.');
function goster(){
 const ad=['sira','sim','rapor'].includes(location.hash.slice(1))?location.hash.slice(1):'sira';
 for(const id of ['sira','sim','rapor'])$(id).hidden=id!==ad;
 hepsi('nav a').forEach(a=>{
   a.classList.toggle('active',a.hash==='#'+ad);
   if(a.hash==='#'+ad)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
 document.title=$(ad).querySelector('h1').textContent+' · Bakım Radarı';
 window.scrollTo(0,0);
}
ornek('sinir');esikAyarla(ilkEsik);goster();
window.addEventListener('hashchange',goster);
})();
