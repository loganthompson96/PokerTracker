import { CategoryScale, Chart, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { formatDate, formatMoney, formatShortDate } from '../format.js';

Chart.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip);

/** One line, so the heading names it and no legend is needed. */
export function WinningsChart({ history, label }) {
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();

  return (
    <Line
      role="img"
      aria-label={label}
      data={{
        labels: history.map((night) => formatShortDate(night.playedOn)),
        datasets: [
          {
            data: history.map((night) => night.runningCents / 100),
            borderColor: color('--gain'),
            backgroundColor: color('--gain'),
            borderWidth: 2,
            pointRadius: history.length > 30 ? 0 : 4,
            pointHoverRadius: 6,
            pointBorderColor: color('--felt'),
            pointBorderWidth: 2,
          },
        ],
      }}
      options={{
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: color('--muted'), maxRotation: 0, autoSkipPadding: 16 } },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: ({ tick }) => (tick.value === 0 ? color('--muted') : 'rgba(238, 244, 240, 0.12)') },
            ticks: {
              color: color('--muted'),
              maxTicksLimit: 6,
              callback: (value) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`,
            },
          },
        },
        plugins: {
          tooltip: {
            displayColors: false,
            callbacks: {
              title: ([item]) => formatDate(history[item.dataIndex].playedOn),
              label: ({ dataIndex }) => [
                `Total: ${formatMoney(history[dataIndex].runningCents)}`,
                `That night: ${formatMoney(history[dataIndex].amountCents)}`,
              ],
            },
          },
        },
      }}
    />
  );
}
