import { expect, test, type Locator, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function projectedTargetPoint(map: Locator) {
  const box = await map.boundingBox();
  if (!box) {
    throw new Error('Map has no visible bounding box.');
  }

  await expect(map).toHaveAttribute('data-target-screen-x', /\d/);
  await expect(map).toHaveAttribute('data-target-screen-y', /\d/);
  const attributes = await map.evaluate((element) => {
    const target = element as unknown as { getAttribute(name: string): string | null };
    return {
      x: Number(target.getAttribute('data-target-screen-x')),
      y: Number(target.getAttribute('data-target-screen-y')),
    };
  });

  return {
    x: box.x + attributes.x,
    y: box.y + attributes.y,
  };
}

async function targetScreenPosition(map: Locator) {
  await expect(map).toHaveAttribute('data-target-screen-x', /\d/);
  await expect(map).toHaveAttribute('data-target-screen-y', /\d/);
  return map.evaluate((element) => {
    const target = element as unknown as { getAttribute(name: string): string | null };
    return {
      x: Number(target.getAttribute('data-target-screen-x')),
      y: Number(target.getAttribute('data-target-screen-y')),
    };
  });
}

async function waitForMap(page: Page) {
  const map = page.getByTestId('country-map');
  await expect(map.locator('canvas')).toBeVisible();
  await expect(map).toHaveAttribute('data-world-copies', 'true');
  await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 20_000 });
  await expect(map).toHaveAttribute('data-representative-point-targets', '258');
  await page.waitForTimeout(350);
  return map;
}

async function openSetup(page: Page, { clearSavedGame = true } = {}) {
  await page.addInitScript(() => {
    const browserWindow = globalThis as unknown as { __GEOGRAPHY_APP_E2E_SEED__?: string };
    browserWindow.__GEOGRAPHY_APP_E2E_SEED__ = 'stable-e2e';
  });
  await page.goto('/');
  if (clearSavedGame) {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  }
  await expect(page.getByTestId('game-setup')).toBeVisible();
  await expect(page.getByTestId('playable-pool')).toHaveValue('countries');
  await expect(page.getByTestId('playable-pool')).toContainText('Countries (194)');
  await expect(page.getByTestId('playable-pool')).toContainText('Countries + dependencies (237)');
  await expect(page.getByTestId('playable-pool')).toContainText('All (258)');
  await expect(page.getByTestId('series-size')).toHaveValue('all');
  await expect(page.getByTestId('series-size')).toContainText('All eligible (194)');
  await expect(page.getByTestId('eligible-question-count')).toContainText('194 eligible questions');
  await expect(page.getByRole('checkbox', { name: 'Show centroid markers' })).toBeChecked();
}

async function startNumberGame(page: Page, size = '10') {
  await openSetup(page);
  await page.getByTestId('series-size').selectOption(size);
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByTestId('game-bar')).toBeVisible();
  return waitForMap(page);
}

async function expectAccessibleCorrectFeedback(page: Page) {
  await expect(page.getByTestId('feedback-panel')).toContainText('Correct');
  await expect(page.getByTestId('feedback-panel')).toHaveClass(/game-bar__feedback--correct/);
  await expect(page.getByTestId('accessible-feedback')).toContainText('Correct');
}

async function expectCommittedFeedback(page: Page) {
  await expect(
    page.locator('[data-testid="feedback-panel"], [data-testid="accessible-feedback"]').first(),
  ).toContainText(/Correct|Incorrect/);
}

async function expectNewTargetFocus(map: Locator, previousTargetId: string | null, previousFocusKey: string | null) {
  await expect.poll(async () => await map.getAttribute('data-target-cue-id')).not.toBe(previousTargetId);
  const nextTargetId = await map.getAttribute('data-target-cue-id');
  expect(nextTargetId).toBeTruthy();
  await expect(map).toHaveAttribute('data-focused-target-id', nextTargetId ?? '');
  await expect.poll(async () => await map.getAttribute('data-focus-request-key')).not.toBe(previousFocusKey);
  await expect(map).toHaveAttribute('data-target-cue-visible', 'true');
  await expect(map).toHaveAttribute('data-highlight-tone', 'target');
}

