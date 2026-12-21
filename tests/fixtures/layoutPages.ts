import type { WarpedPage } from '../../src/core/types';

type Edges = readonly [number, number, number, number];
type LayoutFixtureKind = 'spread' | 'printed' | 'sketch' | 'text';

export async function layoutPage(kind: LayoutFixtureKind) {
  const spread = kind === 'spread';
  const width = spread ? 1240 : 680;
  const height = 850;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = kind === 'printed' ? 'white' : '#fff9e9';
  ctx.fillRect(0, 0, width, height);
  if (spread) {
    ctx.fillStyle = '#e5decc';
    ctx.fillRect(615, 0, 10, height);
  }
  const text: Edges[] = [];
  const drawings: Edges[] = [];

  function paragraph(x: number, y: number, rtl = false, count = 4) {
    const lines = rtl ? [
      'נבדוק את היחידות לפני העתקת התוצאות.', 'הרשימה מתארת את שלבי העבודה במחברת.',
      'אפשר להשוות את הנתונים בשבוע הבא.', 'ההערה הבאה מסבירה מה השתנה בניסוי.',
    ] : [
      'Record each reading before moving to the next stage.', 'These notebook entries summarize a repeatable procedure.',
      'Check the units before comparing the measurements.', 'Review the observations against the original notes.',
    ];
    ctx.font = kind === 'sketch' ? 'italic 20px serif' : '20px serif';
    ctx.fillStyle = '#211f23';
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    for (const [index, line] of lines.slice(0, count).entries()) {
      const baseline = y + index * 27;
      const lineWidth = ctx.measureText(line).width;
      text.push([rtl ? x - lineWidth : x, baseline - 18, rtl ? x : x + lineWidth, baseline + 4]);
      ctx.fillText(line, x, baseline);
    }
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
  }

  function chart(x: number, y: number) {
    drawings.push([x, y, x + 440, y + 255]);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#eaf1f8';
    ctx.fillRect(0, 0, 440, 255);
    ctx.fillStyle = '#334567';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Weekly results', 158, 24);
    ctx.strokeStyle = '#263d54';
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D('M40 40 L40 215 L414 215'));
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = ['#36628d', '#aa5140', '#518759'][i % 3]!;
      const barHeight = 32 + (29 * i % 160);
      ctx.fillRect(54 + i * 49, 214 - barHeight, 34, barHeight);
      ctx.fillText(String(i + 1), 63 + i * 49, 240);
    }
    ctx.restore();
  }

  function sketch(x: number, y: number) {
    drawings.push([x, y, x + 421, y + 210]);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#28345c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D([
      'M2 37 Q65 33 101 37 L108 94 Q52 98 3 94 Z', 'M108 67 Q152 58 178 70 L167 61 M178 70 L163 77',
      'M179 68 L221 10 L273 72 L227 130 Z', 'M270 73 Q308 70 324 75 M324 75 L312 66 M324 75 L312 82',
      'M326 47 Q370 42 419 50 L414 105 Q368 112 325 105 Z', 'M225 130 Q209 180 167 190 Q78 212 56 98 M56 98 L53 113 M56 98 L65 110',
    ].join(' ')));
    ctx.restore();
  }

  paragraph(75, 120);
  paragraph(75, 250);
  if (kind === 'printed' || spread) chart(74, 360);
  if (kind === 'sketch') sketch(80, 374);
  if (kind === 'text') paragraph(75, 440);
  paragraph(75, 640);
  paragraph(75, 754, false, 3);
  if (spread) {
    paragraph(1170, 120, true);
    paragraph(1170, 250, true);
    sketch(700, 377);
    paragraph(1170, 628, true);
    paragraph(1170, 754, true, 3);
  }
  const png = await canvas.convertToBlob({ type: 'image/png' });
  const page: WarpedPage = { imageBytes: new Uint8Array(await png.arrayBuffer()), width, height, enhanceMode: 'original' };
  return { page, png, drawings, text };
}
