// https://docs.expo.dev/guides/monorepos/
//
// apps/mobile lives inside the ExamPilot monorepo, and lib/core/* re-exports
// pure logic straight from the audited web app's src/ (see lib/core/README.md).
// Metro only watches/resolves inside its project root by default, so widen it
// to the whole repo and let it fall back to the repo-root node_modules too.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
// Never let Metro resolve a package from the web app's own node_modules for a
// name that also exists in the mobile app's — mobile's copy must win.
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
