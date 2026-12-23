# Bakım Radarı için sistem analizi ve tasarımı

## 1. Problem ve kapsam

Bir atölyede vardiya sonunda çok sayıda sensör satırı biriktiğini düşünelim. Bakım sorumlusu bütün ölçümleri aynı anda inceleyemiyor. Bir tabloda hangi değerlerin yüksek olduğunu görebiliyor ama devir, sıcaklık farkı ve torkun birlikte nasıl değiştiğini her satırda değerlendirmesi zor. Bu uygulamanın yanıt aradığı soru, **hangi ölçüme önce bakılmalı?**

Çıktı, ölçüm anındaki arıza etiketiyle ilişkili bir model skoru ve inceleme sırasıdır. UDI satır kimliğidir. Aynı makinenin düzenli zaman aralıklarında izlediğimiz bir geçmişi yok. Bu nedenle kalan ömür, belirli bir sürede arıza olasılığı veya parçanın değişim tarihi hesaplanmıyor. Sistem bir makineyi otomatik olarak durduramaz.

### Kullanıcılar

| Rol | Karar | Kullandığı bölüm |
|---|---|---|
| Bakım sorumlusu | Bu vardiyada hangi kayıtları inceleyelim? | Bakım sırası, filtreler, CSV raporu |
| Teknik personel | Tork farklı ölçülse modelin skoru değişir mi? | Ölçüm simülatörü |
| Analist | Daha düşük eşik kaç ek yanlış alarm getiriyor? | Model raporu ve hata örnekleri |

Bunlar tasarım aşamasında tanımlanan kullanım rolleridir. Uygulama tek kişinin tarayıcısında çalışır. Kullanıcı hesabı ve yetki yönetimi kapsam dışındadır.

## 2. İki ayrı veri akışı

```mermaid
flowchart TD
    A["UCI AI4I ölçümleri"] --> B["Şema ve etiket kontrolü"]
    B --> C["Sınıf oranını koruyarak ayır"]
    C --> D["7.000 eğitim"]
    C --> E["1.500 doğrulama"]
    C --> F["1.500 test"]
    D --> G["ML.NET FastTree"]
    G --> H["F2 ile eşik seçimi"]
    E --> H
    H --> I["Sabit eşikle değerlendirme"]
    F --> I
    G --> J["Ağaçlar ve kalibrasyon"]
    I --> K["Çevrimdışı HTML"]
    J --> K
```

Eğitim tamamlandıktan sonra kullanıcı, etiketli test kümesinden bir kayıt seçebilir veya kendi altı sütunlu CSV dosyasını açabilir. Uygulama bu dosyadaki ölçümleri mevcut ağaçlarla puanlar. Kullanıcının yüklediği satırlar modeli eğitmez, test raporuna da eklenmez.

```mermaid
flowchart TD
    A["CSV seç"] --> B{"Başlık ve tüm satırlar geçerli mi?"}
    B -- Hayır --> C["Hata yerini göster ve mevcut listeyi koru"]
    C --> A
    B -- Evet --> D["Özellikleri hesapla ve skor üret"]
    D --> E["Skora göre sırala"]
    E --> F["Orijinal kaydı aç"]
    F --> G["Senaryoyu değiştir ve karşılaştır"]
    G --> H["Kaynağı incelendi olarak işaretle"]
    H --> I["Filtrelenmiş listeyi indir"]
```

## 3. Verinin anlamı

| CSV alanı | Birim veya değer | Kontrol |
|---|---|---|
| tip | L, M veya H | Ürün sınıfı, üç göstergeye açılır |
| hava | Kelvin | 295–305, bir ondalık basamağa kadar |
| islem | Kelvin | 305–315, hava sıcaklığından yüksek |
| devir | rpm | 1.100–2.900, tam sayı |
| tork | Nm | 0–80, bir ondalık basamağa kadar |
| asinma | dakika | 0–260, tam sayı |

Bunlar örnek veri çevresinde seçilmiş giriş sınırlarıdır. Bir motorun güvenli çalışma aralığını tanımlamazlar. CSV için UTF-8, virgülle ayrılmış yalın sayılar, ondalık için nokta gerekir. Dosya en fazla 500 KB ve 2.000 veri satırı içerebilir. Alıntılı metin alanları desteklenmez.

Eğitim verisinde **Machine failure** hedef sütunudur. UDI ve Product ID ayırt edici kimliklerdir. TWF, HDF, PWF, OSF ve RNF arıza türlerini gösterir. Bu yedi sütun tahminde kullanılmaz. Özellikle arıza türünü girdiye eklemek, modelin sonuç bilgisini önceden görmesine yol açardı.

Altı girişten 11 sayısal özellik elde edilir. Üç ürün tipi göstergesine beş ölçüm eklenir. İşlem sıcaklığından hava sıcaklığı çıkarılır, mekanik güç için tork × devir × 2π / 60 ve son olarak tork × aşınma hesaplanır. Örneğin 1.500 rpm ve 40 Nm için mekanik güç yaklaşık 6.283 W olur.

