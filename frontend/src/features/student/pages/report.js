import { jsPDF } from 'jspdf';
import { PLATFORMS, fmtDate, fmtNum, initialsOf } from '../studentConstants.js';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 12;
const CONTENT_W = PAGE_W - MARGIN * 2; // 186mm
const BOTTOM_LIMIT = PAGE_H - 16;

// Brand palette inspired by clean royal-blue institutional profile cards
const BLUE_MAIN = [13, 77, 161];
const BLUE_LIGHT = [45, 110, 194];
const BLUE_SOFT = [235, 242, 252];
const BLUE_BORDER = [212, 226, 243];
const CARD_WHITE_BORDER = [219, 230, 243];
const TEXT_DARK = [15, 23, 42];
const TEXT_MUTED = [71, 85, 105];
const TEXT_SUB = [100, 116, 139];

function safePdfText(value) {
  return String(value ?? '')
    .replace(/★/g, ' Stars')
    .replace(/☆/g, '')
    .replace(/→/g, '->')
    .replace(/↗/g, '')
    .replace(/·/g, '|')
    .replace(/•/g, '|')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function drawRoundedShadow(pdf, x, y, w, h, r, fillRgb, borderRgb = null) {
  // Subtle drop shadow
  pdf.setFillColor(226, 234, 245);
  pdf.roundedRect(x, y + 0.9, w, h, r, r, 'F');
  pdf.setFillColor(...fillRgb);
  if (borderRgb) {
    pdf.setDrawColor(...borderRgb);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(x, y, w, h, r, r, 'FD');
  } else {
    pdf.roundedRect(x, y, w, h, r, r, 'F');
  }
}

function drawInstitutionalHeader(pdf, generatedDate) {
  const y = 8;
  const h = 17.5;
  drawRoundedShadow(pdf, MARGIN, y, CONTENT_W, h, 3, [255, 255, 255], CARD_WHITE_BORDER);

  // Clean vector crest for RVR & JC
  const cx = MARGIN + 9.5;
  const cy = y + h / 2;
  pdf.setFillColor(...BLUE_MAIN);
  pdf.circle(cx, cy, 5.8, 'F');
  pdf.setDrawColor(168, 215, 247);
  pdf.setLineWidth(0.5);
  pdf.circle(cx, cy, 4.5, 'S');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.8);
  pdf.setTextColor(255, 255, 255);
  pdf.text('R&J', cx, cy + 0.9, { align: 'center' });

  // College title & subtitle
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12.2);
  pdf.setTextColor(...BLUE_MAIN);
  pdf.text('RVR & JC COLLEGE OF ENGINEERING', MARGIN + 18.5, y + 7.9);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(...TEXT_MUTED);
  pdf.text('Autonomous  |  Chowdavaram, Guntur  |  SkillKrama Coding & Achievements Profile', MARGIN + 18.5, y + 12.7);

  // Right-side badge
  const pillW = 42;
  const pillX = MARGIN + CONTENT_W - pillW - 4.5;
  pdf.setFillColor(...BLUE_SOFT);
  pdf.setDrawColor(...BLUE_BORDER);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(pillX, y + 3.0, pillW, 5.8, 2.9, 2.9, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.5);
  pdf.setTextColor(...BLUE_MAIN);
  pdf.text('SKILLKRAMA REPORT', pillX + pillW / 2, y + 6.9, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.7);
  pdf.setTextColor(...TEXT_SUB);
  pdf.text(safePdfText(generatedDate), pillX + pillW / 2, y + 13.4, { align: 'center' });

  return y + h + 4;
}

