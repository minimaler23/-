import { getQuarterList, getQuarterShort } from './constants';
import {
  computeQuarterPoints,
  computeTeamTotal,
  getTeamName,
  isTeamInQuarter,
  isThreeTeamMode,
} from './stats';
import type { Game } from '../types';

export function createScoreCardCanvas(game: Game, gameNo: number): HTMLCanvasElement {
  const ts = isThreeTeamMode(game) ? [0, 1, 2] : [0, 1];
  const qList = getQuarterList(game.ot || 0);
  const W = 1080;
  const H = 476 + ts.length * 90 + 120;
  const fontStack = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const displayFont = '"Barlow Condensed", "Noto Sans KR", sans-serif';

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  if (!c) return cv;

  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };

  const drawText = (
    text: string | number,
    x: number,
    y: number,
    size: number,
    color: string,
    align: CanvasTextAlign = 'center',
    weight = '700',
    font = fontStack
  ) => {
    c.font = `${weight} ${size}px ${font}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(String(text), x, y);
  };

  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0d1730');
  bg.addColorStop(1, '#080c15');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  c.strokeStyle = '#26354d';
  c.lineWidth = 3;
  drawRoundRect(12, 12, W - 24, H - 24, 36);
  c.stroke();

  const totals = ts.map((t) => computeTeamTotal(game, t));
  const maxTotal = Math.max(...totals);

  const metaLine = [game.date.slice(0, 10), (game.place || '').trim(), `${gameNo}경기`]
    .filter(Boolean)
    .join(' · ');
  drawText(metaLine, W / 2, 72, 34, '#8fa0b8', 'center', '500');

  const xs = ts.length === 2 ? [270, 810] : [180, 540, 900];
  const scoreSize = ts.length === 2 ? 168 : 132;
  ts.forEach((t, i) => {
    drawText(getTeamName(game, t), xs[i], 164, ts.length === 2 ? 46 : 40, '#e8eef9');
    drawText(
      totals[i],
      xs[i],
      280,
      scoreSize,
      totals[i] === maxTotal && maxTotal > 0 ? '#0ea5ff' : '#e8eef9',
      'center',
      '700',
      displayFont
    );
  });
  if (ts.length === 2) {
    drawText(':', 540, 270, 120, '#8fa0b8', 'center', '500', displayFont);
  }

  const left = 70;
  const fc = 220;
  const cols = qList.length + 1;
  const cw = (W - left * 2 - fc) / cols;
  const top = 420;

  c.fillStyle = 'rgba(14, 165, 255, 0.14)';
  drawRoundRect(left, top, W - left * 2, 76, 16);
  c.fill();

  drawText('팀', left + 30, top + 38, 30, '#8fa0b8', 'left');
  qList.forEach((q, i) => {
    drawText(getQuarterShort(q), left + fc + cw * i + cw / 2, top + 38, 32, '#8fa0b8');
  });
  drawText('합계', left + fc + cw * qList.length + cw / 2, top + 38, 32, '#0ea5ff');

  ts.forEach((t, r) => {
    const y = top + 76 + r * 90;
    if (r % 2 === 0) {
      c.fillStyle = 'rgba(255, 255, 255, 0.04)';
      drawRoundRect(left, y + 6, W - left * 2, 78, 14);
      c.fill();
    }
    drawText(getTeamName(game, t), left + 30, y + 45, 36, '#e8eef9', 'left');
    qList.forEach((q, i) => {
      const played = game.log.some((e) => e.q === q);
      const val = isTeamInQuarter(game, t, q) && played ? computeQuarterPoints(game, t, q) : '-';
      drawText(val, left + fc + cw * i + cw / 2, y + 45, 42, '#e8eef9', 'center', '600', displayFont);
    });
    drawText(
      totals[r],
      left + fc + cw * qList.length + cw / 2,
      y + 45,
      48,
      totals[r] === maxTotal && maxTotal > 0 ? '#0ea5ff' : '#e8eef9',
      'center',
      '700',
      displayFont
    );
  });

  drawText('농구 기록기', W / 2, H - 50, 26, '#586579', 'center', '500');
  return cv;
}

export async function copyScoreImage(
  game: Game,
  gameNo: number
): Promise<{ copied: true } | { copied: false; dataUrl: string }> {
  const cv = createScoreCardCanvas(game, gameNo);
  try {
    const blobPromise = new Promise<Blob>((resolve, reject) => {
      cv.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('blob'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
    return { copied: true };
  } catch {
    return { copied: false, dataUrl: cv.toDataURL('image/png') };
  }
}