| Veri nesnesi | Anahtar | Yaşam süresi |
|---|---|---|
| Test ölçümü | UDI | HTML içindeki sabit kopya |
| İnceleme işareti | Test kümesi ve UDI | Tarayıcı izin veriyorsa yerel depolama, aksi halde sekme |
| İçe aktarılan ölçüm | CSV satır numarası | Liste değiştirilene veya sayfa yenilenene kadar |
| Senaryo | Seçili ölçümün alan kopyası | Başka kayıt seçilene veya sıfırlanana kadar |
| Rapor | Filtre sonucundaki satırlar | Kullanıcının indirdiği CSV |

## 4. Karar kuralları

- Ham skor × 100 eşik değerine eşit veya büyükse alarm oluşur. Ekranda görünen yuvarlama karar hesabına girmez.
- Bekleyen sayı, alarm verilen ve henüz incelenmemiş satır sayısıdır. İnceleme işareti alarmı ve gerçek etiketi değiştirmez.
- Eşikteki değişiklik aynı skorları yeniden sınıflandırır. Test verisi üzerinde elle yapılan eşik denemeleri keşif amaçlıdır. Bunlar doğrulamada seçilen değeri dosyada değiştirmez.
- Simülatör kaynak kaydı korur. Torkla birlikte hesaplanan güç de değişir. Bir senaryoda skorun düşmesi, o ayarın makineye uygulanması için bir gerekçe değildir.
- İndirilen raporda yalnızca açık filtreye uyan satırlar bulunur. Liste birkaç sayfaysa bütün eşleşmeler dışa aktarılır.

## 5. Modeli nasıl değerlendirdim?

Kayıtlar, arızalı ve arızasız gruplar kendi içlerinde karıştırıldıktan sonra ayrılır. Rastgelelik tohumu 42'dir. 7.000 satırla tek iş parçacığında 100 ağaç eğitilir. Ağaç başına en fazla 12 yaprak, yaprak başına en az 10 örnek ve 0,1 öğrenme oranı kullanılır.

Doğrulama kümesinde %1 ile %99 arasındaki tam sayı eşikleri denerim. Kaçan arızalara daha fazla ağırlık vermek için **F2 = 5TP / (5TP + 4FN + FP)** kullanırım. Eşitlikte önce daha az yanlış alarm, ardından yüksek eşik tercih edilir. Bu ağırlık senaryo için bir tasarım kararıdır. İşletmeden alınmış maliyet hesabına dayanmaz.

| Ölçü | Hangi soruya cevap verir? |
|---|---|
| Kesinlik · TP / (TP + FP) | Alarm verilenlerin kaçında arıza vardı? |
| Duyarlılık · TP / (TP + FN) | Gerçek arızaların kaçını yakaladık? |
| F1 · 2TP / (2TP + FP + FN) | Kesinlik ile duyarlılığın harmonik ortalaması nedir? |
| Doğruluk · (TP + TN) / toplam | Tüm kararların ne kadarı doğru? |

TP yakalanan arıza, FP yanlış alarm, FN kaçırılan arıza, TN doğru normal kaydıdır. Payda sıfırsa ilgili gösterge sıfır olarak görüntülenir. [Ölçüm raporu](sonuclar.json) doğrulamada seçilen eşiği ve sabit %50 eşiğini ayrı ayrı içerir.

## 6. Kabul senaryoları

| No. | İşlem | Beklenen sonuç |
|---|---|---|
| 1 | İnternet kapalıyken HTML dosyasını aç | Test ölçümleri ve skorlar görüntülenir |
| 2 | Kaydı incele, ardından işareti geri al | Bekleyen sayısı önce azalır, sonra eski değerine döner |
| 3 | Geçersiz tork gir ve ilk değerlere dön | Hata gösterilir, sıfırlamada önceki skor geri gelir |
| 4 | Rapor eşiğini değiştir | Matris toplamı 1.500 kalır, ekrandaki iki eşik birlikte güncellenir |
| 5 | Hatalı CSV yükle | Anlaşılır hata verilir, açık liste korunur |
| 6 | Örnek CSV yükle ve L tipi seç | Altı satırın ikisi görünür, dosyaya iki veri satırı yazılır |
| 7 | Modeli diske kaydet ve tekrar yükle | Aynı test kayıtları için skorlar korunur |
| 8 | JavaScript ve ML.NET çıktılarını karşılaştır | 1.500 skorda mutlak fark 0,00001'in altında ve seçili eşikte kararlar aynı |

[Model testleri](../tests/model.cjs) ile [tarayıcı testleri](../tests/panel.cjs) GitHub Actions üzerinden çalışır. Uygulama harici kütüphane veya yazı tipi indirmeden açılır. CSV içeriğini sunucuya ileten bir API yoktur.

## 7. Sınırlamalar ve bir sonraki adım

Veriler sentetik ve ayrım rastgele. Yakın koşullardaki kayıtlar farklı kümelere düşebilir. Bu sonuçları yeni bir fabrikanın başarı oranı olarak yorumlayamayız. Sonraki çalışmada makine kimliği, zaman damgası, bakım kaydı ve gerçek maliyetlerle makine veya tarih bazlı bağımsız bir sınama kurmak gerekir. Böyle bir veri olmadan gelecek hafta için arıza tahmini yapmak yanıltıcı olur.