async function chooseWrongFlagOption(page: Page, map: Locator) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await expect(page.getByTestId('flag-choice-feedback')).toHaveCount(0);
    const targetId = await map.getAttribute('data-target-cue-id');
    const focusKey = await map.getAttribute('data-focus-request-key');
    await page.locator('.flag-choice').first().click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expectCommittedFeedback(page);
    const feedbackText = await page.getByTestId('feedback-panel').textContent();
    if (feedbackText?.includes('Incorrect')) {
      return { targetId, focusKey };
    }
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByTestId('feedback-panel')).toHaveCount(0);
  }
  throw new Error('Could not produce a deterministic wrong flag answer within six questions.');
}

async function clickOpenAtlantic(page: Page, map: Locator) {
  const box = await map.boundingBox();
  if (!box) throw new Error('Map has no visible bounding box.');
  await expect(map).toHaveAttribute('data-ocean-screen-x', /\d/);
  await expect(map).toHaveAttribute('data-ocean-screen-y', /\d/);
  const point = await map.evaluate((element) => {
    const target = element as unknown as { getAttribute(name: string): string | null };
    return {
      x: Number(target.getAttribute('data-ocean-screen-x')),
      y: Number(target.getAttribute('data-ocean-screen-y')),
    };
  });
  await page.mouse.click(box.x + point.x, box.y + point.y);
}

