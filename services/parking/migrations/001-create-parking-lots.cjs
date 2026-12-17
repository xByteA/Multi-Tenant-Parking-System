exports.up = (pgm) => {
  pgm.createTable("parking_lots", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    operator_id: { type: "uuid", notNull: true },
    name_ar: { type: "text", notNull: true },
    name_en: { type: "text", notNull: true },
    address: { type: "text", notNull: true },
    city: { type: "text", notNull: true },
    latitude: { type: "numeric" },
    longitude: { type: "numeric" },
    status: { type: "text", notNull: true, default: "ACTIVE" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("parking_lots", "parking_lots_names_check", {
    check: "char_length(name_ar) > 0 AND char_length(name_en) > 0",
  });
  pgm.addConstraint("parking_lots", "parking_lots_coordinates_check", {
    check:
      "(latitude IS NULL AND longitude IS NULL) OR " +
      "(latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)",
  });
  pgm.addConstraint("parking_lots", "parking_lots_status_check", {
    check: "status IN ('ACTIVE', 'CLOSED')",
  });
  pgm.createIndex("parking_lots", "operator_id");
};

exports.down = (pgm) => {
  pgm.dropTable("parking_lots");
};
