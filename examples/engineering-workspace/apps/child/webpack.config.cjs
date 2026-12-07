const path = require('node:path')
module.exports = {
  mode: 'production',
  entry: './src/main.js',
  output: { path: path.resolve(__dirname, 'dist'), filename: 'child.js', library: { name: 'engineeringChild', type: 'umd' }, globalObject: 'window', publicPath: 'auto', clean: true },
  optimization: { splitChunks: false, runtimeChunk: false },
  devtool: 'source-map',
}