test('selects, validates, and advances manually while preserving map feedback', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  const geoJsonRequests: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('.geojson') && !url.search) {
      geoJsonRequests.push(request.url());
    }
  });
  page.on('response', (response) => {
    if (!response.ok() && response.status() !== 304) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  const map = await startNumberGame(page);
  const geoJsonRequestsAfterMapReady = geoJsonRequests.length;
  await expect(page.getByTestId('prompt-label')).toHaveText('Find this country or territory');
  await expect(page.getByTestId('action-status')).toHaveText('Click the country on the map');
  await expect(page.getByText('Select a location')).toHaveCount(0);
  await expect(page.getByTestId('target-icon')).toBeVisible();
  await expect(page.getByTestId('target-icon')).toHaveAttribute('alt', '');
  await expect(page.getByTestId('target-icon')).toHaveAttribute('aria-hidden', 'true');
  const firstTarget = await page.getByTestId('country-prompt').textContent();
  expect(firstTarget).toBeTruthy();

  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);

  await expect(page.getByTestId('selected-country')).toHaveCount(0);
  await expect(page.locator('.map-selection-label')).toHaveCount(0);
  await expect(page.getByTestId('feedback-panel')).toHaveCount(0);
  await expect(page.getByTestId('score')).toHaveText('0');
  await expect(page.locator('.map-selection-marker')).toBeVisible();
  await expect(map).toHaveAttribute('data-highlighted-selected-id', /.+/);
  await expect(page.getByRole('button', { name: 'Check answer' })).toBeEnabled();

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('action-status')).toContainText('Checking…');
  await expectAccessibleCorrectFeedback(page);
  await expect(page.getByTestId('accessible-feedback')).not.toContainText(`You selected ${firstTarget}`);
  await expect(page.getByTestId('score')).toHaveText('1');
  await expect(map).not.toHaveAttribute('data-highlighted-target-id');
  await page.waitForTimeout(1_800);
  await expect(page.getByTestId('country-prompt')).toHaveText(firstTarget ?? '');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('action-status')).toContainText('Loading…');
  await expect(page.getByTestId('country-prompt')).not.toHaveText(firstTarget ?? '');
  const secondTarget = await page.getByTestId('country-prompt').textContent();
  expect(secondTarget).toBeTruthy();
  expect(secondTarget).not.toBe(firstTarget);
  await expect(page.locator('.map-selection-marker')).toHaveCount(0);
  await expect(map).toHaveAttribute('data-world-copies', 'true');

  const hoverPoint = await projectedTargetPoint(map);
  await page.mouse.move(hoverPoint.x, hoverPoint.y);
  await expect(page.locator('.map-selection-label')).toHaveCount(0);
  await expect(page.locator('.map-correct-target-label')).toHaveCount(0);
  await expect(map).not.toHaveAttribute('data-selection-label');
  await expect(map).not.toHaveAttribute('data-correct-target-label-visible');

  const beforeZoom = await targetScreenPosition(map);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect
    .poll(async () => JSON.stringify(await targetScreenPosition(map)))
    .not.toBe(JSON.stringify(beforeZoom));

  const afterZoom = await targetScreenPosition(map);
  const canvas = map.locator('canvas');
  const canvasBox = await canvas.boundingBox();
  if (!canvasBox) throw new Error('Map canvas has no visible bounding box.');
  await page.mouse.move(canvasBox.x + canvasBox.width * 0.65, canvasBox.y + canvasBox.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + canvasBox.width * 0.55, canvasBox.y + canvasBox.height * 0.45, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(async () => JSON.stringify(await targetScreenPosition(map)))
    .not.toBe(JSON.stringify(afterZoom));

  await clickOpenAtlantic(page, map);
  await expect(page.getByTestId('selected-country')).toHaveCount(0);
  await expect(page.locator('.map-selection-label')).toHaveCount(0);
  await expect(page.getByTestId('feedback-panel')).toHaveCount(0);
  await expect(page.locator('.map-selection-marker')).toBeVisible();

  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('feedback-panel')).toContainText('Incorrect');
  await expect(page.getByTestId('feedback-panel')).not.toContainText(`Correct answer: ${secondTarget}`);
  await expect(page.locator('.map-selection-label')).toContainText('km away');
  await expect(map).toHaveAttribute('data-world-copies', 'false');
  await expect(map).toHaveAttribute('data-highlighted-target-id', /.+/);
  await expect(map).toHaveAttribute('data-correct-target-visible', 'true');
  await expect(map).toHaveAttribute('data-correct-target-label-visible', 'true');
  await expect(map).toHaveAttribute('data-connector-visible', 'true');
  await expect(page.locator('.map-selection-marker')).toBeVisible();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('country-prompt')).not.toHaveText(secondTarget ?? '');
  await expect(map).not.toHaveAttribute('data-highlighted-target-id');
  await expect(map).not.toHaveAttribute('data-connector-visible');
  await expect(map).toHaveAttribute('data-world-copies', 'true');
  await expect(map.locator('canvas')).toHaveCount(1);
  expect(geoJsonRequestsAfterMapReady).toBeGreaterThan(0);
  expect(geoJsonRequests).toHaveLength(geoJsonRequestsAfterMapReady);
  expect(failedResponses).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('renders prompt flags from local assets for each pool without external flag requests', async ({ page }) => {
  const externalFlagRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    const isLocalDevRequest = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
    const looksLikeFlagRequest =
      !isLocalDevRequest &&
      /flag|flagcdn|cdn|twemoji|lipis|npmjs|github/i.test(url.href);
    if (looksLikeFlagRequest) {
      externalFlagRequests.push(url.href);
    }
  });

  for (const poolId of ['countries', 'countries_dependencies', 'all'] as const) {
    await openSetup(page);
    await page.getByTestId('playable-pool').selectOption(poolId);
    await page.getByTestId('series-size').selectOption('10');
    await page.getByRole('button', { name: 'Start game' }).click();
    await waitForMap(page);

    const targetIcon = page.getByTestId('target-icon');
    await expect(targetIcon).toBeVisible();
    const source = await targetIcon.getAttribute('src');
    expect(source).toBeTruthy();
    expect(new URL(source ?? '', page.url()).origin).toBe(new URL(page.url()).origin);
    expect(new URL(source ?? '', page.url()).pathname).toMatch(/^\/assets\/(?:flags\/4x3|icons)\//);
  }

  const expectedLocalFlagPaths = [
    '/assets/flags/4x3/fr.svg',
    '/assets/flags/4x3/us.svg',
    '/assets/flags/4x3/gb.svg',
    '/assets/flags/4x3/ps.svg',
    '/assets/flags/4x3/eh.svg',
    '/assets/flags/4x3/xk.svg',
    '/assets/flags/4x3/aq.svg',
    '/assets/flags/4x3/pr.svg',
    '/assets/flags/4x3/fk.svg',
  ];
  for (const path of expectedLocalFlagPaths) {
    const response = await page.request.get(new URL(path, page.url()).toString());
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/svg');
  }

  expect(externalFlagRequests).toEqual([]);
});

