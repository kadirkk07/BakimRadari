using System.Globalization;
using System.Text.Json;
using BakimRadari;
using Microsoft.ML;
using Microsoft.ML.Trainers.FastTree;

CultureInfo.CurrentCulture = CultureInfo.InvariantCulture;
// IDE ile terminalin farklı çalışma dizinlerinde aynı kaynakları bul.
var kok = new DirectoryInfo(AppContext.BaseDirectory);
while (kok != null && !File.Exists(Path.Combine(kok.FullName, "src", "BakimRadari.csproj")))
    kok = kok.Parent;
if (kok != null) Directory.SetCurrentDirectory(kok.FullName);
else if (!File.Exists("src/BakimRadari.csproj"))
    throw new InvalidOperationException("Komutu proje ana dizininden çalıştırın.");

const int tohum = 42;
var ml = new MLContext(seed: tohum);
IDataView Tablo(IEnumerable<Olcum> x) => ml.Data.LoadFromEnumerable(x.Select(o => o.Donustur()));
Cikti[] Tahmin(ITransformer model, IDataView tablo) =>
    ml.Data.CreateEnumerable<Cikti>(model.Transform(tablo), reuseRowObject: false).ToArray();

var veri = await Veri.Getir();
var (egitim, dogrulama, test) = Veri.Ayir(veri, tohum);
var egitimTablosu = Tablo(egitim);
var algoritma = ml.BinaryClassification.Trainers.FastTree(new FastTreeBinaryTrainer.Options
{
    LabelColumnName = nameof(Girdi.Label),
    FeatureColumnName = nameof(Girdi.Features),
    NumberOfLeaves = 12,
    NumberOfTrees = 100,
    MinimumExampleCountPerLeaf = 10,
    LearningRate = 0.1,
    NumberOfThreads = 1,
    Seed = tohum
});
var model = algoritma.Fit(egitimTablosu);
var secim = Karar.Sec(dogrulama, Tahmin(model, Tablo(dogrulama)));

// Seçilen eşik artık sabit. Test satırları burada ilk kez puanlanıyor.
Directory.CreateDirectory("artifacts");
Directory.CreateDirectory("docs");
ml.Model.Save(model, egitimTablosu.Schema, "artifacts/model.zip");
var yuklenen = ml.Model.Load("artifacts/model.zip", out _);
var testTablosu = Tablo(test);
var cikti = Tahmin(yuklenen, testTablosu);
if (cikti.Length != test.Length || cikti.Any(x => !float.IsFinite(x.Probability) || x.Probability is < 0 or > 1)
    || !cikti.Select(x => x.Probability).SequenceEqual(Tahmin(model, testTablosu).Select(x => x.Probability)))
    throw new InvalidDataException("Kaydedilen modelin tahminleri doğrulanamadı.");
var metrik = ml.BinaryClassification.Evaluate(yuklenen.Transform(testTablosu));
var sonuc = Karar.Olc(test, cikti, secim.Esik);
var kontrol = Karar.Olc(test, cikti, 50);
object Ozet(Olcum[] dizi) => new { toplam = dizi.Length, ariza = dizi.Count(x => x.Ariza) };
var rapor = new
{
    tohum, egitim = Ozet(egitim), dogrulama = Ozet(dogrulama), test = Ozet(test),
    secim, sonuc, kontrol,
    roc = metrik.AreaUnderRocCurve, pr = metrik.AreaUnderPrecisionRecallCurve,
    hepNormal = (double)test.Count(x => !x.Ariza) / test.Length
};
var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);
var duzenli = JsonSerializer.Serialize(rapor, new JsonSerializerOptions(json) { WriteIndented = true });
Console.WriteLine(duzenli);
File.WriteAllText("docs/sonuclar.json", duzenli + "\n");

// Sadece sayısal dallar kullanılıyor. Modelin karar ağaçlarını ve kalibrasyonunu
// aynen aktarıp tarayıcı tahminlerini bağımsız olarak ML.NET ile karşılaştırıyoruz.
var orman = model.Model.SubModel.TrainedTreeEnsemble;
var kalibrasyon = model.Model.Calibrator;
var agaclar = orman.Trees.Select(t =>
{
    if (t.CategoricalSplitFlags.Any(x => x)) throw new NotSupportedException("Kategorik dal bulundu.");
    return new
    {
        f = t.NumericalSplitFeatureIndexes.ToArray(), v = t.NumericalSplitThresholds.ToArray(),
        l = t.LeftChild.ToArray(), r = t.RightChild.ToArray(), y = t.LeafValues.ToArray()
    };
}).ToArray();
var paket = new
{
    rapor, agaclar, agirlik = orman.TreeWeights.ToArray(), orman.Bias, kalibrasyon.Slope, kalibrasyon.Offset,
    kayitlar = test.Select((o, i) => new { o.Id, o.Tip, o.Hava, o.Islem, o.Devir, o.Tork, o.Asinma,
                                         o.Ariza, p = (double)cikti[i].Probability })
};
var veriJson = JsonSerializer.Serialize(paket, json);
File.WriteAllText("artifacts/model.json", veriJson);

if (File.Exists("web/index.html"))
{
    var html = File.ReadAllText("web/index.html")
        .Replace("/*STYLE*/", File.ReadAllText("web/stil.css"))
        .Replace("/*MODEL*/", veriJson)
        .Replace("/*ENGINE*/", File.ReadAllText("web/hesap.js"))
        .Replace("/*APP*/", File.ReadAllText("web/panel.js"))
        .Replace("/*CSV*/", JsonSerializer.Serialize(File.ReadAllText("veri/ornek.csv")));
    File.WriteAllText("BakimRadari.html", html);
    Console.WriteLine("Çevrimdışı uygulama hazır. BakimRadari.html");
}
