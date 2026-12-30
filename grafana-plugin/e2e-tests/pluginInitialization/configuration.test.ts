import { test, expect } from '../fixtures';
import { PLUGIN_CONFIG } from '../utils/constants';
import { goToGrafanaPage } from '../utils/navigation';

test.describe('Plugin configuration', () => {
  test('Admin user can see currently applied URL', async ({ adminRolePage: { page } }) => {
    await goToGrafanaPage(page, PLUGIN_CONFIG);

    // the input is filled asynchronously, once the plugin settings are fetched
    await expect(page.getByTestId('oncall-api-url-input')).toHaveValue('http://oncall-dev-engine:8080');
  });

  test('Admin user can see error when invalid OnCall API URL is entered and plugin is reconnected', async ({
    adminRolePage: { page },
  }) => {
    await goToGrafanaPage(page, PLUGIN_CONFIG);
    await page.waitForLoadState('networkidle');
    const urlInput = page.getByTestId('oncall-api-url-input');
    // the input is filled asynchronously, once the plugin settings are fetched
    await expect(urlInput).not.toHaveValue('');
    const correctURLAppliedByDefault = await urlInput.inputValue();

    // show client-side validation errors
    await urlInput.fill('');
    await page.getByText('URL is required').waitFor();
    await urlInput.fill('invalid-url-format:8080');
    await page.getByText('URL is invalid').waitFor();

    // apply back correct url and verify plugin connected again
    await urlInput.fill(correctURLAppliedByDefault);
    await page.waitForTimeout(500);
    await page.getByTestId('connect-plugin').click();
    await page.waitForLoadState('networkidle');
    await page.getByText('Plugin is connected').waitFor();
  });
});
