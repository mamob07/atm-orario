import { useState, useEffect } from 'react';
import { Clock, MapPin, ChevronDown, ChevronUp, Download, RefreshCw, AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { useRealtimeSchedule } from '../hooks/useRealtime';
import { api } from '../services/api';
import type { Passage, ScheduleResponse, Bulletin, BookletUrl } from '../types';
import { format, parse, isBefore, addMinutes } from 'date-fns';
import { it } from 'date-fns/locale';
import toast from 'react-hot-toast';

interface ScheduleDisplayProps {
  schedule: ScheduleResponse;
  onRefresh?: () => void;
}

export function ScheduleDisplay({ schedule, onRefresh }: ScheduleDisplayProps) {
  const { passages, waitTime, isLoading, error, refresh } = useRealtimeSchedule({
    stopId: schedule.stop.stopId,
    lineCode: schedule.line.lineCode,
    direction: schedule.direction,
    enabled: true,
    interval: 30000,
  });

  const [showRoute, setShowRoute] = useState(false);
  const [showBulletins, setShowBulletins] = useState(false);
  const [pdfUrls, setPdfUrls] = useState<BookletUrl[]>(schedule.pdfBooklet);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);

  // Merge real-time passages with theoretical ones
  const mergedPassages = useMergedPassages(schedule.schedule.passages, passages, waitTime);

  const handleDownloadPdf = async (url: string, name: string) => {
    setIsDownloading(name);
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${schedule.line.lineCode}_${name.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
      toast.success('PDF scaricato');
    } catch {
      toast.error('Impossibile scaricare il PDF');
    } finally {
      setIsDownloading(null);
    }
  };

  const handleRefresh = () => {
    refresh();
    onRefresh?.();
  };

  const getNextPassage = () => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    for (const p of mergedPassages) {
      const [hours, minutes] = p.time.split(':').map(Number);
      const passageMinutes = hours * 60 + minutes;
      if (passageMinutes >= currentMinutes) {
        return p;
      }
    }
    return mergedPassages[0] || null;
  };

  const nextPassage = getNextPassage();

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="card p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`line-badge ${getLineTypeColor(schedule.line.type)} text-base px-3 py-1`}>
                {schedule.line.lineCode}
              </span>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white truncate">
                {schedule.stop.stopName}
              </h1>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Direzione: {schedule.route?.directionName || schedule.direction}
            </p>
          </div>

          {/* Next passage highlight */}
          {nextPassage && (
            <div className="flex flex-col items-end gap-1 min-w-[120px]">
              <div className={`
                text-3xl font-bold tabular-nums
                ${nextPassage.isRealTime ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'}
              `}>
                {nextPassage.time}
              </div>
              <div className="flex items-center gap-1 text-sm">
                {nextPassage.waitTime !== null && nextPassage.waitTime !== undefined && (
                  <>
                    <Clock className="h-3.5 w-3.5 text-green-600 dark:text-green-400" aria-hidden="true" />
                    <span className="text-green-600 dark:text-green-400 font-medium">
                      {nextPassage.waitTime} min
                    </span>
                  </>
                )}
                {nextPassage.isRealTime && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-medium">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
                    Tempo reale
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Route info */}
        {schedule.route && (
          <button
            onClick={() => setShowRoute(!showRoute)}
            className="mt-4 w-full flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{schedule.route.origin} → {schedule.route.destination}</span>
            </div>
            {showRoute ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
          </button>
        )}

        {/* Route details */}
        {showRoute && schedule.route && (
          <div className="mt-3 animate-slide-in bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-2">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Tratta completa: {schedule.route.directionName}</span>
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {schedule.route.stops.slice(0, 15).map((stop, index) => (
                <div
                  key={stop.stopId}
                  className={`
                    flex items-center gap-2 px-2 py-1.5 text-sm rounded
                    ${stop.stopId === schedule.stop.stopId ? 'bg-atm-blue-100 dark:bg-atm-blue-900/30 text-atm-blue-700 dark:text-atm-blue-300 font-medium' : 'text-gray-600 dark:text-gray-300'}
                  `}
                >
                  <span className="w-6 text-center text-xs text-gray-400">{index + 1}</span>
                  <span className="flex-1 truncate">{stop.stopName}</span>
                  {stop.estimatedTime && (
                    <span className="text-xs text-gray-400 font-mono">{stop.estimatedTime}</span>
                  )}
                </div>
              ))}
              {schedule.route.stops.length > 15 && (
                <div className="text-center text-xs text-gray-400 py-1">
                  +{schedule.route.stops.length - 15} fermate
                </div>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="btn-outline flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Aggiorna
          </button>

          {pdfUrls.length > 0 && (
            <div className="flex items-center gap-2">
              {pdfUrls.map((pdf) => (
                <button
                  key={pdf.url}
                  onClick={() => handleDownloadPdf(pdf.url, pdf.name)}
                  disabled={isDownloading === pdf.name}
                  className="btn-secondary flex items-center gap-2"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {isDownloading === pdf.name ? (
                    <span className="h-4 w-4 animate-spin border-2 border-current border-t-transparent rounded-full" />
                  ) : (
                    pdf.name
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bulletins */}
      {schedule.bulletins.length > 0 && (
        <BulletinList bulletins={schedule.bulletins} />
      )}

      {/* Schedule List */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock className="h-5 w-5" aria-hidden="true" />
            Prossimi passaggi
          </h2>
        </div>
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {mergedPassages.length === 0 ? (
            <div className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
              <Clock className="h-12 w-12 mx-auto mb-3 opacity-50" aria-hidden="true" />
              <p>Nessun passaggio programmato</p>
            </div>
          ) : (
            mergedPassages.map((passage, index) => (
              <PassageRow
                key={`${passage.time}-${index}`}
                passage={passage}
                isNext={passage === nextPassage}
                index={index}
              />
            ))
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="card p-4 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0" aria-hidden="true" />
            <p className="text-red-700 dark:text-red-300">Errore nel caricamento dei dati in tempo reale</p>
            <button
              onClick={refresh}
              className="ml-auto btn-outline btn-sm"
            >
              Riprova
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PassageRow({ passage, isNext, index }: { passage: Passage; isNext: boolean; index: number }) {
  const now = new Date();
  const [hours, minutes] = passage.time.split(':').map(Number);
  const passageDate = new Date(now);
  passageDate.setHours(hours, minutes, 0, 0);
  const isPast = isBefore(passageDate, now);

  return (
    <div
      className={`
        px-4 py-3 flex items-center justify-between gap-4 transition-colors
        ${isNext ? 'bg-atm-blue-50 dark:bg-atm-blue-900/20' : ''}
        ${isPast ? 'opacity-50' : ''}
      `}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className={`
          w-10 text-center font-mono text-lg font-bold tabular-nums
          ${isNext ? 'text-atm-blue-600 dark:text-atm-blue-400' : 'text-gray-900 dark:text-white'}
          ${isPast ? 'text-gray-400 dark:text-gray-500' : ''}
        `}>
          {passage.time}
        </span>

        <div className="flex items-center gap-2">
          {passage.isRealTime && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
              Tempo reale
            </span>
          )}
          {passage.waitTime !== null && passage.waitTime !== undefined && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {passage.waitTime} min
            </span>
          )}
          {passage.vehicleId && (
            <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs text-gray-500 dark:text-gray-400 font-mono">
              Vettura {passage.vehicleId}
            </span>
          )}
        </div>
      </div>

      {isNext && (
        <span className="flex-shrink-0 px-2 py-1 rounded-full bg-atm-blue-100 dark:bg-atm-blue-900/30 text-atm-blue-700 dark:text-atm-blue-300 text-xs font-medium">
          Prossimo
        </span>
      )}
    </div>
  );
}

function BulletinList({ bulletins }: { bulletins: Bulletin[] }) {
  const severityIcons: Record<string, typeof AlertTriangle> = {
    info: Info,
    warning: AlertTriangle,
    critical: AlertCircle,
  };

  const severityColors: Record<string, string> = {
    info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300',
    warning: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300',
    critical: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-800 dark:text-red-300',
  };

  return (
    <div className="space-y-2" role="region" aria-label="Avvisi e deviazioni">
      {bulletins.map((bulletin) => {
        const Icon = severityIcons[bulletin.severity] || Info;
        const colors = severityColors[bulletin.severity] || severityColors.info;

        return (
          <div
            key={bulletin.id}
            className={`border rounded-xl p-3 ${colors}`}
          >
            <div className="flex items-start gap-3">
              <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1">
                <h4 className="font-medium">{bulletin.title}</h4>
                {bulletin.description && (
                  <p className="text-sm mt-1">{bulletin.description}</p>
                )}
                <p className="text-xs mt-2 opacity-80">
                  Valido dal {format(new Date(bulletin.publicationDate), 'dd/MM/yyyy', { locale: it })} al {format(new Date(bulletin.expirationDate), 'dd/MM/yyyy', { locale: it })}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function useMergedPassages(
  theoretical: Passage[],
  realtime: Passage[],
  waitTime: number | null
): Passage[] {
  // For now, return realtime if available, otherwise theoretical
  // In a real implementation, you'd merge them intelligently
  if (realtime.length > 0) {
    return realtime;
  }
  return theoretical;
}

function getLineTypeColor(type: string): string {
  const colors: Record<string, string> = {
    metro: 'bg-purple-600',
    tram: 'bg-green-600',
    bus: 'bg-blue-600',
    trolleybus: 'bg-orange-600',
  };
  return colors[type] || colors.bus;
}