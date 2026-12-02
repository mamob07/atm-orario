import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import pino from 'pino';

const logger = pino({ name: 'atm-api' });

// API Response types
export interface TheoreticalSchedule {
  lineCode: string;
  direction: string;
  stopId: string;
  stopName: string;
  passages: Passage[];
}

export interface Passage {
  time: string; // HH:MM format
  isRealTime: boolean;
  waitTime?: number; // minutes
  vehicleId?: string;
}

export interface LineInfo {
  lineCode: string;
  lineName: string;
  route: string; // "Capolinea A ↔ Capolinea B"
  type: 'metro' | 'tram' | 'bus' | 'trolleybus';
  color?: string;
  textColor?: string;
}

export interface LineRoute {
  lineCode: string;
  direction: string;
  directionName: string;
  origin: string;
  destination: string;
  stops: RouteStop[];
}

export interface RouteStop {
  stopId: string;
  stopName: string;
  sequence: number;
  estimatedTime?: string;
}

export interface PDFBooklet {
  lineCode: string;
  urls: BookletUrl[];
}

export interface BookletUrl {
  name: string;
  url: string;
  type: 'pdf' | 'web';
  validFrom?: string;
  validTo?: string;
}

export interface Bulletin {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  publicationDate: string;
  expirationDate: string;
  affectedLines: string[];
  affectedStops: string[];
  url?: string;
}

export interface StopLinesResponse {
  stopId: string;
  stopName: string;
  lines: StopLine[];
}

export interface StopLine {
  lineCode: string;
  lineName: string;
  direction: string;
  directionName: string;
  type: 'metro' | 'tram' | 'bus' | 'trolleybus';
}

class ATMApiClient {
  private client: AxiosInstance;
  private cache: Map<string, { data: unknown; expires: number }> = new Map();
  private readonly CACHE_TTL = 60000; // 1 minute

  constructor() {
    this.client = axios.create({
      baseURL: config.atmApi.baseUrl,
      timeout: config.atmApi.timeout,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'ATM-Milan-WebApp/1.0',
      },
    });

