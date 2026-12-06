import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  Chart,
  Filler,
  Legend,
  LineElement,
  PointElement,
  RadarController,
  RadialLinearScale,
  Tooltip,
} from 'chart.js';
import { RadarAxisDto } from '../../core/models/gymrpg.models';

Chart.register(RadarController, RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

@Component({
  selector: 'app-radar-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative w-full max-w-[360px] mx-auto">
      <canvas #radarCanvas></canvas>
    </div>
  `,
})
export class RadarChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('radarCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() axes: RadarAxisDto[] = [];
  @Input() symmetryScore = 0;

  private chart?: Chart<'radar'>;

  ngAfterViewInit(): void {
    this.renderChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.chart && (changes['axes'] || changes['symmetryScore'])) {
      this.renderChart();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private renderChart(): void {
    if (!this.canvasRef?.nativeElement || this.axes.length === 0) return;
    this.chart?.destroy();

    const isGoldenSymmetry = this.symmetryScore >= 90;
    const currentBorder = isGoldenSymmetry ? '#fbbf24' : '#22d3ee';
    const currentBg = isGoldenSymmetry ? 'rgba(251, 191, 36, 0.24)' : 'rgba(34, 211, 238, 0.22)';

    this.chart = new Chart(this.canvasRef.nativeElement, {
      type: 'radar',
      data: {
        labels: this.axes.map((a) => `${a.name} (L${a.level})`),
        datasets: [
          {
            label: 'Nivel Curent',
            data: this.axes.map((a) => a.currentScore),
            borderColor: currentBorder,
            backgroundColor: currentBg,
            pointBackgroundColor: currentBorder,
            pointBorderColor: '#090d16',
            pointRadius: 4,
            borderWidth: 2.5,
          },
          {
            label: 'Acum 30 de zile',
            data: this.axes.map((a) => a.score30DaysAgo),
            borderColor: '#94a3b8',
            backgroundColor: 'rgba(148, 163, 184, 0.08)',
            borderDash: [5, 4],
            pointBackgroundColor: '#94a3b8',
            pointRadius: 3,
            borderWidth: 1.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        scales: {
          r: {
            min: 0,
            max: Math.max(50, Math.ceil(Math.max(...this.axes.map((a) => a.currentScore), 40) / 10) * 10 + 10),
            grid: { color: 'rgba(148, 163, 184, 0.16)' },
            angleLines: { color: 'rgba(148, 163, 184, 0.16)' },
            pointLabels: {
              color: '#e2e8f0',
              font: { size: 11, weight: 600 },
            },
            ticks: {
              display: false,
              stepSize: 10,
            },
          },
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#cbd5e1',
              boxWidth: 12,
              font: { size: 11 },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            borderColor: '#334155',
            borderWidth: 1,
            titleColor: '#f8fafc',
            bodyColor: '#cbd5e1',
          },
        },
      },
    });
  }
}
