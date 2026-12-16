exports.up = (pgm) => {
  pgm.createTable("users", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    full_name: { type: "varchar(100)", notNull: true },
    email: { type: "text", notNull: true, unique: true },
    phone: { type: "text" },
    password_hash: { type: "text", notNull: true },
    role: {
      type: "text",
      notNull: true,
      default: "USER",
    },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });
  pgm.addConstraint("users", "users_full_name_length", {
    check: "char_length(full_name) BETWEEN 2 AND 100",
  });
  pgm.addConstraint("users", "users_phone_format", {
    check:
      "phone IS NULL OR phone ~ '^\\+20[0-9]{10}$'",
  });
  pgm.addConstraint("users", "users_role_check", {
    check: "role IN ('USER', 'PLATFORM_ADMIN')",
  });
};

exports.down = (pgm) => {
  pgm.dropTable("users");
};
