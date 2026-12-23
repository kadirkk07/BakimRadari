# Bakım Radarı

**Sistem Analizi ve Tasarımı · ML.NET ile makine arızası sınıflandırma ve bakım önceliği**

Bir vardiya sonunda önünüzde 1.500 ölçüm olsa önce hangisine bakardınız? Bu projede bakım ekibinin böyle bir listeyi nasıl daraltabileceğini araştırdım. Model, sıcaklık, devir, tork ve takım aşınması gibi bilgileri birlikte değerlendiriyor. İnceleme sırasını belirleyen eşiği değiştirdiğinizde hem yakalanan arızaları hem de oluşan yanlış alarmları görebiliyorsunuz.

**[Projeyi ZIP olarak indir](https://github.com/kadirkk07/BakimRadari/archive/refs/heads/main.zip)**  ·  [Sistem analizi ve akış diyagramları](docs/Sistem-Analizi.md)  ·  [Test sonuçları](docs/sonuclar.json)

![Bakım sırası, alarm eşiği ve skora göre sıralanmış makine ölçümleri](docs/panel.png)

## Nasıl açılır?

1. Yukarıdaki ZIP bağlantısından projeyi indirin. Windows'ta indirilen dosyaya sağ tıklayıp **Tümünü ayıkla** seçeneğini kullanın.
2. Çıkan `BakimRadari-main` klasöründe **BakimRadari.html** dosyasına çift tıklayın. Güncel bir tarayıcı yeterli. Hazır uygulama çevrimdışı çalışır.
3. İlk ekranda bir ölçüm numarasına tıklayın. Simülatörde torku değiştirin. İlk skor ile yeni skor arasındaki farkı gördükten sonra **İlk değerlere dön** düğmesine basın.

GitHub'ın dosya görünümü HTML kaynak kodunu gösterir. Uygulamayı denemek için bilgisayarınıza indirdiğiniz ana klasördeki dosyayı açın. `web/index.html` ise derleme sırasında doldurulan şablondur.

## Bir dakikada deneyin

- **Bakım sırası** ekranında ilk kaydı açın ve **İncelendi olarak işaretle** düğmesine basın. Listeye dönünce bekleyen sayısı bir azalır. İnceleme işareti, modelin tahminini veya test sonucunu değiştirmez.
- **Model raporu** ekranında **Kaçırılan arıza** hücresine tıklayın. Veri setinde arızalı olduğu halde modelin eşik altında bıraktığı bir örneği inceleyin. Rapor ekranına dönüp eşiği düşürün. Kaç arızanın daha yakalandığını ve bunun kaç ek alarma yol açtığını karşılaştırın.
- **CSV yükle** ile [örnek dosyayı](veri/ornek.csv) açın. Altı ölçümden yalnızca L tipini seçip **Raporu indir** düğmesine basın. İndirilen dosyada iki ölçüm bulacaksınız. Kendi CSV'nizde gerçek arıza bilgisi bulunmadığı için bu kayıtlar modelin başarı ölçümüne katılmaz.

| Bir ölçümün skorunu değiştirin | Modelin doğru ve hatalı kararlarını inceleyin |
|---|---|
| ![Ölçüm simülatörü](docs/simulator.png) | ![Model raporu ve hata matrisi](docs/rapor.png) |

## ML.NET bu projede ne yapıyor?

Vizede araştırdığım ML.NET'i bu kez bir **ikili sınıflandırma** problemi üzerinde kullandım. Hedef, bir sensör kaydında arıza etiketi olup olmadığını tahmin etmek. [UCI AI4I 2020](https://doi.org/10.24432/C5HS5C) veri setindeki 10.000 sentetik ölçümün 339'unda arıza var. Arızalar az olduğu için modelin başarısını değerlendirirken sadece doğruluğa bakmak yanıltıcı olabiliyor.

1. [Veri.cs](src/Veri.cs) dosyasında kayıtları okuyup kontrol ediyorum. Ürün tipi, hava ve işlem sıcaklığı, dönüş hızı, tork ve aşınmayı alıyorum. Kimlikleri ve arıza türünü doğrudan söyleyen sütunları dışarıda bırakıyorum.
2. Ürün tipini üç sayısal göstergeye dönüştürüyorum. Sıcaklık farkı, mekanik güç ve tork ile aşınmanın çarpımını ekleyince modelin kullandığı 11 özellik oluşuyor.
3. [Program.cs](src/Program.cs) içinde sınıf oranlarını koruyarak ayırdığım 7.000 kayıtla ML.NET FastTree modelini eğitiyorum. Modelin öğrendiği karar ağaçlarını ve kalibrasyon değerlerini HTML dosyasına ekliyorum. Modeli ayrıca `artifacts/model.zip` olarak kaydedip yeniden yüklüyorum.
4. [Degerlendirme.cs](src/Degerlendirme.cs) içinde 1.500 doğrulama kaydında farklı eşikleri karşılaştırıyorum. Bir arızayı kaçırmaya daha fazla ağırlık veren F2 ölçüsüne göre eşiği seçiyorum. Geriye kalan 1.500 test kaydını en son kullanıyorum.

[Tarayıcıdaki hesaplama](web/hesap.js) C# ile eğitilen modelin ağaçlarını izler. Ekrandaki skorlar elle tanımlanmış tork ve sıcaklık kurallarından gelmez. [Eşdeğerlik testi](tests/model.cjs) tarayıcı hesaplamasını ML.NET tahminleriyle her test satırı için karşılaştırır.

## Sonuçlar

Doğrulama kümesinde seçilen eşik **%32** oldu. Testte 51 arızanın **45'i yakalandı, 6'sı kaçırıldı**. Üretilen 61 alarmın 16'sı yanlış alarmdı.

| Testteki karar | Gerçekte arızalı | Gerçekte normal |
|---|---:|---:|
| Alarm verildi | 45 | 16 |
| Eşik altında kaldı | 6 | 1.433 |

| Yöntem | Doğruluk | Duyarlılık | Kesinlik | F1 |
|---|---:|---:|---:|---:|
| Her kaydı normal say | %96,60 | %0 | — | 0 |
| FastTree · %50 eşik | %98,67 | %88,24 | %76,27 | 0,818 |
| FastTree · doğrulamada seçilen %32 eşik | %98,53 | %88,24 | %73,77 | 0,804 |

Bu deneyde dikkatimi çeken sonuç, doğrulamada seçilen eşiğin testte %50 eşiğinden iki fazla yanlış alarm vermesi oldu. İki eşik de aynı sayıda arızayı yakaladı. Test sonuçlarını gördükten sonra eşiği değiştirmedim. Böylece seçim aşamasıyla değerlendirme aşamasını ayrı tuttum.

**Kapsam** · Skor, o ölçümün arıza sınıfına ait olduğuna dair model tahminidir. Örneğin %80 skor, makinenin gelecek hafta %80 olasılıkla bozulacağı anlamına gelmez. Sentetik veriden elde edilen bu sonuçlar gerçek bir tesiste doğrulanmadı. Proje eğitim amaçlı bir karar destek örneğidir.

## Kaynak koddan yeniden çalıştırma

Hazır paneli açmak için bu adım gerekmez. Modeli yeniden eğitmek için [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) kurulu bir bilgisayarda proje ana klasöründe şu komutu çalıştırabilirsiniz.

```sh
dotnet run --project src -c Release
```

İlk derlemede NuGet paketleri için internet gerekir. Ham CSV depoda bulunur. Dosya eksikse program UCI'dan indirir. Çalıştırma sonunda HTML, [deney raporu](docs/sonuclar.json), `artifacts/model.zip` ve `artifacts/model.json` üretilir. Visual Studio ile incelemek için [BakimRadari.sln](BakimRadari.sln) çözümünü açabilirsiniz.

### Testler

[GitHub Actions](https://github.com/kadirkk07/BakimRadari/actions/workflows/kontrol.yml) her kod değişikliğinde modeli tekrar eğitir, ML.NET ile tarayıcı sonuçlarını karşılaştırır ve Chromium'da masaüstü ile mobil arayüzü internet kapalıyken sınar. Yalnızca başarılı testlerden sonra ana daldaki HTML, ekran görüntüleri ve ölçüm raporu yenilenir.

Testleri yerelde tekrarlamak için model eğitiminden sonra Node.js 22 ile aşağıdaki komutları çalıştırabilirsiniz.

```sh
node tests/model.cjs
npm install --no-save playwright@1.55.1
npx playwright install chromium
node tests/panel.cjs
```

## Kaynaklar

- [AI4I 2020 Predictive Maintenance Dataset](https://doi.org/10.24432/C5HS5C), UCI Machine Learning Repository, 2020. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Kaynak dosya ve dönüşümler](veri/README.md)
- [Microsoft Learn · FastTreeBinaryTrainer](https://learn.microsoft.com/en-us/dotnet/api/microsoft.ml.trainers.fasttree.fasttreebinarytrainer) ve [ikili sınıflandırma metrikleri](https://learn.microsoft.com/en-us/dotnet/machine-learning/resources/metrics)
