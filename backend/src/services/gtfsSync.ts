import axios from 'axios';
import AdmZip from 'adm-zip';
import { parse } from 'csv-parse/sync';
import { getDatabase } from '../db/database';
import { config } from '../config';
import pino from 'pino';

const logger = pino({ name: 'gtfs-sync' });

interface GTFSStop {
  stop_id: string;
  stop_name: string;
  stop_lat?: string;
  stop_lon?: string;
  location_type?: string;
  parent_station?: string;
  wheelchair_boarding?: string;
}

interface GTFSRoute {
  route_id: string;
  route_short_name?: string;
  route_long_name?: string;
  route_type?: string;
  route_color?: string;
  route_text_color?: string;
  agency_id?: string;
}

interface GTFSTrip {
  route_id: string;
  service_id: string;
  trip_id: string;
  trip_headsign?: string;
  direction_id?: string;
  shape_id?: string;
}

interface GTFSStopTime {
  trip_id: string;
  stop_id: string;
  stop_sequence: string;
  arrival_time?: string;
  departure_time?: string;
}

interface SyncResult {
  status: 'success' | 'partial' | 'failed';
  stopsCount: number;
  linesCount: number;
  routesCount: number;
  errorMessage?: string;
}

async function downloadGTFS(): Promise<Buffer> {
  logger.info('Downloading GTFS dataset...');
  const response = await axios.get(config.gtfs.datasetUrl, {
    responseType: 'arraybuffer',
    timeout: config.gtfs.downloadTimeout,
    maxRedirects: 5,
  });

  // The dataset page might not directly serve the ZIP
  // We need to find the actual GTFS ZIP URL from the page
  // For now, assume the URL directly serves the ZIP or we need to parse the page
  // In production, you'd parse the HTML to find the actual download link

  // Check if it's HTML (dataset page) or ZIP
  const contentType = response.headers['content-type'];
  const contentTypeStr = Array.isArray(contentType) ? contentType[0] : String(contentType ?? '');
  if (contentTypeStr?.includes('text/html')) {
    // Parse HTML to find GTFS download link
    const html = response.data.toString('utf-8');
    const zipUrlMatch = html.match(/href="([^"]*\.zip)"/i);
    if (zipUrlMatch) {
      const zipUrl = new URL(zipUrlMatch[1], config.gtfs.datasetUrl).href;
      logger.info({ zipUrl }, 'Found GTFS ZIP URL, downloading...');
      const zipResponse = await axios.get(zipUrl, {
        responseType: 'arraybuffer',
        timeout: config.gtfs.downloadTimeout,
      });
      return Buffer.from(zipResponse.data);
    }
    throw new Error('Could not find GTFS ZIP download link on dataset page');
  }

  return Buffer.from(response.data);
}

function parseGTFSZip(zipBuffer: Buffer): {
  stops: GTFSStop[];
  routes: GTFSRoute[];
  trips: GTFSTrip[];
  stopTimes: GTFSStopTime[];
} {
  const zip = new AdmZip(zipBuffer);
  const entries = zip.getEntries();

  const getFileContent = (name: string): string | null => {
    const entry = entries.find(e => e.entryName.endsWith(name));
    return entry ? entry.getData().toString('utf-8') : null;
  };

  const stopsContent = getFileContent('stops.txt');
  const routesContent = getFileContent('routes.txt');
  const tripsContent = getFileContent('trips.txt');
  const stopTimesContent = getFileContent('stop_times.txt');

  if (!stopsContent || !routesContent) {
    throw new Error('Required GTFS files (stops.txt, routes.txt) not found in ZIP');
  }

  const stops = parse(stopsContent, { columns: true, skip_empty_lines: true }) as GTFSStop[];
  const routes = parse(routesContent, { columns: true, skip_empty_lines: true }) as GTFSRoute[];
  const trips = tripsContent ? parse(tripsContent, { columns: true, skip_empty_lines: true }) as GTFSTrip[] : [];
  const stopTimes = stopTimesContent ? parse(stopTimesContent, { columns: true, skip_empty_lines: true }) as GTFSStopTime[] : [];

  return { stops, routes, trips, stopTimes };
}

