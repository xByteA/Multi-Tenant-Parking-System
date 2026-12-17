exports.up = (pgm) => {
  pgm.dropConstraint("operators", "operators_phone_format");
  pgm.addConstraint("operators", "operators_phone_format", {
    check: "contact_phone = '' OR contact_phone ~ '^\\+20[0-9]{10}$'",
  });
};

exports.down = (pgm) => {
  pgm.dropConstraint("operators", "operators_phone_format");
  pgm.addConstraint("operators", "operators_phone_format", {
    check: "contact_phone ~ '^\\+20[0-9]{10}$'",
  });
};
