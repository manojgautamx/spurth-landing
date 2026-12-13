const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

// Standalone build of the marketing page only — no app, no API, no auth.
// react-native-web renders the same components the main app's web build does,
// so the page looks identical; everything else the app needs is left out.
module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    target: 'web',
    entry: path.resolve(__dirname, 'src/index.js'),
    output: {
      path: path.resolve(__dirname, 'web-build'),
      filename: 'bundle.js',
      // Absolute, so the same index.html works when served for any path
      // (the host falls unknown URLs back to it — see the deploy workflow).
      publicPath: '/',
      clean: true,
    },
    resolve: {
      extensions: ['.web.js', '.js', '.jsx'],
      mainFields: ['browser', 'main', 'module'],
      exportsFields: [],
      alias: {
        'react-native$': 'react-native-web',
        'react-native-linear-gradient': path.resolve(__dirname, 'src/shims/linearGradient.web.js'),
      },
      fallback: { crypto: false, stream: false },
    },
    module: {
      rules: [
        { test: /\.m?js$/, resolve: { fullySpecified: false } },
        {
          test: /\.(js|jsx)$/,
          type: 'javascript/auto',
          exclude: /node_modules[\/](?!(react-native-vector-icons|react-native-svg)[\/])/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                ['@babel/preset-env', { modules: 'commonjs' }],
                ['@babel/preset-react', { runtime: 'automatic' }],
                '@babel/preset-flow',
              ],
            },
          },
        },
        { test: /\.(png|jpe?g|gif|svg)$/, type: 'asset/resource' },
        {
          test: /\.(ttf|otf|woff|woff2)$/,
          type: 'asset/resource',
          generator: { filename: 'fonts/[name][ext]' },
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({ template: path.resolve(__dirname, 'src/index.html') }),
      new (require('webpack').DefinePlugin)({ __DEV__: JSON.stringify(!isProduction) }),
      new (require('webpack').ProvidePlugin)({ process: 'process/browser' }),
    ],
    devServer: {
      port: 3000,
      historyApiFallback: true,
      static: [{ directory: path.resolve(__dirname, 'public'), publicPath: '/' }],
      client: { overlay: { warnings: false, errors: true } },
    },
  };
};
