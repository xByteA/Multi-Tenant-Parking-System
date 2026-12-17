exports.up = (pgm) => {
  pgm.createTable("operators", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    slug: { type: "text", notNull: true, unique: true },
    name_ar: { type: "text", notNull: true },
    name_en: { type: "text", notNull: true },
    governorate_code: {
      type: "text",
      notNull: true,
      references: "governorates(code)",
      onDelete: "RESTRICT",
    },
    contact_phone: { type: "text", notNull: true },
    brand_color: { type: "text", notNull: true, default: "#2563EB" },
    logo_url: { type: "text" },
    default_language: { type: "text", notNull: true, default: "ar" },
    max_reservation_minutes: { type: "integer", notNull: true, default: 0 },
    status: { type: "text", notNull: true, default: "ACTIVE" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("operators", "operators_slug_format", {
    check: "slug ~ '^[a-z0-9-]{3,40}$'",
  });
  pgm.addConstraint("operators", "operators_phone_format", {
    check: "contact_phone ~ '^\\+20[0-9]{10}$'",
  });
  pgm.addConstraint("operators", "operators_brand_color_format", {
    check: "brand_color ~ '^#[0-9A-Fa-f]{6}$'",
  });
  pgm.addConstraint("operators", "operators_language_check", {
    check: "default_language IN ('ar', 'en')",
  });
  pgm.addConstraint("operators", "operators_max_minutes_check", {
    check: "max_reservation_minutes >= 0",
  });
  pgm.addConstraint("operators", "operators_status_check", {
    check: "status IN ('ACTIVE', 'SUSPENDED')",
  });
};

exports.down = (pgm) => {
  pgm.dropTable("operators");
};
