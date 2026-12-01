module.exports = {
  extends: "./vendor/house-style/.dependency-cruiser.cjs",
  forbidden: [
    {
      name: "no-circular",
      severity: "warn",
    },
  ],
  options: { tsConfig: { fileName: "tsconfig.app.json" } },
};
