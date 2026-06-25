import type { FeatureCollection } from 'geojson';

import countryManifestJson from '../processed/country-manifest.json';
import countryRecordsJson from '../processed/countries.json';
import countryGeometryUrl from '../processed/countries.geojson?url';
import type {
  CountryDataset,
  CountryDatasetManifest,
  CountryFeatureProperties,
  CountryGeometry,
  CountryRecord,
} from '../types';

const countryRecords = countryRecordsJson as CountryRecord[];
const countryManifest = countryManifestJson as CountryDatasetManifest;
const datasetRequests = new WeakMap<typeof fetch, Promise<CountryDataset>>();

export function createCountryDataset(
  geometry: FeatureCollection<CountryGeometry, CountryFeatureProperties>,
  records: CountryRecord[] = countryRecords,
  manifest: CountryDatasetManifest = countryManifest,
): CountryDataset {
  const recordsById = new Map(records.map((record) => [record.id, record]));
  const geometryById = new Map<
    string,
    (typeof geometry.features)[number]
  >();

  for (const feature of geometry.features) {
    const featureId = String(feature.id ?? feature.properties.id);
    if (!recordsById.has(featureId)) {
      throw new Error(`Map entity geometry has no metadata record: ${featureId}`);
    }
    geometryById.set(featureId, feature);
  }

  if (geometry.features.length !== records.length) {
    throw new Error('Country metadata and geometry counts do not match.');
  }

  return { records, recordsById, geometryById, geometry, manifest };
}

export async function loadCountryDataset(
  fetcher: typeof fetch = globalThis.fetch,
): Promise<CountryDataset> {
  const cachedRequest = datasetRequests.get(fetcher);
  if (cachedRequest) {
    return cachedRequest;
  }

  const request = fetcher(countryGeometryUrl)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Map entity geometry failed to load (${response.status}).`);
      }

      const geometry = (await response.json()) as FeatureCollection<
        CountryGeometry,
        CountryFeatureProperties
      >;
      return createCountryDataset(geometry);
    })
    .catch((error: unknown) => {
      datasetRequests.delete(fetcher);
      throw error;
    });

  datasetRequests.set(fetcher, request);
  return request;
}
