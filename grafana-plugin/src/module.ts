import { ComponentClass } from 'react';

import { AppPlugin, PluginExtensionPoints } from '@grafana/data';
import { getIsIrmPluginPresent, IRM_TAB } from 'helpers/consts';

import { MobileAppConnectionWrapper } from 'containers/MobileAppConnection/MobileAppConnection';
import { PluginConfigPage } from 'containers/PluginConfigPage/PluginConfigPage';
import { GrafanaPluginRootPage } from 'plugin/GrafanaPluginRootPage';

import { OnCallPluginConfigPageProps, OnCallPluginMetaJSONData } from './app-types';

const plugin = new AppPlugin<OnCallPluginMetaJSONData>().setRootPage(GrafanaPluginRootPage).addConfigPage({
  title: 'Configuration',
  icon: 'cog',
  body: PluginConfigPage as unknown as ComponentClass<OnCallPluginConfigPageProps, unknown>,
  id: 'configuration',
});

// Add the IRM settings tab to the user profile, unless the IRM plugin (which provides its own) is installed
if (!getIsIrmPluginPresent()) {
  plugin.addComponent({
    title: IRM_TAB,
    description: 'IRM settings',
    component: MobileAppConnectionWrapper,
    targets: [PluginExtensionPoints.UserProfileTab],
  });
}

export { plugin };
