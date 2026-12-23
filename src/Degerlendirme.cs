namespace BakimRadari;

public sealed record Karar(int Esik, int TP, int FP, int FN, int TN)
{
    static double Oran(int a, int b) => b == 0 ? 0 : (double)a / b;
    public double Kesinlik => Oran(TP, TP + FP);
    public double Duyarlilik => Oran(TP, TP + FN);
    public double Dogruluk => Oran(TP + TN, TP + TN + FP + FN);
    public double F1 => Oran(2 * TP, 2 * TP + FN + FP);
    public double F2 => Oran(5 * TP, 5 * TP + 4 * FN + FP);

    public static Karar Olc(Olcum[] kayitlar, Cikti[] tahminler, int esik)
    {
        if (kayitlar.Length != tahminler.Length || esik is < 1 or > 99)
            throw new ArgumentException("Ölçüm, tahmin veya eşik geçersiz.");
        int tp = 0, fp = 0, fn = 0, tn = 0;
        for (int i = 0; i < kayitlar.Length; i++)
        {
            bool alarm = (double)tahminler[i].Probability * 100 >= esik;
            if (kayitlar[i].Ariza) { if (alarm) tp++; else fn++; }
            else { if (alarm) fp++; else tn++; }
        }
        return new Karar(esik, tp, fp, fn, tn);
    }

    // Eşit F2 durumunda önce daha az yanlış alarmı, sonra daha yüksek eşiği tercih et.
    public static Karar Sec(Olcum[] kayitlar, Cikti[] tahminler) =>
        Enumerable.Range(1, 99).Select(e => Olc(kayitlar, tahminler, e))
            .OrderByDescending(k => k.F2).ThenBy(k => k.FP).ThenByDescending(k => k.Esik).First();
}
