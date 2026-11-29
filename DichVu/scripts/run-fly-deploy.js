const path = require("path");
const { runGuardedFlyDeploy } = require("./lib/deploy-guard");

runGuardedFlyDeploy({
  remoteOnly: true,
  appName: "daitruongstore",
  dichVuDir: path.resolve(__dirname, ".."),
});
