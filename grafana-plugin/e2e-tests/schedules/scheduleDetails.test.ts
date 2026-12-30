import { test, expect } from '../fixtures';
import { generateRandomValue } from '../utils/forms';
import { createOnCallSchedule, createRotation } from '../utils/schedule';

test(`user can see the other user's details`, async ({ adminRolePage, editorRolePage }) => {
  const { page, userName: adminUserName } = adminRolePage;
  const editorUserName = editorRolePage.userName;
  const onCallScheduleName = generateRandomValue();

  await createOnCallSchedule(page, onCallScheduleName, adminUserName);
  await createRotation(page, editorUserName, false);

  // the list of users is computed from the final schedule, which is refreshed asynchronously by a background worker
  const avatars = page.getByTestId('user-avatar-in-schedule');
  await expect(async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await expect(avatars).toHaveCount(2, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // the order of the avatars is not guaranteed: hover them in turn until the details of the editor are shown
  const editorDetails = page.getByTestId('schedule-user-details').filter({ hasText: editorUserName });
  let index = 0;
  await expect(async () => {
    await avatars.nth(index++ % 2).hover();
    await expect(editorDetails).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
});
