exports.up = (pgm) => {
  pgm.createTable("operator_members", {
    operator_id: {
      type: "uuid",
      notNull: true,
      primaryKey: true,
      references: "operators(id)",
      onDelete: "CASCADE",
    },
    user_id: { type: "uuid", notNull: true, primaryKey: true },
    role: { type: "text", notNull: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.addConstraint("operator_members", "operator_members_role_check", {
    check: "role IN ('OWNER', 'MANAGER')",
  });
};

exports.down = (pgm) => {
  pgm.dropTable("operator_members");
};