function drawHeroCard(pdf, profile, y) {
  const h = 38.5;
  // Clean single royal-blue rounded card (uniform, zero seam, matching reference)
  pdf.setFillColor(...BLUE_MAIN);
  pdf.roundedRect(MARGIN, y, CONTENT_W, h, 4.5, 4.5, 'F');

  // Avatar circle
  const initials = safePdfText(initialsOf(profile?.fullName || 'Student')) || 'S';
  const avX = MARGIN + 16;
  const avY = y + 12.5;
  pdf.setFillColor(...BLUE_LIGHT);
  pdf.circle(avX, avY, 9.2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.2);
  pdf.setTextColor(255, 255, 255);
  pdf.text(initials, avX, avY + 1.6, { align: 'center' });

  // Student name (auto-scaled so long names stay on one clean line)
  const studentName = safePdfText(profile?.fullName || 'Student');
  const maxNameW = CONTENT_W - 38;
  let nameSize = 16.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(nameSize);
  while (nameSize > 10.5 && pdf.getTextWidth(studentName) > maxNameW) {
    nameSize -= 0.5;
    pdf.setFontSize(nameSize);
  }
  pdf.setTextColor(255, 255, 255);
  pdf.text(studentName, MARGIN + 31, y + 11.2);

  // Roll number pill
  const roll = safePdfText(profile?.rollNumber || 'No Roll Number');
  pdf.setFontSize(7.8);
  const pillW = Math.max(27, pdf.getTextWidth(roll) + 10);
  pdf.setFillColor(...BLUE_LIGHT);
  pdf.roundedRect(MARGIN + 31, y + 14.3, pillW, 5.8, 2.9, 2.9, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.text(roll, MARGIN + 31 + pillW / 2, y + 18.2, { align: 'center' });

  // Subtle divider above metadata row
  pdf.setDrawColor(68, 124, 200);
  pdf.setLineWidth(0.25);
  pdf.line(MARGIN + 7, y + 23.2, MARGIN + CONTENT_W - 7, y + 23.2);

  // 5-column metadata row
  const fields = [
    ['College', 'RVR & JC'],
    ['Branch', safePdfText(profile?.branch || '-')],
    ['Section', safePdfText(profile?.section || '-')],
    ['Year', profile?.year ? String(profile.year) : '-'],
    ['CGPA', profile?.cgpa !== null && profile?.cgpa !== undefined ? `${Number(profile.cgpa).toFixed(2)} / 10` : '-'],
  ];
  const colW = (CONTENT_W - 14) / fields.length;
  fields.forEach(([label, val], idx) => {
    const x = MARGIN + 7 + idx * colW;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(196, 222, 252);
    pdf.text(label, x, y + 28.4);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.0);
    pdf.setTextColor(255, 255, 255);
    pdf.text(val, x, y + 33.6);
  });

  return y + h + 4.5;
}

function drawKpiRow(pdf, profile, rank, totalStudents, y) {
  const kpis = [
    { label: 'Total Problems', value: fmtNum(profile?.totalProblemsSolved || 0) },
    { label: 'Total Contests', value: fmtNum(profile?.totalContestsAttended || 0) },
    { label: 'Skill Score', value: fmtNum(profile?.skillScore || 0) },
  ];
  if (rank != null && rank > 0) {
    kpis.push({
      label: totalStudents > 0 ? `College Rank (of ${fmtNum(totalStudents)})` : 'College Rank',
      value: `#${rank}`,
    });
  }

  const gap = 4.5;
  const cardW = (CONTENT_W - gap * (kpis.length - 1)) / kpis.length;
  const h = 18.5;

  kpis.forEach((k, idx) => {
    const x = MARGIN + idx * (cardW + gap);
    drawRoundedShadow(pdf, x, y, cardW, h, 3, [255, 255, 255], CARD_WHITE_BORDER);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(kpis.length === 4 ? 15.0 : 17.0);
    pdf.setTextColor(...BLUE_MAIN);
    pdf.text(safePdfText(k.value), x + cardW / 2, y + 9.4, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.4);
    pdf.setTextColor(...TEXT_MUTED);
    pdf.text(safePdfText(k.label), x + cardW / 2, y + 14.6, { align: 'center' });
  });

  return y + h + 4.5;
}

function hexToRgb(hex, fallback = BLUE_MAIN) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function codechefStarLabel(s) {
  const raw = String(s?.rankLabel || '').trim();
  const match = raw.match(/^([1-7])\s*★?$/);
  if (match) return `${match[1]} Star${match[1] === '1' ? '' : 's'}`;
  if (raw) return safePdfText(raw);
  const rating = Number(s?.currentRating || 0);
  if (rating <= 0) return '-';
  const stars = rating >= 2500 ? 7
    : rating >= 2200 ? 6
      : rating >= 2000 ? 5
        : rating >= 1800 ? 4
          : rating >= 1600 ? 3
            : rating >= 1400 ? 2
              : 1;
  return `${stars} Star${stars === 1 ? '' : 's'}`;
}

