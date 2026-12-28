import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { PLATFORMS, fmtDate, fmtDateTime, fmtNum } from '../studentConstants.js';

export function exportStudentPdf(profile) {
  const pdf = new jsPDF();
  const studentName = profile?.fullName || 'Student';
  const roll = profile?.rollNumber || 'No Roll No';
  const meta = [profile?.branch, profile?.section ? 'Sec ' + profile.section : '', profile?.year ? 'Year ' + profile.year : '']
    .filter(Boolean).join(' · ') || 'Academic details pending';

  function header(title) {
    pdf.setFillColor(6, 27, 61).rect(0, 0, 210, 34, 'F');
    pdf.setTextColor(168, 215, 247).setFontSize(18).text('SkillBoard  /  ' + title, 14, 15);
    pdf.setFontSize(10).setTextColor(255).text(`${studentName}  |  ${roll}  |  ${meta}`, 14, 24);
    pdf.setFontSize(8).setTextColor(200, 225, 245).text('Synced: ' + fmtDateTime(profile?.lastSyncedAt), 14, 30);
  }

  function table(startY, head, body) {
    autoTable(pdf, {
      startY,
      head: [head],
      body,
      headStyles: { fillColor: [6, 27, 61] },
      styles: { fontSize: 9, cellPadding: 2.6 },
    });
    return pdf.lastAutoTable.finalY + 8;
  }

  header('Student Profile Report');
  let y = table(42, ['Metric', 'Value'], [
    ['Skill Score', fmtNum(profile?.skillScore)],
    ['Total Problems Solved', fmtNum(profile?.totalProblemsSolved)],
    ['Total Contests Attended', fmtNum(profile?.totalContestsAttended)],
    ['Best Active Streak', fmtNum(profile?.consistencyStreak) + ' days'],
  ]);

  const breakdown = profile?.scoreBreakdown || {};
  y = table(y, ['Score Component', 'Points'], [
    ['Problems Solved', fmtNum(breakdown.problems)],
    ['Contest Ratings', fmtNum(breakdown.ratings)],
    ['Contest Participation', fmtNum(breakdown.contests)],
    ['Consistency (Streak + Active Days)', fmtNum(breakdown.consistency)],
    ['GitHub Activity', fmtNum(breakdown.github)],
    ['HackerRank Badges & Stars', fmtNum(breakdown.hackerrank)],
  ]);

  table(y, ['Platform', 'Handle', 'Status', 'Solved / Repos', 'Rating / Stars', 'Contests'],
    PLATFORMS.map(metaItem => {
      const s = profile?.platformStats?.[metaItem.key] || {};
      const handle = profile?.[metaItem.key + 'Handle'] || '—';
      if (metaItem.key === 'github') {
        return [metaItem.name, handle, s.status || 'NOT_CONNECTED', `${fmtNum(s.repos)} repos`, `${fmtNum(s.stars)} stars`, '—'];
      }
      if (metaItem.key === 'hackerrank') {
        return [metaItem.name, handle, s.status || 'NOT_CONNECTED', `${fmtNum(s.badgesCount)} badges`, `${fmtNum(s.stars)} stars`, '—'];
      }
      if (metaItem.key === 'gfg') {
        return [metaItem.name, handle, s.status || 'NOT_CONNECTED', fmtNum(s.totalSolved), `Score ${fmtNum(s.codingScore)}`, '—'];
      }
      return [metaItem.name, handle, s.status || 'NOT_CONNECTED', fmtNum(s.totalSolved), fmtNum(s.currentRating), fmtNum(s.contestsAttended)];
    })
  );

  const contests = (profile?.contests || []).slice(0, 40);
  if (contests.length) {
    pdf.addPage();
    header('Contest History');
    table(42, ['Platform', 'Contest', 'Date', 'Rank', 'Rating', 'Delta'],
      contests.map(c => [
        c.platform?.toUpperCase() || '',
        c.contestName || '',
        fmtDate(c.contestDate),
        c.rank > 0 ? '#' + c.rank : '—',
        c.rating > 0 ? String(c.rating) : '—',
        c.ratingChange ? (c.ratingChange > 0 ? '+' + c.ratingChange : String(c.ratingChange)) : '0',
      ])
    );
  }

  pdf.save(`SkillBoard-${roll.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`);
}
