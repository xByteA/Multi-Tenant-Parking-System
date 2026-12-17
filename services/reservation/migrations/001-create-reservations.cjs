exports.up = (pgm) => {
  pgm.createTable("reservations", {
    id: { type: "uuid", primaryKey: true, default: pgm.func("gen_random_uuid()") },
    operator_id: { type: "uuid", notNull: true },
    lot_id: { type: "uuid", notNull: true },
    slot_id: { type: "uuid", notNull: true },
    slot_code: { type: "text", notNull: true },
    user_id: { type: "uuid", notNull: true },
    vehicle_plate: { type: "text" },
    reserved_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
    expires_at: { type: "timestamptz" },
    released_at: { type: "timestamptz" },
    release_reason: { type: "text" },
  });
  pgm.addConstraint("reservations", "reservations_vehicle_plate_length", {
    check: "vehicle_plate IS NULL OR char_length(vehicle_plate) <= 20",
  });
  pgm.addConstraint("reservations", "reservations_release_reason_check", {
    check: "release_reason IS NULL OR release_reason IN ('USER', 'EXPIRED')",
  });
  pgm.addConstraint("reservations", "reservations_release_after_reserve", {
    check: "released_at IS NULL OR released_at >= reserved_at",
  });
  pgm.createIndex(
    "reservations",
    "slot_id",
    {
      name: "uq_active_reservation_per_slot",
      unique: true,
      where: "released_at IS NULL",
    },
  );
  pgm.createIndex(
    "reservations",
    ["operator_id", "user_id"],
    {
      name: "uq_active_reservation_per_user_operator",
      unique: true,
      where: "released_at IS NULL",
    },
  );
  pgm.createIndex(
    "reservations",
    ["operator_id", "lot_id"],
    {
      name: "idx_reservations_lot_active",
      where: "released_at IS NULL",
    },
  );
  pgm.createIndex(
    "reservations",
    ["user_id", "reserved_at"],
    {
      name: "idx_reservations_user_reserved_at",
    },
  );
};

exports.down = (pgm) => {
  pgm.dropTable("reservations");
};
