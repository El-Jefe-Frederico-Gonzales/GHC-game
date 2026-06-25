import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  RELIEF_PILOT_CONFIG,
  reliefPilotEnabledFromOverride,
  reliefPilotOpacityForViewport,
} from '../../src/config/cartography';

const projectRoot = fileURLToPath(new URL('../..', import.meta.url));

describe('cartography relief pilot configuration', () => {
  it('uses a small local static Web Mercator raster asset', () => {
    expect(RELIEF_PILOT_CONFIG.assetPath).toBe('/assets/cartography/relief-pilot.png');
    expect(RELIEF_PILOT_CONFIG.assetPath).not.toMatch(/^(?:https?:|data:)/i);
    expect(RELIEF_PILOT_CONFIG.generatedFrom).toContain('Natural Earth I');
    expect(RELIEF_PILOT_CONFIG.generatedFrom).toContain('Shaded Relief and Water');
    expect(RELIEF_PILOT_CONFIG.generatedFrom).toContain('Web Mercator');
    expect(RELIEF_PILOT_CONFIG.projection).toBe('EPSG:3857 Web Mercator square world visual grid');
    expect(RELIEF_PILOT_CONFIG.sourceDownloadUrl).toBe(
      'https://naturalearth.s3.amazonaws.com/10m_raster/NE1_LR_LC_SR_W.zip',
    );
    expect(RELIEF_PILOT_CONFIG.outputDimensions).toEqual({ width: 1800, height: 1800 });
    expect(RELIEF_PILOT_CONFIG.outputDimensions.width).toBe(RELIEF_PILOT_CONFIG.outputDimensions.height);

    const assetPath = resolve(projectRoot, `public${RELIEF_PILOT_CONFIG.assetPath}`);
    expect(existsSync(assetPath)).toBe(true);

    const assetBytes = statSync(assetPath).size;
    expect(assetBytes).toBeGreaterThan(0);
    expect(assetBytes).toBeLessThanOrEqual(RELIEF_PILOT_CONFIG.budgets.preferredMaxBytes);
  });

  it('supports an explicit flat-map fallback override', () => {
    expect(reliefPilotEnabledFromOverride(undefined)).toBe(true);
    expect(reliefPilotEnabledFromOverride(false)).toBe(false);
    expect(reliefPilotEnabledFromOverride(true)).toBe(true);
  });

  it('reduces relief opacity on mobile or reduced-data conditions', () => {
    const desktopOpacity = reliefPilotOpacityForViewport(1200);
    const mobileOpacity = reliefPilotOpacityForViewport(390);
    const reducedDataOpacity = reliefPilotOpacityForViewport(1200, true);

    expect(desktopOpacity).toBe(RELIEF_PILOT_CONFIG.desktopOpacity);
    expect(mobileOpacity).toBeLessThan(desktopOpacity);
    expect(reducedDataOpacity).toBeLessThan(desktopOpacity);
  });
});