test('uses an optional local relief underlay without intercepting gameplay clicks', async ({ page }) => {
  const map = await startNumberGame(page);
  await expect(map).toHaveAttribute('data-relief-available', 'true');
  await expect(map).toHaveAttribute('data-relief-enabled', 'true');
  await expect(map).toHaveAttribute('data-relief-asset', '/assets/cartography/relief-pilot.png');
  await expect(map).toHaveAttribute('data-relief-layer-before', 'country-fill');
  await expect(map).toHaveAttribute('data-click-layers', 'small-place-point,country-fill');

  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectAccessibleCorrectFeedback(page);
});

test('can hide centroid markers without disabling point hit targets', async ({ page }) => {
  await openSetup(page);
  await page.getByRole('checkbox', { name: 'Show centroid markers' }).uncheck();
  await page.getByTestId('series-size').selectOption('10');
  await page.getByRole('button', { name: 'Start game' }).click();
  const map = await waitForMap(page);
  await expect(map).toHaveAttribute('data-representative-points-visible', 'false');
  await expect(map).toHaveAttribute('data-click-layers', 'small-place-point,country-fill');

  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectCommittedFeedback(page);
});

test('supports a flat-map relief fallback and reduced mobile opacity', async ({ page }) => {
  await page.addInitScript(() => {
    const browserWindow = globalThis as unknown as {
      __GEOGRAPHY_APP_CARTOGRAPHY__?: { reliefEnabled?: boolean };
    };
    browserWindow.__GEOGRAPHY_APP_CARTOGRAPHY__ = { reliefEnabled: false };
  });
  let map = await startNumberGame(page);
  await expect(map).toHaveAttribute('data-relief-enabled', 'false');
  await expect(map).toHaveAttribute('data-relief-opacity', '0');
  const fallbackPoint = await projectedTargetPoint(map);
  await page.mouse.click(fallbackPoint.x, fallbackPoint.y);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectAccessibleCorrectFeedback(page);

  await page.addInitScript(() => {
    const browserWindow = globalThis as unknown as {
      __GEOGRAPHY_APP_CARTOGRAPHY__?: { reliefEnabled?: boolean };
    };
    browserWindow.__GEOGRAPHY_APP_CARTOGRAPHY__ = { reliefEnabled: true };
  });
  await page.setViewportSize({ width: 390, height: 720 });
  map = await startNumberGame(page);
  await expect(map).toHaveAttribute('data-relief-enabled', 'true');
  await expect(map).toHaveAttribute('data-relief-opacity', '0.22');
});