    this.client.interceptors.response.use(
      response => response,
      error => {
        logger.warn({ url: error.config?.url, message: error.message }, 'ATM API request failed');
        return Promise.reject(error);
      }
    );
  }

  private getCacheKey(...parts: string[]): string {
    return parts.join(':');
  }

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (entry && entry.expires > Date.now()) {
      return entry.data as T;
    }
    this.cache.delete(key);
    return null;
  }

  private setCache(key: string, data: unknown): void {
    this.cache.set(key, { data, expires: Date.now() + this.CACHE_TTL });
  }

  async getTheoreticalSchedule(stopId: string, lineCode: string, direction: string): Promise<TheoreticalSchedule> {
    const cacheKey = this.getCacheKey('schedule', stopId, lineCode, direction);
    const cached = this.getCached<TheoreticalSchedule>(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.client.get(`/orario/${stopId}/${lineCode}/${direction}`);
      const data = response.data;

      // Transform API response to our format
      const schedule: TheoreticalSchedule = {
        lineCode,
        direction,
        stopId,
        stopName: data.stopName || '',
        passages: (data.passages || []).map((p: any) => ({
          time: p.time || p.orario,
          isRealTime: p.realTime || p.isRealTime || false,
          waitTime: p.wait || p.waitTime,
          vehicleId: p.vehicleId || p.veicolo,
        })),
      };

      this.setCache(cacheKey, schedule);
      return schedule;
    } catch (error) {
      logger.error({ stopId, lineCode, direction, err: error }, 'Failed to get theoretical schedule');
      throw error;
    }
  }

  async getRealTimeWait(stopId: string, lineCode: string, direction: string): Promise<number | null> {
    const cacheKey = this.getCacheKey('wait', stopId, lineCode, direction);
    const cached = this.getCached<number>(cacheKey);
    if (cached !== null) return cached;

    try {
      const response = await this.client.get(`/orario/${stopId}/${lineCode}/${direction}`);
      const waitTime = response.data?.wait || response.data?.waitTime;
      const result = waitTime != null ? parseInt(waitTime, 10) : null;
      this.setCache(cacheKey, result);
      return result;
    } catch (error) {
      logger.warn({ stopId, lineCode, direction, err: error }, 'Failed to get real-time wait');
      return null;
    }
  }

  async getStopLines(stopId: string): Promise<StopLinesResponse> {
    const cacheKey = this.getCacheKey('stopLines', stopId);
    const cached = this.getCached<StopLinesResponse>(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.client.get(`/fermate/${stopId}/linee`);
      const data = response.data;

      const result: StopLinesResponse = {
        stopId,
        stopName: data.stopName || '',
        lines: (data.lines || []).map((l: any) => ({
          lineCode: l.lineCode || l.codiceLinea,
          lineName: l.lineName || l.nomeLinea,
          direction: l.direction || l.direzione,
          directionName: l.directionName || l.nomeDirezione,
          type: this.mapType(l.type || l.tipo),
        })),
      };

      this.setCache(cacheKey, result);
      return result;
    } catch (error) {
      logger.error({ stopId, err: error }, 'Failed to get stop lines');
      throw error;
    }
  }

  async getLineRoute(lineCode: string, direction: string): Promise<LineRoute> {
    const cacheKey = this.getCacheKey('lineRoute', lineCode, direction);
    const cached = this.getCached<LineRoute>(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.client.get(`/linee/${lineCode}/tratta/${direction}`);
      const data = response.data;

      const result: LineRoute = {
        lineCode,
        direction,
        directionName: data.directionName || data.nomeDirezione || '',
        origin: data.origin || data.origine || '',
        destination: data.destination || data.destinazione || '',
        stops: (data.stops || data.fermate || []).map((s: any, i: number) => ({
          stopId: s.stopId || s.idFermata,
          stopName: s.stopName || s.nomeFermata,
          sequence: s.sequence || i,
          estimatedTime: s.estimatedTime || s.tempoStimato,
        })),
      };

      this.setCache(cacheKey, result);
      return result;
    } catch (error) {
      logger.error({ lineCode, direction, err: error }, 'Failed to get line route');
      throw error;
    }
  }

  async getPDFBooklet(lineCode: string): Promise<PDFBooklet> {
    const cacheKey = this.getCacheKey('pdfBooklet', lineCode);
    const cached = this.getCached<PDFBooklet>(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.client.get(`/linee/${lineCode}/orari-pdf`);
      const data = response.data;

      const result: PDFBooklet = {
        lineCode,
        urls: (data.bookletUrls || data.urlLibretti || []).map((u: any) => ({
          name: u.name || u.nome || 'Orario',
          url: u.url,
          type: u.type || u.tipo || 'pdf',
          validFrom: u.validFrom || u.validoDa,
          validTo: u.validTo || u.validoA,
        })),
      };

      this.setCache(cacheKey, result);
      return result;
    } catch (error) {
      logger.error({ lineCode, err: error }, 'Failed to get PDF booklet');
      throw error;
    }
  }

  async getBulletins(): Promise<Bulletin[]> {
    const cacheKey = this.getCacheKey('bulletins');
    const cached = this.getCached<Bulletin[]>(cacheKey);
    if (cached) return cached;

    try {
      const response = await this.client.get('/avvisi');
      const data = response.data;

      const now = new Date();
      const result: Bulletin[] = (data.bulletins || data.avvisi || [])
        .map((b: any) => ({
          id: b.id || b.bulletinId,
          title: b.title || b.titolo,
          description: b.description || b.descrizione,
          severity: this.mapSeverity(b.severity || b.gravita),
          publicationDate: b.publicationDate || b.dataPubblicazione,
          expirationDate: b.expirationDate || b.dataScadenza,
          affectedLines: b.affectedLines || b.lineeCoinvolte || [],
          affectedStops: b.affectedStops || b.fermateCoinvolte || [],
          url: b.url,
        }))
        .filter((b: Bulletin) => {
          const pubDate = new Date(b.publicationDate);
          const expDate = new Date(b.expirationDate);
          return pubDate <= now && expDate >= now;
        });

      this.setCache(cacheKey, result);
      return result;
    } catch (error) {
      logger.error({ err: error }, 'Failed to get bulletins');
      throw error;
    }
  }

  async getBulletinsForStopLine(stopId: string, lineCode: string): Promise<Bulletin[]> {
    const allBulletins = await this.getBulletins();
    return allBulletins.filter(b =>
      (b.affectedLines.length === 0 || b.affectedLines.includes(lineCode)) &&
      (b.affectedStops.length === 0 || b.affectedStops.includes(stopId))
    );
  }

  private mapType(type: string): 'metro' | 'tram' | 'bus' | 'trolleybus' {
    const t = type.toLowerCase();
    if (t.includes('metro') || t.includes('metropolitana') || t === 'm') return 'metro';
    if (t.includes('tram') || t === 't') return 'tram';
    if (t.includes('trolley') || t.includes('filobus')) return 'trolleybus';
    return 'bus';
  }

  private mapSeverity(severity: string): 'info' | 'warning' | 'critical' {
    const s = severity.toLowerCase();
    if (s.includes('crit') || s.includes('grave') || s === 'high') return 'critical';
    if (s.includes('warn') || s.includes('attenz') || s === 'medium') return 'warning';
    return 'info';
  }

  clearCache(): void {
    this.cache.clear();
  }
}

export const atmApi = new ATMApiClient();