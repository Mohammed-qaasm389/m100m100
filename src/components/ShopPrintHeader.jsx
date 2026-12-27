// ترويسة موحّدة للطباعة تُستخدم في الفاتورة وسند الصرف والتقرير
export const EN_NAME = "Al-Jameel Company";
export const EN_ADDRESS = [
  "Shuwaikh - Al Zeina Street",
  "Next to Zeinat Al Rajeeb",
];

const AR_ADDRESS = ["الشويخ - شارع الزينة", "بجانب زينة الرجيب"];

const PHONES = [
  { ar: "الرقم الأول", en: "Phone 1", number: "55488776" }, // الرئيسي
  { ar: "الرقم الثاني", en: "Phone 2", number: "67744323" },
];
const SERVICES = [
  // البداية (على اليمين)
  "تبديل الزيوت",
  "فحص كمبيوتر",
  "تصليح بريك",

  // النص
  "حساسات الإطارات",
  "تصفية عامة",
  "ميزان",

  // الأخير (على اليسار)
  "بنشر",
  "مكيفات",
  "هيئة",
];

export default function ShopPrintHeader({ settings, image }) {
  const logoUrl = image || settings?.logo_url;
  // غيّره إلى أخضر الفاتورة

  return (
    <header className="font-bold">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* عربي */}
        <div dir="rtl" className="space-y-1 text-right">
          <h1 className="text-lg">{settings?.shop_name || "شركة الجميل"}</h1>
          {AR_ADDRESS.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {PHONES.map((p) => (
            <p key={p.number}>
              {p.ar} : <bdi dir="ltr">{p.number}</bdi>
            </p>
          ))}
        </div>

        {/* الشعار */}
        <div className="flex justify-center">
          {logoUrl && (
            <img
              src={logoUrl}
              alt="شعار المحل"
              className={
                image
                  ? "h-auto w-[160px] object-contain sm:w-[240px] print:w-[240px]"
                  : "h-36 w-36 rounded-full border border-gray-300 object-cover"
              }
            />
          )}
        </div>

        {/* English */}
        <div dir="ltr" className="space-y-1 text-left">
          <p className="text-lg">{EN_NAME}</p>
          {EN_ADDRESS.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {PHONES.map((p) => (
            <p key={p.number}>
              {p.en} : {p.number}
            </p>
          ))}
        </div>
      </div>

      {/* الخدمات */}
      <ul
        dir="rtl"
        className="mt-4 grid grid-cols-3 gap-y-1 rounded-lg border border-black px-3 py-2 text-center">
        {SERVICES.map((service) => (
          <li key={service}>♦ {service}</li>
        ))}
      </ul>
    </header>
  );
}
