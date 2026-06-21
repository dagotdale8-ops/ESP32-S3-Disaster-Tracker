import React from 'react';
import { DisasterData, EmergencyLevel } from '../types';

interface Props {
  data: DisasterData;
}

function calcEmergencyLevel(data: DisasterData): EmergencyLevel {
  const critical = data.alerts.filter(a => a.severity === 'critical').length;
  const warnings = data.alerts.filter(a => a.severity === 'warning').length;
  if (critical > 0) return 'CRITICAL';
  if (warnings > 2) return 'HIGH';
  if (warnings > 0) return 'ELEVATED';
  return 'NORMAL';
}

const levelColors: Record<EmergencyLevel, string> = {
  CRITICAL: 'text-red-500',
  HIGH: 'text-orange-500',
  ELEVATED: 'text-yellow-500',
  NORMAL: 'text-emerald-500',
};

interface StatCardProps {
  label: string;
  value: string | number;
  unit: string;
  accent?: string;
}

function StatCard({ label, unit, value, accent }: StatCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 shadow-sm hover:-translate-y-1 hover:shadow-md transition-all duration-200">
      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">{label}</div>
      <div className={`text-3xl font-bold mb-1 ${accent ?? 'text-gray-900 dark:text-white'}`}>{value}</div>
      <div className="text-xs text-gray-400 dark:text-gray-500">{unit}</div>
    </div>
  );
}

export default function StatsGrid({ data }: Props) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEqs = data.earthquakes.filter(eq => eq.time >= todayStart).length;
  const strongest = data.earthquakes.length
    ? data.earthquakes.reduce((m, eq) => (eq.magnitude > m.magnitude ? eq : m))
    : null;
  const activeVolcanos = data.volcanoes.filter(v => v.alertLevel >= 2).length;
  const level = calcEmergencyLevel(data);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      <StatCard label="Earthquakes Today" value={todayEqs} unit="Last 24 hours" />
      <StatCard
        label="Strongest Earthquake"
        value={strongest ? strongest.magnitude.toFixed(1) : '--'}
        unit="Magnitude"
        accent={strongest && strongest.magnitude >= 6 ? 'text-red-500' : undefined}
      />
      <StatCard label="Active Volcano Alerts" value={activeVolcanos} unit="Alert Level ≥ 2" accent={activeVolcanos > 0 ? 'text-purple-500' : undefined} />
      <StatCard label="Active Typhoons" value={data.typhoons.length} unit="Tracked storms" accent={data.typhoons.length > 0 ? 'text-cyan-500' : undefined} />
      <StatCard
        label="Flood Warnings"
        value={data.floods.filter(f => f.intensity !== 'Low').length}
        unit="Active regions"
        accent="text-blue-500"
      />
      <StatCard label="Emergency Level" value={level} unit="Overall status" accent={levelColors[level]} />
    </div>
  );
}
