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
import { UserSettingsService } from '../../core/services/user-settings.service';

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
  private readonly settings = inject(UserSettingsService);

  @ViewChild('radarCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @Input() axes: RadarAxisDto[] = [];
  @Input() symmetryScore = 0;

  private chart?: Chart<'radar'>;
  private viewReady = false;

  constructor() {
    effect(() => {
      this.i18n.lang();
      this.settings.theme();
      this.settings.accent();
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

    const isLight = this.settings.theme() === 'light';
    const accent = this.settings.accent();
    const isGoldenSymmetry = this.symmetryScore >= 90;

    const accentBorder =
      accent === 'ice'
        ? isLight ? '#0284c7' : '#3fd8ff'
        : accent === 'ember'
          ? isLight ? '#d94e0f' : '#ff7a3d'
          : isLight ? '#4d8f00' : '#c8ff3d';

    const accentBg =
      accent === 'ice'
        ? isLight ? 'rgba(2, 132, 199, 0.16)' : 'rgba(63, 216, 255, 0.18)'
        : accent === 'ember'
          ? isLight ? 'rgba(217, 78, 15, 0.16)' : 'rgba(255, 122, 61, 0.18)'
          : isLight ? 'rgba(77, 143, 0, 0.16)' : 'rgba(200, 255, 61, 0.18)';

    const currentBorder = isGoldenSymmetry ? (isLight ? '#b45309' : '#ffc83d') : accentBorder;
    const currentBg = isGoldenSymmetry
      ? isLight ? 'rgba(180, 83, 9, 0.18)' : 'rgba(255, 200, 61, 0.22)'
      : accentBg;

    const labelColor = isLight ? '#0f172a' : '#d5dae1';
    const legendColor = isLight ? '#334155' : '#aeb6c1';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(132, 141, 154, 0.18)';
    const pastColor = isLight ? '#64748b' : '#848d9a';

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
            pointBorderColor: isLight ? '#ffffff' : '#08090b',
            pointBorderWidth: 2,
            pointRadius: 4.5,
            borderWidth: 2.5,
          },
          {
            label: this.i18n.t('radar.days30'),
            data: this.axes.map((a) => a.score30DaysAgo),
            borderColor: pastColor,
            backgroundColor: isLight ? 'rgba(100, 116, 139, 0.08)' : 'rgba(132, 141, 154, 0.08)',
            borderDash: [5, 4],
            pointBackgroundColor: pastColor,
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
            grid: { color: gridColor, circular: false },
            angleLines: { color: gridColor },
            pointLabels: {
              color: labelColor,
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
              color: legendColor,
              boxWidth: 12,
              font: {
                family: '"Barlow", sans-serif',
                size: 11,
                weight: 600,
              },
            },
          },
          tooltip: {
            backgroundColor: isLight ? '#ffffff' : '#0f1114',
            borderColor: isLight ? '#cbd5e1' : '#262b32',
            borderWidth: 1,
            titleColor: isLight ? '#0f172a' : '#ffffff',
            bodyColor: currentBorder,
          },
        },
      },
    });
  }
}