test('supports representative text and visual-choice modes without map-answer logic', async ({ page }) => {
  await openSetup(page);
  await page.getByTestId('question-mode').selectOption('entity_name_to_capital_text');
  await page.getByTestId('series-size').selectOption('10');
  await page.getByRole('button', { name: 'Start game' }).click();
  const capitalMap = await waitForMap(page);
  await expect(page.getByTestId('prompt-label')).toHaveText('Name the capital');
  await expect(capitalMap).toHaveAttribute('data-focused-target-id', /.+/);
  await expect(capitalMap).toHaveAttribute('data-target-cue-visible', 'true');
  await expect(capitalMap).toHaveAttribute('data-highlighted-target-id', /.+/);
  await expect(capitalMap).toHaveAttribute('data-highlight-tone', 'target');
  await expect(page.getByTestId('target-icon')).toBeVisible();
  const firstCapitalCueId = await capitalMap.getAttribute('data-target-cue-id');
  const firstCapitalFocusKey = await capitalMap.getAttribute('data-focus-request-key');
  await page.getByTestId('text-answer').fill('not a capital');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('feedback-panel')).toContainText('Incorrect');
  await expect(capitalMap).toHaveAttribute('data-highlight-tone', 'wrong');
  await expect(page.getByTestId('correct-text-answer')).toContainText(/^Correct answer: \S/);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('correct-text-answer')).toHaveCount(0);
  await expectNewTargetFocus(capitalMap, firstCapitalCueId, firstCapitalFocusKey);
  const secondCapitalCueId = await capitalMap.getAttribute('data-target-cue-id');
  const secondCapitalFocusKey = await capitalMap.getAttribute('data-focus-request-key');
  await page.getByTestId('text-answer').fill('still not a capital');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('correct-text-answer')).toContainText(/^Correct answer: \S/);
  await page.getByRole('button', { name: 'Next' }).click();
  await expectNewTargetFocus(capitalMap, secondCapitalCueId, secondCapitalFocusKey);

  await openSetup(page);
  await page.getByTestId('question-mode').selectOption('entity_name_to_flag_choice');
  await page.getByTestId('series-size').selectOption('10');
  await page.getByRole('button', { name: 'Start game' }).click();
  const flagMap = await waitForMap(page);
  await expect(page.getByTestId('prompt-label')).toHaveText('Choose the matching flag');
  await expect(flagMap).toHaveAttribute('data-focused-target-id', /.+/);
  await expect(flagMap).toHaveAttribute('data-target-cue-visible', 'true');
  await expect(flagMap).toHaveAttribute('data-highlighted-target-id', /.+/);
  await expect(flagMap).toHaveAttribute('data-highlight-tone', 'target');
  await expect(page.getByTestId('target-icon')).toHaveCount(0);
  const flagChoices = page.locator('.flag-choice');
  await expect(flagChoices).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Flag option 1 of 4' })).toBeVisible();
  await expect(page.getByRole('button', { name: /France|United States|United Kingdom|Palestine|Western Sahara|Kosovo|Antarctica/i })).toHaveCount(0);
  const wrongFlagQuestion = await chooseWrongFlagOption(page, flagMap);
  await expect(page.locator('.flag-choice--selected-wrong')).toHaveCount(1);
  await expect(page.locator('.flag-choice--correct-answer')).toHaveCount(1);
  await expect(page.locator('.flag-choice--selected-wrong').getByTestId('flag-choice-feedback')).toContainText(/^Your choice: \S/);
  await expect(page.locator('.flag-choice--correct-answer').getByTestId('flag-choice-feedback')).toContainText(/^Correct: \S/);
  await expect(flagMap).toHaveAttribute('data-highlight-tone', /correct|wrong/);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('flag-choice-feedback')).toHaveCount(0);
  await expect(flagMap).toHaveAttribute('data-highlight-tone', 'target');
  await expectNewTargetFocus(flagMap, wrongFlagQuestion.targetId, wrongFlagQuestion.focusKey);
  const secondFlagCueId = await flagMap.getAttribute('data-target-cue-id');
  const secondFlagFocusKey = await flagMap.getAttribute('data-focus-request-key');
  await page.locator('.flag-choice').first().click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectCommittedFeedback(page);
  await page.getByRole('button', { name: 'Next' }).click();
  await expectNewTargetFocus(flagMap, secondFlagCueId, secondFlagFocusKey);
  await expect(page.getByTestId('target-icon')).toHaveCount(0);
});


