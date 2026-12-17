const governorates = [
  ["EG-ALX", "Alexandria", "الإسكندرية"],
  ["EG-ASN", "Aswan", "أسوان"],
  ["EG-AST", "Asyut", "أسيوط"],
  ["EG-BA", "Red Sea", "البحر الأحمر"],
  ["EG-BH", "Beheira", "البحيرة"],
  ["EG-BNS", "Beni Suef", "بني سويف"],
  ["EG-C", "Cairo", "القاهرة"],
  ["EG-DK", "Dakahlia", "الدقهلية"],
  ["EG-DT", "Damietta", "دمياط"],
  ["EG-FYM", "Faiyum", "الفيوم"],
  ["EG-GH", "Gharbia", "الغربية"],
  ["EG-GZ", "Giza", "الجيزة"],
  ["EG-IS", "Ismailia", "الإسماعيلية"],
  ["EG-JS", "South Sinai", "جنوب سيناء"],
  ["EG-KB", "Qalyubia", "القليوبية"],
  ["EG-KFS", "Kafr El-Sheikh", "كفر الشيخ"],
  ["EG-KN", "Qena", "قنا"],
  ["EG-LX", "Luxor", "الأقصر"],
  ["EG-MN", "Minya", "المنيا"],
  ["EG-MNF", "Monufia", "المنوفية"],
  ["EG-MT", "Matrouh", "مطروح"],
  ["EG-PTR", "Port Said", "بورسعيد"],
  ["EG-SHG", "Sohag", "سوهاج"],
  ["EG-SHR", "Sharqia", "الشرقية"],
  ["EG-SIN", "North Sinai", "شمال سيناء"],
  ["EG-SUZ", "Suez", "السويس"],
  ["EG-WAD", "New Valley", "الوادي الجديد"],
];

exports.up = (pgm) => {
  pgm.createTable("governorates", {
    code: { type: "text", primaryKey: true },
    name_en: { type: "text", notNull: true },
    name_ar: { type: "text", notNull: true },
  });
  for (const [code, nameEn, nameAr] of governorates) {
    pgm.sql(
      `INSERT INTO governorates (code, name_en, name_ar)
       VALUES (${quoteSql(code)}, ${quoteSql(nameEn)}, ${quoteSql(nameAr)})`,
    );
  }
};

exports.down = (pgm) => {
  pgm.dropTable("governorates");
};

function quoteSql(value) {
  return `'${value.replaceAll("'", "''")}'`;
}