function statusPillStyle(status) {
  const st = String(status || '').toUpperCase();
  if (st === 'ERROR') return { label: 'Error', bg: [255, 231, 234], fg: [158, 28, 43] };
  if (st === 'PENDING') return { label: 'Pending', bg: [255, 243, 219], fg: [146, 86, 0] };
  if (st === 'LINKED') return { label: 'Linked', bg: [232, 243, 252], fg: [15, 86, 141] };
  return { label: 'Synced', bg: [227, 247, 238], fg: [8, 99, 66] };
}

function buildPlatformCardContent(meta, profile) {
  const s = profile?.platformStats?.[meta.key] || {};
  const handle = profile?.[meta.key + 'Handle'] || '';
  const accent = hexToRgb(meta.color);
  const status = statusPillStyle(s.status || (meta.mode === 'link' ? 'LINKED' : 'SYNCED'));
  const base = {
    title: safePdfText(meta.name),
    short: safePdfText(meta.short || meta.key.slice(0, 2).toUpperCase()),
    accent,
    status,
    handle: handle ? `@${safePdfText(handle)}` : '',
    primaryUnit: '',
  };

  switch (meta.key) {
    case 'leetcode':
      return {
        ...base,
        title: 'LeetCode',
        accent: [245, 158, 11],
        subtitle: 'Problems Solved',
        value: fmtNum(s.totalSolved || 0),
        statsPairs: [
          ['Easy', fmtNum(s.easySolved || 0)],
          ['Medium', fmtNum(s.mediumSolved || 0)],
          ['Hard', fmtNum(s.hardSolved || 0)],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rating', s.currentRating > 0 ? fmtNum(s.currentRating) : '-'],
          ['Highest', s.maxRating > 0 ? fmtNum(s.maxRating) : '-'],
        ],
      };
    case 'codechef':
      return {
        ...base,
        title: 'CodeChef',
        accent: [234, 88, 12],
        subtitle: 'Problems Solved',
        value: fmtNum(s.totalSolved || 0),
        statsPairs: [
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rating', s.currentRating > 0 ? fmtNum(s.currentRating) : '-'],
          ['Stars / Tier', codechefStarLabel(s)],
          ['Highest', s.maxRating > 0 ? fmtNum(s.maxRating) : '-'],
        ],
      };
    case 'codeforces':
      return {
        ...base,
        title: 'Codeforces',
        accent: [29, 114, 184],
        subtitle: 'Current Rating',
        value: s.currentRating > 0 ? fmtNum(s.currentRating) : '-',
        statsPairs: [
          ['Solved', fmtNum(s.totalSolved || 0)],
          ['Max Rating', s.maxRating > 0 ? fmtNum(s.maxRating) : '-'],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rank / Tier', safePdfText(s.rankLabel || '-')],
          ['Active Days', fmtNum(s.activeDays || 0)],
          ['Streak', `${fmtNum(s.currentStreak || 0)}d`],
        ],
      };
    case 'gfg':
      return {
        ...base,
        title: 'GeeksforGeeks',
        accent: [22, 163, 74],
        subtitle: 'Problems Solved',
        value: fmtNum(s.totalSolved || 0),
        statsPairs: [
          ['School', fmtNum(s.schoolSolved || 0)],
          ['Basic', fmtNum(s.basicSolved || 0)],
          ['Easy', fmtNum(s.easySolved || 0)],
          ['Medium', fmtNum(s.mediumSolved || 0)],
          ['Hard', fmtNum(s.hardSolved || 0)],
          ['Score', fmtNum(s.codingScore || 0)],
        ],
      };
    case 'hackerrank': {
      const badgePairs = (s.badges || []).slice(0, 6).map(b => [
        safePdfText(b.name),
        `${Number(b.stars || 0)} Star${Number(b.stars || 0) === 1 ? '' : 's'}`,
      ]);
      return {
        ...base,
        title: 'HackerRank',
        accent: [5, 150, 105],
        subtitle: `${fmtNum(s.stars || 0)} Total Stars`,
        value: fmtNum(s.badgesCount || 0),
        primaryUnit: 'Badges',
        statsPairs: badgePairs.length
          ? badgePairs
          : [
              ['Total Stars', fmtNum(s.stars || 0)],
              ['Badges', fmtNum(s.badgesCount || 0)],
              ['Solved', fmtNum(s.totalSolved || 0)],
            ],
      };
    }
    case 'github':
      return {
        ...base,
        title: 'GitHub',
        accent: [24, 23, 23],
        subtitle: 'Public Repositories',
        value: fmtNum(s.repos || 0),
        statsPairs: [
          ['Contributions', fmtNum(s.contributions || 0)],
          ['Total Stars', fmtNum(s.stars || 0)],
          ['Followers', fmtNum(s.followers || 0)],
          ['Commits', fmtNum(s.recentCommits || 0)],
          ['Active Days', fmtNum(s.activeDays || 0)],
          ['Streak', `${fmtNum(s.currentStreak || 0)}d`],
        ],
      };
    case 'codewars':
      return {
        ...base,
        title: 'Codewars',
        accent: [177, 54, 30],
        subtitle: 'Kata Completed',
        value: fmtNum(s.totalSolved || 0),
        statsPairs: [
          ['Rank', safePdfText(s.rankLabel || '-')],
          ['Honor', fmtNum(s.codingScore || 0)],
          ['Score', s.currentRating > 0 ? fmtNum(s.currentRating) : '-'],
          ['Authored', fmtNum(s.badgesCount || 0)],
        ],
      };
    case 'atcoder':
      return {
        ...base,
        title: 'AtCoder',
        accent: [15, 23, 42],
        subtitle: 'Current Rating',
        value: s.currentRating > 0 ? fmtNum(s.currentRating) : fmtNum(s.totalSolved || 0),
        statsPairs: [
          ['AC Solved', fmtNum(s.totalSolved || 0)],
          ['Max Rating', s.maxRating > 0 ? fmtNum(s.maxRating) : '-'],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rank / Tier', safePdfText(s.rankLabel || '-')],
        ],
      };
    default:
      return {
        ...base,
        subtitle: safePdfText(meta.category || 'Coding Platform'),
        value: 'Linked',
        statsPairs: [
          ['Category', safePdfText(meta.category || 'Coding')],
          ['Tracking', 'Profile Link'],
        ],
      };
  }
}

