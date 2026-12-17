exports.up = (pgm) => {
  pgm.createTable("parking_zones", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    operator_id: { type: "uuid", notNull: true },
    lot_id: {
      type: "uuid",
      notNull: true,
      references: "parking_lots(id)",
      onDelete: "CASCADE",
    },
    code: { type: "text", notNull: true },
  });
  pgm.addConstraint("parking_zones", "parking_zones_lot_code_key", {
    unique: ["lot_id", "code"],
  });
  pgm.addConstraint("parking_zones", "parking_zones_code_format", {
    check: "code ~ '^[A-Z0-9]{1,10}$'",
  });
};

exports.down = (pgm) => {
  pgm.dropTable("parking_zones");
};
