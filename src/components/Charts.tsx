import React, { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Doughnut, Radar } from 'react-chartjs-2';
import { DisasterData } from '../types';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Filler,
  Tooltip,
  Legend
);

const CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
};

interface Props {
  data: DisasterData;
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-4">{title}</h3>
      <div style={{ height: 260 }}>{children}</div>
    </div>
  );
}

export default function Charts({ data }: Props) {
  const hourBuckets = useMemo(() => {
    const buckets = Array(6).fill(0);
    const now = Date.now();
    data.earthquakes.forEach(eq => {
      const hoursAgo = (now - eq.time.getTime()) / 3600000;
      const bucket = Math.min(Math.floor(hoursAgo / 4), 5);
      buckets[5 - bucket]++;
    });
    return buckets;
  }, [data.earthquakes]);

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    data.earthquakes.forEach(eq => {
      counts[eq.region] = (counts[eq.region] ?? 0) + 1;
    });
    return counts;
  }, [data.earthquakes]);

  const regionLabels = Object.keys(regionCounts);
  const regionValues = regionLabels.map(r => regionCounts[r]);

  const typhoonCategoryCounts = [0, 0, 0, 0, 0];
  data.typhoons.forEach(t => {
    const idx = Math.min(Math.max(t.category - 1, 0), 4);
    typhoonCategoryCounts[idx]++;
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
      <ChartCard title="Earthquake Frequency — Last 24 Hours">
        <Line
          data={{
            labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
            datasets: [
              {
                label: 'Events',
                data: hourBuckets,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59,130,246,0.12)',
                tension: 0.35,
                fill: true,
                pointRadius: 4,
              },
            ],
          }}
          options={CHART_OPTIONS}
        />
      </ChartCard>

      <ChartCard title="Earthquakes by Region">
        <Bar
          data={{
            labels: regionLabels.length ? regionLabels : ['No data'],
            datasets: [
              {
                label: 'Incidents',
                data: regionValues.length ? regionValues : [0],
                backgroundColor: '#f59e0b',
                borderRadius: 4,
              },
            ],
          }}
          options={CHART_OPTIONS}
        />
      </ChartCard>

      <ChartCard title="Disaster Severity Index">
        <Radar
          data={{
            labels: ['Seismic', 'Volcanic', 'Atmospheric', 'Hydrological', 'Infrastructure'],
            datasets: [
              {
                label: 'Severity',
                data: [
                  Math.min(data.earthquakes.filter(e => e.magnitude >= 5).length * 15, 100),
                  data.volcanoes.filter(v => v.alertLevel >= 2).length * 25,
                  data.typhoons.length * 30,
                  data.floods.filter(f => f.intensity === 'High').length * 20,
                  30,
                ],
                backgroundColor: 'rgba(16,185,129,0.2)',
                borderColor: '#10b981',
                pointBackgroundColor: '#10b981',
              },
            ],
          }}
          options={{ ...CHART_OPTIONS, plugins: { legend: { display: true } } }}
        />
      </ChartCard>

      <ChartCard title="Typhoon Category Distribution">
        <Doughnut
          data={{
            labels: ['Cat 1', 'Cat 2', 'Cat 3', 'Cat 4', 'Cat 5'],
            datasets: [
              {
                data: typhoonCategoryCounts,
                backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#f97316', '#ef4444'],
                borderWidth: 2,
              },
            ],
          }}
          options={{ ...CHART_OPTIONS, plugins: { legend: { display: true, position: 'right' } } }}
        />
      </ChartCard>
    </div>
  );
}