function drawPlatformCard(pdf, x, y, w, h, card) {
  // Clean white card with subtle shadow + colored left accent bar (matches web PlatformActiveCard)
  drawRoundedShadow(pdf, x, y, w, h, 3, [255, 255, 255], CARD_WHITE_BORDER);

  // Left accent bar
  pdf.setFillColor(...card.accent);
  pdf.roundedRect(x, y, 2.6, h, 1.3, 1.3, 'F');
  pdf.rect(x + 1.3, y, 1.3, h, 'F');

  const padL = 6.2;
  const padR = 5.0;
  const innerW = w - padL - padR;

  // Top row: Name + subtitle (left) and short platform icon badge (right)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(6, 27, 61);
  pdf.text(card.title, x + padL, y + 6.0);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.8);
  pdf.setTextColor(91, 114, 138);
  pdf.text(card.subtitle, x + padL, y + 9.4);

  const badgeBox = 8.0;
  const bx = x + w - padR - badgeBox;
  const by = y + 3.0;
  pdf.setFillColor(244, 248, 253);
  pdf.setDrawColor(227, 238, 248);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(bx, by, badgeBox, badgeBox, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(card.short.length > 2 ? 5.5 : 6.3);
  pdf.setTextColor(...card.accent);
  pdf.text(card.short, bx + badgeBox / 2, by + 5.0, { align: 'center' });

  // Metric row: bold primary stat (+ optional unit) and status pill on right
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15.5);
  pdf.setTextColor(6, 27, 61);
  const valText = safePdfText(card.value);
  pdf.text(valText, x + padL, y + 16.4);
  if (card.primaryUnit) {
    const valW = pdf.getTextWidth(valText);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(82, 109, 136);
    pdf.text(card.primaryUnit, x + padL + valW + 1.8, y + 16.1);
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.4);
  const stLabel = card.status.label;
  const stW = Math.max(13.0, pdf.getTextWidth(stLabel) + 5.2);
  const stX = x + w - padR - stW;
  const stY = y + 12.3;
  pdf.setFillColor(...card.status.bg);
  pdf.roundedRect(stX, stY, stW, 4.7, 2.35, 2.35, 'F');
  pdf.setTextColor(...card.status.fg);
  pdf.text(stLabel, stX + stW / 2, stY + 3.2, { align: 'center' });

  // Divider
  pdf.setDrawColor(232, 240, 248);
  pdf.setLineWidth(0.28);
  pdf.line(x + padL, y + 19.0, x + w - padR, y + 19.0);

  // 2-column key-value stat grid (matches web .sb-active-kv-grid)
  const colGap = 6.0;
  const colW = (innerW - colGap) / 2;
  const pairs = card.statsPairs || [];
  let rowY = y + 22.8;
  for (let i = 0; i < pairs.length; i += 2) {
    const rowItems = [pairs[i], pairs[i + 1]];
    rowItems.forEach((entry, colIdx) => {
      if (!entry) return;
      const [label, value] = entry;
      const cx = x + padL + colIdx * (colW + colGap);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.6);
      const valStr = safePdfText(value);
      const valWidth = pdf.getTextWidth(valStr);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.6);
      let lblStr = safePdfText(label);
      const maxLblW = Math.max(8, colW - valWidth - 2.0);
      while (lblStr.length > 3 && pdf.getTextWidth(lblStr) > maxLblW) {
        lblStr = `${lblStr.slice(0, -2)}..`;
      }

      pdf.setTextColor(91, 114, 138);
      pdf.text(lblStr, cx, rowY);

      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(6, 27, 61);
      pdf.text(valStr, cx + colW, rowY, { align: 'right' });
    });
    rowY += 3.9;
  }

  // Handle hint line at bottom with crisp breathing room
  if (card.handle) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(18, 101, 151);
    pdf.text(card.handle, x + padL, y + h - 3.0);
  }
}

