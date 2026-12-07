class ReportPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('ReportPlugin', compilation => {
      compilation.hooks.processAssets.tap({
        name: 'ReportPlugin',
        stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
      }, () => {
        const assets = compilation.getAssets().map(asset => ({ name: asset.name, bytes: asset.source.size() }));
        compilation.emitAsset('build-report.json', new compiler.webpack.sources.RawSource(JSON.stringify({ assets }, null, 2)));
      });
    });
  }
}
module.exports = ReportPlugin;
