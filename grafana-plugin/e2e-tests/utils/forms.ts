import { expect, type Locator, type Page } from '@playwright/test';

import { randomInt, randomUUID } from 'crypto';

type SelectorType = 'gSelect' | 'grafanaSelect';
type SelectDropdownValueArgs = {
  page: Page;
  value: string;
  // if set, search for a dropdown that contains this text as its placeholder
  placeholderText?: string;
  // specifies which type of select dropdown we are dealing with (since we currently mix-and-match 3 different components...)
  selectType?: SelectorType;
  // if provided, use this Locator as the root of our search for the dropdown
  startingLocator?: Locator;
  // if true, when selecting the dropdown option, use an exact match, otherwise use a substring contains match
  optionExactMatch?: boolean;
};

type ClickButtonArgs = {
  page: Page;
  buttonText: string | RegExp;
  // if provided, use this Locator as the root of our search for the button
  startingLocator?: Locator;
  exact?: boolean;
};

export const fillInInput = (page: Page, selector: string, value: string) => page.fill(selector, value);

export const fillInInputByPlaceholderValue = (page: Page, placeholderValue: string, value: string) =>
  fillInInput(page, `input[placeholder*="${placeholderValue}"]`, value);

export const getInputByName = (page: Page, name: string): Locator => page.locator(`input[name="${name}"]`);

export const clickButton = async ({ page, buttonText, startingLocator, exact }: ClickButtonArgs): Promise<void> => {
  const baseLocator = startingLocator || page;
  await baseLocator.getByRole('button', { name: buttonText, disabled: false, exact }).click();
};

type OpenedSelect = { element: Locator; kind: 'combobox' | 'legacy' };

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * at a minimum must specify selectType OR placeholderText
 * if both are specified selectType takes precedence
 *
 * Supports both the Grafana `Combobox` (an `input[role="combobox"]`, which keeps its placeholder attribute even
 * when a value is selected) and the legacy react-select based `Select`/`GSelect`.
 */
const openSelect = async ({
  page,
  placeholderText,
  selectType,
  startingLocator,
}: SelectDropdownValueArgs): Promise<OpenedSelect> => {
  const root = startingLocator || page;

  const comboboxSelector = placeholderText
    ? `input[role="combobox"][placeholder*="${placeholderText}" i]`
    : 'input[role="combobox"]';

  const legacySelectors: Record<SelectorType, string> = {
    gSelect: 'div[class*="GSelect"]',
    grafanaSelect: `div[class*="grafana-select-value-container"] ${
      placeholderText ? `>> text=${placeholderText} ` : ''
    }>> ..`,
  };
  const legacySelector = legacySelectors[selectType] || `text=${placeholderText}`;

  const combobox = root.locator(comboboxSelector).first();
  const legacy = root.locator(legacySelector).first();
  await combobox.or(legacy).first().waitFor({ state: 'visible' });

  const kind = (await combobox.isVisible()) ? 'combobox' : 'legacy';
  const element = kind === 'combobox' ? combobox : legacy;
  await element.click();

  return { element, kind };
};

/**
 * notice the difference in double quotes - https://playwright.dev/docs/selectors#text-selector
 */
const textMatchSelector = (optionExactMatch: boolean, value: string): string =>
  optionExactMatch ? `text="${value}"` : `text=${value}`;

const chooseDropdownValue = async (
  { page, value, optionExactMatch = true }: SelectDropdownValueArgs,
  kind: OpenedSelect['kind']
): Promise<void> => {
  if (kind === 'combobox') {
    // options are rendered in a portal; an option's text is its label followed by its optional description
    const options = page.getByRole('option');
    const option = optionExactMatch
      ? options.filter({ has: page.getByText(value, { exact: true }) })
      : options.filter({ hasText: new RegExp(escapeRegExp(value)) });
    return option.first().click();
  }

  return page.locator(`div[id^="react-select-"][id$="-listbox"] >> ${textMatchSelector(optionExactMatch, value)}`).click();
};

export const selectDropdownValue = async (args: SelectDropdownValueArgs): Promise<Locator> => {
  const { value } = args;

  const { element, kind } = await openSelect(args);
  await element.pressSequentially(value);

  await chooseDropdownValue(args, kind);

  return element;
};

/**
 * Click an option of an already opened dropdown, whether it is a Combobox (role="option")
 * or a legacy react-select menu.
 */
export const clickDropdownOption = async (page: Page, text: string, exact = true): Promise<void> => {
  const comboboxOption = page.getByRole('option').filter({ has: page.getByText(text, { exact }) });
  const legacyOption = page.getByLabel('Select options menu').getByText(text, { exact });
  await comboboxOption.or(legacyOption).first().click();
};

/**
 * The "Search or filter results..." dropdown of the table pages lists the available filters, and also the typed text
 * described as "Search". Pick the option explicitly: pressing Enter right after typing can select the wrong one, as the
 * list is refreshed asynchronously.
 */
const pickInRemoteFilters = async (page: Page, text: string, optionText: RegExp): Promise<void> => {
  await page.getByPlaceholder('Search or filter results...').click();
  await page.keyboard.insertText(text);
  await page.getByRole('option').filter({ hasText: optionText }).click();
};

export const searchInRemoteFilters = (page: Page, text: string): Promise<void> =>
  pickInRemoteFilters(page, text, new RegExp(`^${escapeRegExp(text)}\\s*Search$`));

export const addRemoteFilter = (page: Page, filterName: string): Promise<void> =>
  pickInRemoteFilters(page, filterName, new RegExp(`^${escapeRegExp(filterName)}$`));

/**
 * Set the time of a Grafana TimeOfDayPicker, which is a Combobox
 */
export const setTimeOfDay = async (page: Page, picker: Locator, time: string): Promise<void> => {
  const input = picker.getByRole('combobox');
  await input.click();
  await input.fill(time);
  await clickDropdownOption(page, time);
  await expect(input).toHaveValue(time);
};

export const generateRandomValue = (): string => randomUUID();

export const generateRandomValidLabel = (length = 10) => {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let result = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = randomInt(0, characters.length);
    result += characters[randomIndex];
  }
  return result;
};

export const openDropdown = async ({ page, text }: { page: Page; text: string | RegExp }) =>
  page.locator('div').filter({ hasText: text }).nth(1).click();
