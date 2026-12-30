import { Page, expect } from '@playwright/test';

import { goToGrafanaPage } from './navigation';

export const setTimezoneInProfile = async (page: Page, timezone: string) => {
  await goToGrafanaPage(page, '/profile');
  // the form is rendered again, which closes the opened dropdown, once the current preferences are loaded
  await page.waitForLoadState('networkidle');
  await expect(page.getByLabel('Time zone picker')).toBeVisible();

  await page.getByLabel('Time zone picker').click();
  // options are grouped by continent and labelled by city, but can be searched by their full name
  await page.keyboard.insertText(timezone);
  await page
    .getByLabel('Select options menu')
    .getByText(timezone.split('/').pop(), { exact: true })
    .click();
  await page.getByTestId('data-testid-shared-prefs-save').click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000); // wait for reload
};