test('shows anchored wrong-answer distance by default and supports the suppression policy', async ({ page }) => {
  let map = await startNumberGame(page);
  const revealedTarget = await page.getByTestId('country-prompt').textContent();
  await clickOpenAtlantic(page, map);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('feedback-panel')).toContainText('Incorrect');
  await expect(map).toHaveAttribute('data-correct-target-visible', 'true');
  await expect(map).toHaveAttribute('data-correct-target-label-visible', 'true');
  await expect(map).toHaveAttribute('data-connector-visible', 'true');
  await expect(page.locator('.map-selection-label')).toContainText('km away');
  await expect(page.locator('.map-correct-target-label')).toHaveText(revealedTarget ?? '');

  await page.addInitScript(() => {
    const browserWindow = globalThis as unknown as {
      __GEOGRAPHY_APP_FEEDBACK_POLICY__?: { showCorrectAfterMistake?: boolean };
    };
    browserWindow.__GEOGRAPHY_APP_FEEDBACK_POLICY__ = { showCorrectAfterMistake: false };
  });
  map = await startNumberGame(page);
  const hiddenTarget = await page.getByTestId('country-prompt').textContent();
  await clickOpenAtlantic(page, map);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('feedback-panel')).toContainText('Incorrect');
  await expect(map).not.toHaveAttribute('data-correct-target-visible');
  await expect(map).not.toHaveAttribute('data-correct-target-label-visible');
  await expect(map).not.toHaveAttribute('data-connector-visible');
  await expect(page.locator('.map-selection-label')).toHaveCount(0);
  await expect(page.locator('.map-correct-target-label')).toHaveCount(0);
  await expect(page.getByText(hiddenTarget ?? '', { exact: true })).toHaveCount(1);
});

test('supports explicit auto-submit and auto-advance settings', async ({ page }) => {
  await openSetup(page);
  await page.getByTestId('playable-pool').selectOption('all');
  await expect(page.getByTestId('series-size')).toContainText('All eligible (257)');
  await page.getByTestId('playable-pool').selectOption('countries');
  await page.getByTestId('series-size').selectOption('10');
  await page.getByRole('checkbox', { name: 'Submit immediately after a map click' }).check();
  await page.getByRole('checkbox', { name: 'Advance automatically after feedback' }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
  const map = await waitForMap(page);
  const firstTarget = await page.getByTestId('country-prompt').textContent();

  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);
  await expectAccessibleCorrectFeedback(page);
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await expect(page.getByTestId('country-prompt')).not.toHaveText(firstTarget ?? '', { timeout: 4_000 });
});

test('wraps horizontally and keeps country selection working on a repeated world', async ({ page }) => {
  const map = await startNumberGame(page);
  const targetName = await page.getByTestId('country-prompt').textContent();
  const canvas = map.locator('canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Map canvas has no visible bounding box.');
  const initialCenter = Number(await map.getAttribute('data-map-center-lng'));

  let previousCenter = initialCenter;
  let crossedDateline = false;
  for (let drag = 0; drag < 8; drag += 1) {
    const startX = box.x + box.width * 0.1;
    const endX = box.x + box.width * 0.9;
    const y = box.y + box.height * 0.35;
    await page.mouse.move(startX, y);
    await page.mouse.down();
    for (let step = 1; step <= 8; step += 1) {
      await page.mouse.move(startX + ((endX - startX) * step) / 8, y);
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    await expect
      .poll(async () => Number(await map.getAttribute('data-map-center-lng')))
      .not.toBe(previousCenter);
    const currentCenter = Number(await map.getAttribute('data-map-center-lng'));
    if (
      Math.abs(currentCenter) > 180 ||
      Math.abs(currentCenter - initialCenter) > 180 ||
      Math.abs(currentCenter - previousCenter) > 180
    ) {
      crossedDateline = true;
      previousCenter = currentCenter;
      break;
    }
    previousCenter = currentCenter;
  }

  await page.waitForTimeout(500);
  expect(crossedDateline).toBe(true);
  const wrappedTargetPoint = await projectedTargetPoint(map);
  await page.mouse.click(wrappedTargetPoint.x, wrappedTargetPoint.y);
  await expect(page.locator('.map-selection-label')).toHaveCount(0);
  await expect(page.getByTestId('country-prompt')).toHaveText(targetName ?? '');
});

test('enforces time and sudden-death endings without a separate mistake-limit control', async ({ page }) => {
  await openSetup(page);
  await page.getByTestId('game-mode').selectOption('timeAttack');
  await page.getByLabel('Minutes').selectOption('0');
  await page.getByLabel('Seconds').selectOption('5');
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByTestId('time-remaining')).toHaveText(/00:0[1-5]/);
  await expect(page.getByTestId('country-prompt')).toHaveText('Time is up.', { timeout: 8_000 });
  await expect(page.getByTestId('final-time')).toHaveText(/\d{2}:\d{2}/);

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByTestId('game-mode').selectOption('suddenDeath');
  await page.getByRole('button', { name: 'Start game' }).click();
  const map = await waitForMap(page);
  const suddenDeathTarget = await page.getByTestId('country-prompt').textContent();
  await clickOpenAtlantic(page, map);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('country-prompt')).toContainText('Sudden death ended');
  await expect(page.getByTestId('game-summary')).toBeVisible();
  await expect(page.getByText(`Correct answer: ${suddenDeathTarget}`)).toHaveCount(0);

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByTestId('error-limit')).toHaveCount(0);
});

