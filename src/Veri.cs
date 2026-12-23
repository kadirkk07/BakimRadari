using System.Globalization;
using System.IO.Compression;
using System.Text;
using Microsoft.ML.Data;

namespace BakimRadari;

public sealed record Olcum(int Id, string Tip, double Hava, double Islem, int Devir,
                          double Tork, int Asinma, bool Ariza)
{
    // Sıra web/hesap.js ile ortak. Kimlik ve arıza türü sütunları modele girmez.
    public Girdi Donustur() => new()
    {
        Label = Ariza,
        Features =
        [
            Tip == "L" ? 1f : 0f, Tip == "M" ? 1f : 0f, Tip == "H" ? 1f : 0f,
            (float)Hava, (float)Islem, Devir, (float)Tork, Asinma,
            (float)(Islem - Hava),
            (float)(Tork * Devir * (2 * Math.PI / 60)),
            (float)(Tork * Asinma)
        ]
    };
}

public sealed class Girdi
{
    [VectorType(11)] public float[] Features { get; set; } = [];
    public bool Label { get; set; }
}

public sealed class Cikti
{
    public float Probability { get; set; }
    public float Score { get; set; }
}

public static class Veri
{
    const string Adres = "https://archive.ics.uci.edu/static/public/601/ai4i+2020+predictive+maintenance+dataset.zip";
    const string Yol = "veri/ai4i2020.csv";

    public static async Task<Olcum[]> Getir()
    {
        if (File.Exists(Yol)) return Oku(await File.ReadAllBytesAsync(Yol));
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(45) };
        byte[] paket = await http.GetByteArrayAsync(Adres);
        if (paket is [(byte)'P', (byte)'K', ..])
        {
            using var zip = new ZipArchive(new MemoryStream(paket), ZipArchiveMode.Read);
            using var dosya = zip.Entries.Single(x => x.Name == "ai4i2020.csv").Open();
            using var tampon = new MemoryStream();
            await dosya.CopyToAsync(tampon);
            paket = tampon.ToArray();
        }
        var satirlar = Oku(paket);
        Directory.CreateDirectory("veri");
        await File.WriteAllBytesAsync(Yol, paket);
        return satirlar;
    }

    // Kaynak CSV sabit şemalıdır. Kullanıcıdan gelen ayrı altı sütunlu CSV'yi web katmanı okur.
    static Olcum[] Oku(byte[] csv)
    {
        var satirlar = Encoding.UTF8.GetString(csv).TrimStart('\uFEFF')
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        const string baslik = "UDI,Product ID,Type,Air temperature [K],Process temperature [K],Rotational speed [rpm],Torque [Nm],Tool wear [min],Machine failure,TWF,HDF,PWF,OSF,RNF";
        if (satirlar.Length != 10001 || satirlar[0] != baslik)
            throw new InvalidDataException("AI4I dosya başlığı veya satır sayısı beklenenden farklı.");
        var sonuc = new List<Olcum>();
        foreach (var satir in satirlar.Skip(1))
        {
            var s = satir.Split(',');
            if (s.Length != 14 || s[2] is not ("L" or "M" or "H") || s[8] is not ("0" or "1"))
                throw new InvalidDataException($"Satır {sonuc.Count + 2} hatalı.");
            int Tam(int i) => int.Parse(s[i], CultureInfo.InvariantCulture);
            double Ondalik(int i) => double.Parse(s[i], NumberStyles.Float, CultureInfo.InvariantCulture);
            var o = new Olcum(Tam(0), s[2], Ondalik(3), Ondalik(4), Tam(5), Ondalik(6), Tam(7), s[8] == "1");
            if (o.Id != sonuc.Count + 1 || !o.Donustur().Features.All(float.IsFinite)
                || o.Hava <= 0 || o.Islem <= 0 || o.Devir <= 0 || o.Tork < 0 || o.Asinma < 0)
                throw new InvalidDataException($"Ölçüm geçersiz. UDI {o.Id}");
            sonuc.Add(o);
        }
        if (sonuc.Count(x => x.Ariza) != 339) throw new InvalidDataException("Etiket dağılımı değişmiş.");
        return sonuc.ToArray();
    }

    public static (Olcum[] Egitim, Olcum[] Dogrulama, Olcum[] Test) Ayir(Olcum[] veri, int tohum)
    {
        var rastgele = new Random(tohum);
        List<Olcum> egitim = [], dogrulama = [], test = [];
        foreach (var grup in veri.GroupBy(x => x.Ariza))
        {
            var dizi = grup.ToArray();
            rastgele.Shuffle(dizi);
            int egitimSon = (int)Math.Round(dizi.Length * .70);
            int dogrulamaSon = (int)Math.Round(dizi.Length * .85);
            egitim.AddRange(dizi[..egitimSon]);
            dogrulama.AddRange(dizi[egitimSon..dogrulamaSon]);
            test.AddRange(dizi[dogrulamaSon..]);
        }
        Olcum[] Karistir(List<Olcum> grup)
        {
            var dizi = grup.ToArray();
            rastgele.Shuffle(dizi);
            return dizi;
        }
        if (egitim.Concat(dogrulama).Concat(test).Select(x => x.Id).Distinct().Count() != veri.Length)
            throw new InvalidOperationException("Kümelerin kimlikleri ayrık olmalı.");
        return (Karistir(egitim), Karistir(dogrulama), Karistir(test));
    }
}
