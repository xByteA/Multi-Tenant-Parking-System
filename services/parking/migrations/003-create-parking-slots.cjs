exports.up = (pgm) => {
  pgm.createTable("parking_slots", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    operator_id: { type: "uuid", notNull: true },
    lot_id: {
      type: "uuid",
      notNull: true,
      references: "parking_lots(id)",
      onDelete: "CASCADE",
    },
    zone_id: {
      type: "uuid",
      notNull: true,
      references: "parking_zones(id)",
      onDelete: "CASCADE",
    },
    code: { type: "text", notNull: true },
    enabled: { type: "boolean", notNull: true, default: true },
  });
  pgm.addConstraint("parking_slots", "parking_slots_lot_code_key", {
    unique: ["lot_id", "code"],
  });
  pgm.createIndex("parking_slots", ["operator_id", "lot_id"]);
};

exports.down = (pgm) => {
  pgm.dropTable("parking_slots");
};