function drawSectionBlock(pdf, title, items, startY, renderHeight, renderItem, ensureSpace) {
  if (!items.length) return startY;

  let y = ensureSpace(startY, 26);
  let blockTop = y;
  let cursor = y + 12.5;
  let drawnInCurrentBlock = [];

  const flushBackground = (top, totalH, headerTitle, countSuffix) => {
    pdf.setFillColor(...BLUE_SOFT);
    pdf.setDrawColor(...BLUE_BORDER);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(MARGIN, top, CONTENT_W, totalH, 3, 3, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.8);
    pdf.setTextColor(...BLUE_MAIN);
    pdf.text(`${headerTitle}${countSuffix}`, MARGIN + 5.5, top + 7.6);
  };

  // Paginate items into chunks that fit cleanly without ever splitting an item
  const chunks = [];
  let current = [];
  let simY = y;
  let simCursor = simY + 11.5;

  for (let i = 0; i < items.length; i += 1) {
    const ih = renderHeight(items[i]);
    if (current.length > 0 && simCursor + ih + 4 > BOTTOM_LIMIT) {
      chunks.push({ top: simY, items: current, endY: simCursor });
      simY = MARGIN + 2; // next page start
      simCursor = simY + 11.5;
      current = [];
    }
    current.push({ item: items[i], height: ih });
    simCursor += ih + 2.5;
  }
  if (current.length > 0) {
    chunks.push({ top: simY, items: current, endY: simCursor });
  }

  // Render each chunk onto its own continuous rounded card
  chunks.forEach((chunk, chunkIdx) => {
    if (chunkIdx > 0) {
      pdf.addPage();
    }
    const topY = chunkIdx === 0 ? blockTop : chunk.top;
    const totalH = chunk.items.reduce((sum, x) => sum + x.height + 2.5, 0) + 12.5;
    flushBackground(topY, totalH, title, chunkIdx === 0 ? '' : ' (cont.)');

    cursor = topY + 12;
    chunk.items.forEach(({ item, height }, idx) => {
      renderItem(item, MARGIN + 5.5, cursor, CONTENT_W - 11);
      if (idx < chunk.items.length - 1) {
        pdf.setDrawColor(210, 224, 241);
        pdf.setLineWidth(0.2);
        pdf.line(MARGIN + 5.5, cursor + height + 0.6, MARGIN + CONTENT_W - 5.5, cursor + height + 0.6);
      }
      cursor += height + 2.5;
    });
    drawnInCurrentBlock.push(topY + totalH);
  });

  return (drawnInCurrentBlock[drawnInCurrentBlock.length - 1] || y) + 3.8;
}