test('abandons an in-progress active question after reload', async ({ page }) => {
  const map = await startNumberGame(page);
  await expect(map.locator('canvas')).toBeVisible();

  await page.reload();

  await expect(page.getByTestId('game-setup')).toBeVisible();
});

test('uses floating desktop and mobile overlays with guarded exit', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 760 });
  let map = await startNumberGame(page);
  await expect(page.getByTestId('session-hud')).toBeVisible();
  await expect(page.getByTestId('game-bar')).toBeVisible();
  await expect(page.getByTestId('prompt-label')).toHaveText('Find this country or territory');
  await expect(page.getByTestId('session-hud')).not.toContainText(/Training|Fixed series|Time Attack|Sudden Death|Name → Map/i);
  await expect(page.getByRole('button', { name: 'Exit game' })).toBeVisible();
  await expect(page.getByTestId('elapsed-time')).toBeVisible();
  await expect(page.getByTestId('round-progress')).toBeVisible();
  await expect(page.getByTestId('score')).toBeVisible();
  await expect(page.getByTestId('streak')).toBeVisible();
  await expect(page.getByTestId('errors')).toBeVisible();
  const promptBox = await page.locator('.question-cue').boundingBox();
  const actionBox = await page.getByTestId('game-bar').boundingBox();
  const viewport = page.viewportSize();
  expect(promptBox?.y).toBeGreaterThan(520);
  expect(actionBox?.x).toBeGreaterThan(760);
  expect(viewport ? Math.abs(((promptBox?.x ?? 0) + (promptBox?.width ?? 0) / 2) - viewport.width / 2) : 0).toBeLessThan(90);

  await page.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Exit current game?' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start game' })).toBeFocused();

  await page.getByRole('button', { name: 'Start game' }).click();
  map = await waitForMap(page);
  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);
  await expect(page.locator('.map-selection-marker')).toBeVisible();
  await page.getByRole('button', { name: 'Exit game' }).click();
  let exitDialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(exitDialog).toBeVisible();
  await expect(exitDialog.getByRole('button', { name: 'Keep playing' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(exitDialog.getByRole('button', { name: 'Exit game' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(exitDialog.getByRole('button', { name: 'Keep playing' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(exitDialog.getByRole('button', { name: 'Exit game' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Exit current game?' })).toHaveCount(0);
  await expect(page.locator('.map-selection-marker')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exit game' })).toBeFocused();

  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectCommittedFeedback(page);
  await page.getByRole('button', { name: 'Exit game' }).click();
  exitDialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(exitDialog).toBeVisible();
  await exitDialog.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 720 });
  await page.getByRole('button', { name: 'Start game' }).click();
  await waitForMap(page);
  const hudBox = await page.getByTestId('session-hud').boundingBox();
  const dockBox = await page.getByTestId('game-bar').boundingBox();
  expect(hudBox?.width).toBeLessThanOrEqual(390);
  expect(dockBox?.x).toBeGreaterThan(220);
  await expect(page.getByRole('button', { name: 'Exit game' })).toBeVisible();
});

test('guards exit during validating, next-question, and wrong feedback states', async ({ page }) => {
  const map = await startNumberGame(page);
  const firstTarget = await page.getByTestId('country-prompt').textContent();
  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);

  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByRole('button', { name: 'Exit game' }).click();
  let dialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep playing' }).click();
  await expectCommittedFeedback(page);

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('action-status')).toContainText('Loading…');
  await page.getByRole('button', { name: 'Exit game' }).click();
  dialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep playing' }).click();
  await expect(page.getByTestId('country-prompt')).not.toHaveText(firstTarget ?? '');

  await clickOpenAtlantic(page, map);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('feedback-panel')).toContainText('Incorrect');
  await page.getByRole('button', { name: 'Exit game' }).click();
  dialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();
});

test('preserves the latest setup draft after explicit exit', async ({ page }) => {
  await openSetup(page);
  await page.getByTestId('question-mode').selectOption('entity_name_to_flag_choice');
  await page.getByTestId('playable-pool').selectOption('countries_dependencies');
  await page.getByTestId('game-mode').selectOption('timeAttack');
  await page.getByLabel('Minutes').selectOption('1');
  await page.getByLabel('Seconds').selectOption('15');
  await page.getByRole('checkbox', { name: 'Advance automatically after feedback' }).check();
  await page.getByRole('button', { name: 'Start game' }).click();
  await waitForMap(page);

  await page.getByRole('button', { name: 'Exit game' }).click();
  const exitDialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(exitDialog).toBeVisible();
  await exitDialog.getByRole('button', { name: 'Exit game' }).click();

  await expect(page.getByTestId('game-setup')).toBeVisible();
  await expect(page.getByTestId('question-mode')).toHaveValue('entity_name_to_flag_choice');
  await expect(page.getByTestId('playable-pool')).toHaveValue('countries_dependencies');
  await expect(page.getByTestId('game-mode')).toHaveValue('timeAttack');
  await expect(page.getByLabel('Minutes')).toHaveValue('1');
  await expect(page.getByLabel('Seconds')).toHaveValue('15');
  await expect(page.getByRole('checkbox', { name: 'Advance automatically after feedback' })).toBeChecked();
});

test('does not persist explicit-exit scored summaries', async ({ page }) => {
  const summaryKey = 'geography-app:session-summaries:v1';

  let map = await startNumberGame(page);
  await page.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Exit current game?' })).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), summaryKey)).toBeNull();

  map = await startNumberGame(page);
  const targetPoint = await projectedTargetPoint(map);
  await page.mouse.click(targetPoint.x, targetPoint.y);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expectAccessibleCorrectFeedback(page);
  await page.getByRole('button', { name: 'Exit game' }).click();
  let exitDialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(exitDialog).toBeVisible();
  await exitDialog.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), summaryKey)).toBeNull();

  await page.getByRole('button', { name: 'Start game' }).click();
  map = await waitForMap(page);
  const pendingTargetPoint = await projectedTargetPoint(map);
  await page.mouse.click(pendingTargetPoint.x, pendingTargetPoint.y);
  await page.getByRole('button', { name: 'Check answer' }).click();
  await page.getByRole('button', { name: 'Exit game' }).click();
  exitDialog = page.getByRole('dialog', { name: 'Exit current game?' });
  await expect(exitDialog).toBeVisible();
  await exitDialog.getByRole('button', { name: 'Exit game' }).click();
  await expect(page.getByTestId('game-setup')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), summaryKey)).toBeNull();
});

test('discards invalid saved state safely', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('geography-app:saved-game:v2', JSON.stringify({
      version: 999,
      savedAtMs: Date.now(),
      state: { status: 'question-active' },
    }));
  });
  await page.reload();

  await expect(page.getByTestId('game-setup')).toBeVisible();
  await expect(page.getByTestId('series-size')).toHaveValue('all');
});
