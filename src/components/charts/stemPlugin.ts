import type { Chart, Plugin } from 'chart.js';

export interface StemPluginOptions {
  /** Dataset index whose points should receive vertical stems from y = 0. */
  datasetIndex: number;
  /** Stroke color for the stems. */
  color: string;
  /** Stroke width in CSS pixels. */
  lineWidth: number;
}

/**
 * Lightweight batched Canvas plugin that renders vertical discrete-time stems
 * from the zero baseline (y = 0) to every point in the specified dataset.
 *
 * Uses a single Canvas path stroke clipped to `chart.chartArea`, avoiding
 * individual DOM elements and keeping performance smooth on low-end laptops.
 */
export function createDiscreteStemPlugin(id: string): Plugin<'line'> {
  return {
    id,
    beforeDatasetsDraw(chart: Chart<'line'>, _args, rawOptions: unknown) {
      const options = rawOptions as StemPluginOptions | undefined;
      if (!options || typeof options.datasetIndex !== 'number') {
        return;
      }

      const dataset = chart.data.datasets[options.datasetIndex];
      const meta = chart.getDatasetMeta(options.datasetIndex);
      if (!dataset || !meta || meta.hidden || meta.data.length === 0) {
        return;
      }

      const yScale = chart.scales['y'];
      const xScale = chart.scales['x'];
      const chartArea = chart.chartArea;
      if (!yScale || !xScale || !chartArea) {
        return;
      }

      const rawBaselineY = yScale.getPixelForValue(0);
      const baselineY = Math.max(chartArea.top, Math.min(chartArea.bottom, rawBaselineY));
      const { ctx } = chart;

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        chartArea.left,
        chartArea.top,
        chartArea.right - chartArea.left,
        chartArea.bottom - chartArea.top,
      );
      ctx.clip();

      ctx.beginPath();
      ctx.strokeStyle = options.color;
      ctx.lineWidth = options.lineWidth;

      const dataPoints = dataset.data as ReadonlyArray<{ x: number; y: number }>;
      for (let i = 0; i < dataPoints.length; i++) {
        const pt = dataPoints[i];
        if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
          continue;
        }
        const xPx = xScale.getPixelForValue(pt.x);
        if (xPx < chartArea.left - 2 || xPx > chartArea.right + 2) {
          continue;
        }
        const yPx = yScale.getPixelForValue(pt.y);
        ctx.moveTo(xPx, baselineY);
        ctx.lineTo(xPx, yPx);
      }

      ctx.stroke();
      ctx.restore();
    },
  };
}