export function exportStudentPdf(profile, options = {}) {
  const {
    achievements = [],
    projects = [],
    rank = null,
    totalStudents = 0,
  } = options;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  function ensureSpace(currentY, needed) {
    if (currentY + needed > BOTTOM_LIMIT) {
      pdf.addPage();
      return MARGIN + 2;
    }
    return currentY;
  }

  // Page 1 header, hero card, and KPI strip
  let y = drawInstitutionalHeader(pdf, generatedDate);
  y = drawHeroCard(pdf, profile, y);
  y = drawKpiRow(pdf, profile, rank, totalStudents, y);

  // Connected platform cards (2-column grid, auto-height matched per row)
  const connected = PLATFORMS.filter(p => Boolean(profile?.[p.key + 'Handle']));
  if (connected.length === 0) {
    drawRoundedShadow(pdf, MARGIN, y, CONTENT_W, 18, 3, BLUE_SOFT, BLUE_BORDER);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...BLUE_MAIN);
    pdf.text('No Coding Platforms Connected Yet', MARGIN + 6, y + 7.5);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...TEXT_MUTED);
    pdf.text('Connect LeetCode, CodeChef, Codeforces, GeeksforGeeks, HackerRank, or GitHub to populate this report.', MARGIN + 6, y + 13);
    y += 23.5;
  } else {
    const gap = 5.5;
    const cardW = (CONTENT_W - gap) / 2;
    const cards = connected.map(meta => buildPlatformCardContent(meta, profile));

    for (let i = 0; i < cards.length; i += 2) {
      const left = cards[i];
      const right = cards[i + 1] || null;

      const measureHeight = (c) => {
        const rows = Math.ceil((c.statsPairs?.length || 0) / 2);
        return Math.max(31, 20.6 + rows * 3.9 + (c.handle ? 6.2 : 1.5));
      };

      const isSoloLast = !right;
      const wLeft = isSoloLast ? CONTENT_W : cardW;
      const h = right
        ? Math.max(measureHeight(left), measureHeight(right))
        : measureHeight(left);

      y = ensureSpace(y, h + 1);
      drawPlatformCard(pdf, MARGIN, y, wLeft, h, left);
      if (right) {
        drawPlatformCard(pdf, MARGIN + cardW + gap, y, cardW, h, right);
      }
      y += h + 3.4;
    }
  }

  // Split Achievements and Learning Certificates cleanly
  const achOnly = achievements.filter(a => a.category !== 'CERTIFICATION');
  const certOnly = achievements.filter(a => a.category === 'CERTIFICATION');

  const renderRecordSection = (title, items, fallbackLabel) => {
    if (!items.length) return;
    const innerW = CONTENT_W - 11;
    const measureRow = (a) => {
      const titleLine = safePdfText(a.organizer ? `${a.title} - ${a.organizer}` : a.title);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.8);
      const titleLines = pdf.splitTextToSize(titleLine, innerW);

      let descLines = [];
      if (a.description) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.3);
        descLines = pdf.splitTextToSize(safePdfText(a.description), innerW).slice(0, 2);
      }
      return 3.2 + titleLines.length * 3.8 + 4.0 + (descLines.length ? descLines.length * 3.4 + 1.0 : 0);
    };

    y = drawSectionBlock(
      pdf,
      `${title} (${items.length})`,
      items,
      y,
      measureRow,
      (a, x, rowY, w) => {
        const titleLine = safePdfText(a.organizer ? `${a.title} - ${a.organizer}` : a.title);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.8);
        pdf.setTextColor(...TEXT_DARK);
        const titleLines = pdf.splitTextToSize(titleLine, w);
        pdf.text(titleLines, x, rowY + 3.2);
        let nextY = rowY + 3.2 + titleLines.length * 3.8;

        const metaLine = safePdfText([
          a.position || fallbackLabel,
          a.achievedOn ? fmtDate(a.achievedOn) : '',
          a.hasCertificatePdf ? 'Certificate PDF Attached' : '',
        ].filter(Boolean).join('  |  '));
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(...TEXT_MUTED);
        pdf.text(metaLine, x, nextY + 0.4);
        nextY += 3.8;

        if (a.description) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.3);
          pdf.setTextColor(...TEXT_SUB);
          const descLines = pdf.splitTextToSize(safePdfText(a.description), w).slice(0, 2);
          pdf.text(descLines, x, nextY + 0.2);
        }
      },
      ensureSpace
    );
  };

  renderRecordSection('Achievements', achOnly, 'Merit');
  renderRecordSection('Certificates', certOnly, 'Certification');

  // Projects section (no mid-row page splits)
  if (projects.length > 0) {
    const innerW = CONTENT_W - 11;
    const formatProjectHeading = (p) => {
      const stack = Array.isArray(p.techStack) && p.techStack.length ? `  [${safePdfText(p.techStack.join(', '))}]` : '';
      return safePdfText(`${p.title || 'Project'}${stack}`);
    };
    const formatProjectLinks = (p) => {
      const linkParts = [];
      if (p.repoUrl) linkParts.push(`GitHub: ${safePdfText(p.repoUrl)}`);
      if (p.liveUrl) linkParts.push(`Live: ${safePdfText(p.liveUrl)}`);
      return linkParts.join('  |  ');
    };
    const measureProject = (p) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.8);
      const headingLines = pdf.splitTextToSize(formatProjectHeading(p), innerW);

      let sumLines = [];
      if (p.summary) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.4);
        sumLines = pdf.splitTextToSize(safePdfText(p.summary), innerW).slice(0, 2);
      }

      const linksText = formatProjectLinks(p);
      let linkLines = [];
      if (linksText) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.1);
        linkLines = pdf.splitTextToSize(linksText, innerW).slice(0, 2);
      }

      return 3.2 + headingLines.length * 3.8 + (sumLines.length ? sumLines.length * 3.4 + 0.9 : 0) + (linkLines.length ? linkLines.length * 3.2 + 0.8 : 0);
    };

    y = drawSectionBlock(
      pdf,
      `Projects (${projects.length})`,
      projects,
      y,
      measureProject,
      (p, x, rowY, w) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.8);
        pdf.setTextColor(...TEXT_DARK);
        const headingLines = pdf.splitTextToSize(formatProjectHeading(p), w);
        pdf.text(headingLines, x, rowY + 3.2);
        let nextY = rowY + 3.2 + headingLines.length * 3.8;

        if (p.summary) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.4);
          pdf.setTextColor(...TEXT_MUTED);
          const sumLines = pdf.splitTextToSize(safePdfText(p.summary), w).slice(0, 2);
          pdf.text(sumLines, x, nextY);
          nextY += sumLines.length * 3.4 + 0.9;
        }

        const linksText = formatProjectLinks(p);
        if (linksText) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7.1);
          pdf.setTextColor(...BLUE_MAIN);
          const linkLines = pdf.splitTextToSize(linksText, w).slice(0, 2);
          pdf.text(linkLines, x, nextY);
        }
      },
      ensureSpace
    );
  }

  // Footer on every page
  const pageCount = pdf.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    pdf.setPage(p);
    pdf.setDrawColor(...BLUE_BORDER);
    pdf.setLineWidth(0.25);
    pdf.line(MARGIN, PAGE_H - 11.5, PAGE_W - MARGIN, PAGE_H - 11.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...TEXT_SUB);
    pdf.text('Generated by SkillKrama  |  RVR & JC College of Engineering', MARGIN, PAGE_H - 7.5);
    pdf.text(`Page ${p} of ${pageCount}`, PAGE_W - MARGIN, PAGE_H - 7.5, { align: 'right' });
  }

  const fileTag = (profile?.rollNumber || profile?.fullName || 'Student').replace(/[^A-Za-z0-9_-]/g, '_');
  pdf.save(`SkillKrama-${fileTag}.pdf`);
}
