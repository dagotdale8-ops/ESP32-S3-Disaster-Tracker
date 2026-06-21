import React from 'react';
import { DisasterAlert } from '../types';
import { AlertTriangle, Activity, Wind, Droplets } from 'lucide-react';

interface Props {
  alerts: DisasterAlert[];
  connected: boolean;
}

const iconMap = {
  earthquake: Activity,
  volcano: AlertTriangle,
  typhoon: Wind,
  flood: Droplets,
};

const severityStyles = {
  critical: {
    border: 'border-l-red-500',
    bg: 'bg-red-50 dark:bg-red-950/20',
    badge: 'bg-red-500',
  },
  warning: {
    border: 'border-l-amber-500',
    bg: 'bg-amber-50 dark:bg-amber-950/20',
    badge: 'bg-amber-500',
  },
  info: {
    border: 'border-l-blue-500',
    bg: 'bg-blue-50 dark:bg-blue-950/20',
    badge: 'bg-blue-500',
  },
};

export default function AlertFeed({ alerts, connected }: Props) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden shadow-sm flex flex-col" style={{ height: 520 }}>
      <div className="bg-blue-800 dark:bg-blue-900 text-white px-4 py-3 flex justify-between items-center shrink-0">
        <span className="font-semibold text-sm tracking-wide">Live Alert Feed</span>
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}
          />
          <span>{connected ? 'ESP32 Live' : 'Simulation'}</span>
        </div>
      </div>

      <div className="overflow-y-auto flex-1">
        {alerts.length === 0 && (
          <p className="text-center text-gray-400 dark:text-gray-500 py-8 text-sm">No active alerts</p>
        )}
        {alerts.map((alert, idx) => {
          const Icon = iconMap[alert.type];
          const s = severityStyles[alert.severity];
          return (
            <div
              key={idx}
              className={`border-b border-gray-100 dark:border-gray-700 border-l-4 ${s.border} ${s.bg} px-4 py-3`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-white text-xs font-bold px-2 py-0.5 rounded-full uppercase ${s.badge}`}>
                  {alert.severity}
                </span>
                <Icon size={13} className="text-gray-500 dark:text-gray-400 shrink-0" />
                <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 leading-tight">
                  {alert.title}
                </span>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 ml-0.5">{alert.location}</div>
              <div className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{alert.description}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
