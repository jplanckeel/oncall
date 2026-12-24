import { test, expect } from '../fixtures';
import { MOSCOW_TIMEZONE } from '../utils/constants';
import { clickButton, generateRandomValue, setTimeOfDay } from '../utils/forms';
import { setTimezoneInProfile } from '../utils/grafanaProfile';
import { createOnCallSchedule } from '../utils/schedule';

test('Fills in Rotation time and  reacts to timezone change', async ({ adminRolePage }) => {
  const { page, userName } = adminRolePage;

  await setTimezoneInProfile(page, MOSCOW_TIMEZONE); // UTC+3

  const onCallScheduleName = generateRandomValue();
  await createOnCallSchedule(page, onCallScheduleName, userName, false);

  await clickButton({ page, buttonText: 'Add rotation' });
  // enable Rotation End
  await page.getByTestId('rotation-end').getByRole('switch').press('Space');

  const startEl = page.getByTestId('rotation-start');
  await setTimeOfDay(page, startEl.getByTestId('date-time-picker'), '02:00');

  const endEl = page.getByTestId('rotation-end');
  await setTimeOfDay(page, endEl.getByTestId('date-time-picker'), '12:00');

  await page.getByRole('dialog').click(); // clear focus

  await page.getByTestId('timezone-select').getByRole('combobox').click();
  await page.getByRole('option').getByText('GMT', { exact: true }).click();

  // expect times to go back by -3
  await expect(startEl.getByTestId('date-time-picker').getByRole('combobox')).toHaveValue('23:00');
  await expect(endEl.getByTestId('date-time-picker').getByRole('combobox')).toHaveValue('09:00');
});
