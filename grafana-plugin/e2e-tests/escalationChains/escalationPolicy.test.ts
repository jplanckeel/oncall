import { expect, test } from '../fixtures';
import { createEscalationChain, EscalationStep } from '../utils/escalationChain';
import { generateRandomValue, setTimeOfDay } from '../utils/forms';

test('escalation policy does not go back to "Default" after adding users to notify', async ({ adminRolePage }) => {
  const { page, userName } = adminRolePage;
  const escalationChainName = generateRandomValue();

  // create important escalation step + add user to notif
  await createEscalationChain(page, escalationChainName, EscalationStep.NotifyUsers, userName, true);

  // reload and check if important is still selected
  await page.reload();
  await expect(page.getByTestId('escalation-step-importance')).toHaveValue('Important');
});

test('from_time and to_time for "Continue escalation if current UTC time is in range" escalation step type can be properly updated', async ({
  adminRolePage,
}) => {
  const FROM_TIME = '10:30';
  const TO_TIME = '10:35';

  const { page } = adminRolePage;
  const escalationChainName = generateRandomValue();

  // create escalation step w/ Continue escalation if current UTC time is in policy step
  await createEscalationChain(page, escalationChainName, EscalationStep.ContinueEscalationIfCurrentUTCTimeIsIn);

  const fromTimePicker = page.getByTestId('time-range-from');
  const toTimePicker = page.getByTestId('time-range-to');

  // update from and to time values
  const waitForSave = (field: 'from_time' | 'to_time', time: string) =>
    page.waitForResponse((response) => {
      const request = response.request();
      return (
        request.method() === 'PUT' &&
        request.url().includes('/escalation_policies/') &&
        request.postDataJSON()[field] === `${time}:00`
      );
    });
  await Promise.all([waitForSave('from_time', FROM_TIME), setTimeOfDay(page, fromTimePicker, FROM_TIME)]);
  await Promise.all([waitForSave('to_time', TO_TIME), setTimeOfDay(page, toTimePicker, TO_TIME)]);

  // reload and check that these values have been persisted
  await page.reload();
  await page.waitForLoadState('networkidle');

  await expect(fromTimePicker.getByRole('combobox')).toHaveValue(FROM_TIME);
  await expect(toTimePicker.getByRole('combobox')).toHaveValue(TO_TIME);
});
