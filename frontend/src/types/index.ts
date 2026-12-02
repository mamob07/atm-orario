export interface Stop {
  stopId: string;
  stopName: string;
  lat?: number;
  lon?: number;
}

export interface Line {
  lineCode: string;
  lineName: string;
  direction: string;
  directionName: string;
  type: 'metro' | 'tram' | 'bus' | 'trolleybus';
  color?: string;
  textColor?: string;
}

export interface Passage {
  time: string;
  isRealTime: boolean;
  waitTime?: number;
  vehicleId?: string;
}

export interface ScheduleResponse {
  stop: {
    stopId: string;
    stopName: string;
  };
  line: {
    lineCode: string;
    lineName: string;
    type: 'metro' | 'tram' | 'bus' | 'trolleybus';
    color?: string;
    textColor?: string;
  };
  direction: string;
  schedule: {
    passages: Passage[];
  };
  route?: {
    directionName: string;
    origin: string;
    destination: string;
    stops: RouteStop[];
  };
  pdfBooklet: BookletUrl[];
  bulletins: Bulletin[];
}

export interface RouteStop {
  stopId: string;
  stopName: string;
  sequence: number;
  estimatedTime?: string;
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
  url?: string;
}

export interface Favorite {
  id: number;
  stopId: string;
  lineCode: string;
  direction: string;
  customName?: string;
  sortOrder: number;
  createdAt: string;
  stopName?: string;
  lineName?: string;
  directionName?: string;
  nextPassage?: {
    time: string;
    waitTime?: number;
    isRealTime: boolean;
  };
}

export interface CreateFavoriteInput {
  stopId: string;
  lineCode: string;
  direction: string;
  customName?: string;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResponse {
  user: User;
  accessToken: string;
  expiresIn: number;
}

export interface StopLinesResponse {
  stopId: string;
  stopName: string;
  lines: Line[];
}

export interface SearchResult {
  query: string;
  results: Stop[];
}

export type LineType = 'metro' | 'tram' | 'bus' | 'trolleybus';

export const LINE_TYPE_COLORS: Record<LineType, string> = {
  metro: 'bg-purple-600',
  tram: 'bg-green-600',
  bus: 'bg-blue-600',
  trolleybus: 'bg-orange-600',
};

export const LINE_TYPE_LABELS: Record<LineType, string> = {
  metro: 'Metro',
  tram: 'Tram',
  bus: 'Bus',
  trolleybus: 'Filobus',
};

export const SEVERITY_COLORS: Record<Bulletin['severity'], string> = {
  info: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  warning: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800',
  critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800',
};

export const SEVERITY_ICONS: Record<Bulletin['severity'], string> = {
  info: 'info',
  warning: 'alert-triangle',
  critical: 'alert-circle',
};