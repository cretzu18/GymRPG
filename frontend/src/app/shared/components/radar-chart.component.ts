import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  effect,
  inject,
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
import { I18nService } from '../../core/services/i18n.service';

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
  private readonly i18n = inject(I18nService);

  @ViewChild('radarCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() axes: RadarAxisDto[] = [];
  @Input() symmetryScore = 0;

  private chart?: Chart<'radar'>;
  private viewReady = false;

  constructor() {
    effect(() => {
      this.i18n.lang();
      if (this.viewReady) {
        this.renderChart();
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderChart();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.viewReady && (changes['axes'] || changes['symmetryScore'])) {
      this.renderChart();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private renderChart(): void {
    if (!this.canvasRef?.nativeElement) return;
    this.chart?.destroy();
    this.chart = undefined;
    if (this.axes.length === 0) return;

    const isGoldenSymmetry = this.symmetryScore >= 90;
    const currentBorder = isGoldenSymmetry ? '#ffc83d' : '#c8ff3d';
    const currentBg = isGoldenSymmetry ? 'rgba(255, 200, 61, 0.22)' : 'rgba(200, 255, 61, 0.18)';

    this.chart = new Chart(this.canvasRef.nativeElement, {
      type: 'radar',
      data: {
        labels: this.axes.map((a) => `${this.i18n.muscleName(a.name).toUpperCase()} · L${a.level}`),
        datasets: [
          {
            label: this.i18n.t('radar.current'),
            data: this.axes.map((a) => a.currentScore),
            borderColor: currentBorder,
            backgroundColor: currentBg,
            pointBackgroundColor: currentBorder,
            pointBorderColor: '#08090b',
            pointBorderWidth: 2,
            pointRadius: 4.5,
            borderWidth: 2.5,
          },
          {
            label: this.i18n.t('radar.days30'),
            data: this.axes.map((a) => a.score30DaysAgo),
            borderColor: '#848d9a',
            backgroundColor: 'rgba(132, 141, 154, 0.08)',
            borderDash: [5, 4],
            pointBackgroundColor: '#848d9a',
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
            max: Math.min(100, Math.max(50, Math.ceil(Math.max(...this.axes.map((a) => a.currentScore), 40) / 10) * 10 + 10)),
            grid: { color: 'rgba(132, 141, 154, 0.18)', circular: false },
            angleLines: { color: 'rgba(132, 141, 154, 0.18)' },
            pointLabels: {
              color: '#d5dae1',
              font: {
                family: '"Barlow Condensed", "Barlow", sans-serif',
                size: 12,
                weight: 700,
              },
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
              color: '#aeb6c1',
              boxWidth: 12,
              font: {
                family: '"Barlow", sans-serif',
                size: 11,
                weight: 600,
              },
            },
          },
          tooltip: {
            backgroundColor: '#0f1114',
            borderColor: '#262b32',
            borderWidth: 1,
            titleColor: '#ffffff',
            bodyColor: '#c8ff3d',
          },
        },
      },
    });
  }
}