function determineLineCode(route: GTFSRoute): string {
  // Use route_short_name as line_code, fallback to route_id
  return route.route_short_name || route.route_id;
}

function mapRouteType(type: string): number {
  const typeMap: Record<string, number> = {
    '0': 0, // Tram
    '1': 1, // Subway/Metro
    '2': 2, // Rail
    '3': 3, // Bus
    '4': 4, // Ferry
    '5': 5, // Cable tram
    '6': 6, // Aerial lift
    '7': 7, // Funicular
    '11': 3, // Trolleybus
    '12': 3, // Monorail
  };
  return typeMap[type] || 3;
}

export async function syncGTFS(): Promise<SyncResult> {
  const startedAt = new Date();
  let stopsCount = 0;
  let linesCount = 0;
  let routesCount = 0;
  let errorMessage: string | undefined;
  let status: SyncResult['status'] = 'success';

  try {
    logger.info('Starting GTFS sync...');

    // Download and parse GTFS
    const zipBuffer = await downloadGTFS();
    const { stops, routes, trips, stopTimes } = parseGTFSZip(zipBuffer);

    logger.info({ stops: stops.length, routes: routes.length, trips: trips.length, stopTimes: stopTimes.length }, 'GTFS parsed');

    const db = getDatabase();

    // Upsert stops
    const upsertStop = db.prepare(`
      INSERT INTO stops (stop_id, stop_name, stop_lat, stop_lon, location_type, parent_station, wheelchair_boarding, updated_at)
      VALUES (@stop_id, @stop_name, @stop_lat, @stop_lon, @location_type, @parent_station, @wheelchair_boarding, CURRENT_TIMESTAMP)
      ON CONFLICT(stop_id) DO UPDATE SET
        stop_name = excluded.stop_name,
        stop_lat = excluded.stop_lat,
        stop_lon = excluded.stop_lon,
        location_type = excluded.location_type,
        parent_station = excluded.parent_station,
        wheelchair_boarding = excluded.wheelchair_boarding,
        updated_at = CURRENT_TIMESTAMP
    `);

    const stopTransaction = db.transaction((stops: GTFSStop[]) => {
      for (const stop of stops) {
        upsertStop.run({
          stop_id: stop.stop_id,
          stop_name: stop.stop_name,
          stop_lat: stop.stop_lat ? parseFloat(stop.stop_lat) : null,
          stop_lon: stop.stop_lon ? parseFloat(stop.stop_lon) : null,
          location_type: stop.location_type ? parseInt(stop.location_type) : 0,
          parent_station: stop.parent_station || null,
          wheelchair_boarding: stop.wheelchair_boarding ? parseInt(stop.wheelchair_boarding) : 0,
        });
      }
    });

    stopTransaction(stops);
    stopsCount = stops.length;
    logger.info({ count: stopsCount }, 'Stops synced');

    // Upsert lines/routes
    const upsertLine = db.prepare(`
      INSERT INTO lines (line_code, route_id, route_short_name, route_long_name, route_type, route_color, route_text_color, agency_id, updated_at)
      VALUES (@line_code, @route_id, @route_short_name, @route_long_name, @route_type, @route_color, @route_text_color, @agency_id, CURRENT_TIMESTAMP)
      ON CONFLICT(line_code) DO UPDATE SET
        route_id = excluded.route_id,
        route_short_name = excluded.route_short_name,
        route_long_name = excluded.route_long_name,
        route_type = excluded.route_type,
        route_color = excluded.route_color,
        route_text_color = excluded.route_text_color,
        agency_id = excluded.agency_id,
        updated_at = CURRENT_TIMESTAMP
    `);

    const lineTransaction = db.transaction((routes: GTFSRoute[]) => {
      for (const route of routes) {
        const lineCode = determineLineCode(route);
        upsertLine.run({
          line_code: lineCode,
          route_id: route.route_id,
          route_short_name: route.route_short_name || null,
          route_long_name: route.route_long_name || null,
          route_type: mapRouteType(route.route_type || '3'),
          route_color: route.route_color || null,
          route_text_color: route.route_text_color || null,
          agency_id: route.agency_id || null,
        });
      }
    });

    lineTransaction(routes);
    linesCount = routes.length;
    logger.info({ count: linesCount }, 'Lines synced');

    // Build stop_lines from trips and stop_times
    if (trips.length > 0 && stopTimes.length > 0) {
      // Map trip_id -> { route_id, direction_id }
      const tripMap = new Map<string, { routeId: string; directionId: string }>();
      for (const trip of trips) {
        tripMap.set(trip.trip_id, {
          routeId: trip.route_id,
          directionId: trip.direction_id || '0',
        });
      }

      // Map stop_id -> Set of { line_code, direction }
      const stopLineMap = new Map<string, Set<string>>();

      for (const st of stopTimes) {
        const tripInfo = tripMap.get(st.trip_id);
        if (!tripInfo) continue;

        // Find route to get line_code
        const route = routes.find(r => r.route_id === tripInfo.routeId);
        if (!route) continue;

        const lineCode = determineLineCode(route);
        const direction = tripInfo.directionId;
        const key = `${lineCode}|${direction}`;

        if (!stopLineMap.has(st.stop_id)) {
          stopLineMap.set(st.stop_id, new Set());
        }
        stopLineMap.get(st.stop_id)!.add(key);
      }

      // Upsert stop_lines
      const upsertStopLine = db.prepare(`
        INSERT INTO stop_lines (stop_id, line_code, direction, created_at)
        VALUES (@stop_id, @line_code, @direction, CURRENT_TIMESTAMP)
        ON CONFLICT(stop_id, line_code, direction) DO NOTHING
      `);

      const stopLineTransaction = db.transaction((entries: Array<{ stopId: string; lineCode: string; direction: string }>) => {
        for (const entry of entries) {
          upsertStopLine.run(entry);
        }
      });

      const stopLineEntries: Array<{ stopId: string; lineCode: string; direction: string }> = [];
      for (const [stopId, lineDirs] of stopLineMap) {
        for (const lineDir of lineDirs) {
          const [lineCode, direction] = lineDir.split('|');
          stopLineEntries.push({ stopId, lineCode, direction });
        }
      }

      stopLineTransaction(stopLineEntries);
      routesCount = stopLineEntries.length;
      logger.info({ count: routesCount }, 'Stop-line associations synced');
    }

    // Log sync result
    const logSync = db.prepare(`
      INSERT INTO gtfs_sync_log (status, stops_count, lines_count, routes_count, started_at, completed_at)
      VALUES (@status, @stops_count, @lines_count, @routes_count, @started_at, @completed_at)
    `);

    logSync.run({
      status,
      stops_count: stopsCount,
      lines_count: linesCount,
      routes_count: routesCount,
      started_at: startedAt.toISOString(),
      completed_at: new Date().toISOString(),
    });

    logger.info({ stopsCount, linesCount, routesCount, duration: Date.now() - startedAt.getTime() }, 'GTFS sync completed');
    return { status, stopsCount, linesCount, routesCount };
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : 'Unknown error';
    status = 'failed';
    logger.error({ err: error, errorMessage }, 'GTFS sync failed');

    const db = getDatabase();
    const logSync = db.prepare(`
      INSERT INTO gtfs_sync_log (status, stops_count, lines_count, routes_count, error_message, started_at, completed_at)
      VALUES (@status, @stops_count, @lines_count, @routes_count, @error_message, @started_at, @completed_at)
    `);
    logSync.run({
      status,
      stops_count: stopsCount,
      lines_count: linesCount,
      routes_count: routesCount,
      error_message: errorMessage,
      started_at: startedAt.toISOString(),
      completed_at: new Date().toISOString(),
    });

    return { status, stopsCount, linesCount, routesCount, errorMessage };
  }
}

// For manual testing
if (process.argv[1] && process.argv[1].endsWith('gtfsSync.ts')) {
  syncGTFS().then(result => {
    console.log('Sync result:', result);
    process.exit(result.status === 'failed' ? 1 : 0);
  });
}