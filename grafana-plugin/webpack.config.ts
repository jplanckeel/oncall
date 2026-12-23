import { Configuration, EnvironmentPlugin, RuleSetRule } from 'webpack';
import LiveReloadPlugin from 'webpack-livereload-plugin';

import grafanaConfig from './.config/webpack/webpack.config';

type Rule = RuleSetRule & { use?: any };

const cssLoader = (env) => ({
  loader: 'css-loader',
  options: {
    modules: {
      auto: true,
      localIdentName: env.development ? '[path][name]__[local]' : '[name]__[hash:base64]',
    },
  },
});

// Customise the rules of the scaffolded config in place: enable decorators (mobx) in swc and CSS modules
const customizeRules = (rules: Rule[], env) =>
  rules.map((rule) => {
    const test = String(rule.test);

    if (test === String(/\.[tj]sx?$/) && rule.use?.loader === 'swc-loader') {
      return {
        ...rule,
        use: {
          ...rule.use,
          options: {
            ...rule.use.options,
            jsc: { ...rule.use.options.jsc, parser: { ...rule.use.options.jsc.parser, decorators: true } },
          },
        },
      };
    }
    if (test === String(/\.s[ac]ss$/)) {
      return { ...rule, use: ['style-loader', cssLoader(env), 'sass-loader'] };
    }
    if (test === String(/\.css$/)) {
      return { ...rule, use: ['style-loader', cssLoader(env)] };
    }
    return rule;
  });

const config = async (env): Promise<Configuration> => {
  const baseConfig = await grafanaConfig(env);

  return {
    ...baseConfig,
    module: {
      ...baseConfig.module,
      rules: customizeRules((baseConfig.module?.rules || []) as Rule[], env),
    },
    watchOptions: {
      ...baseConfig.watchOptions,
      ignored: ['**/node_modules/', '**/dist'],
    },
    plugins: [
      ...(baseConfig.plugins?.filter((plugin) => !(plugin instanceof LiveReloadPlugin)) || []),
      ...(env.development
        ? [
            new LiveReloadPlugin({
              appendScriptTag: true,
              useSourceHash: true,
              protocol: 'http',
              hostname: 'localhost',
            }),
          ]
        : []),
      new EnvironmentPlugin({
        NODE_ENV: 'development',
        PLUGIN_ID: 'grafana-oncall-app',
      }),
    ],
  };
};

export default config;
