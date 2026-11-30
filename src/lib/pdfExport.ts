import { jsPDF } from 'jspdf';
import {
  AcademicAnalyticsReport,
  CohortComparisonRow,
  CohortDatasetState,
} from '../types/academic';

export interface ChartSnapshot {
  title: string;
  dataUrl: string;
  aspectRatio: number;
}

function inlineSvgStyles(origNode: Element, cloneNode: Element) {
  const computed = window.getComputedStyle(origNode);
  const el = cloneNode as HTMLElement | SVGElement;

  const props = [
    'fill',
    'fillOpacity',
    'stroke',
    'strokeWidth',
    'strokeDasharray',
    'strokeOpacity',
    'strokeLinecap',
    'strokeLinejoin',
    'opacity',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'textAnchor',
  ] as const;

  for (const p of props) {
    const val = computed[p];
    if (val) {
      if (p === 'fill' && val === 'currentColor') {
        el.style.fill = '#475569';
      } else if (p === 'stroke' && val === 'currentColor') {
        el.style.stroke = '#64748b';
      } else {
        (el.style as unknown as Record<string, string>)[p] = val;
      }
    }
  }

  const origChildren = origNode.children;
  const cloneChildren = cloneNode.children;
  for (let i = 0; i < origChildren.length && i < cloneChildren.length; i++) {
    inlineSvgStyles(origChildren[i], cloneChildren[i]);
  }
}

export async function svgElementToPngSnapshot(
  svg: SVGSVGElement,
  title: string
): Promise<ChartSnapshot | null> {
  const vb = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  const baseW = vb && vb.width > 0 ? vb.width : rect.width || 800;
  const baseH = vb && vb.height > 0 ? vb.height : rect.height || 340;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(baseW));
  clone.setAttribute('height', String(baseH));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${baseW} ${baseH}`);
  }
  inlineSvgStyles(svg, clone);

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(baseW * scale);
    canvas.height = Math.round(baseH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return {
      title,
      dataUrl: canvas.toDataURL('image/png'),
      aspectRatio: baseW / baseH,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface PdfGenerationInput {
  report: AcademicAnalyticsReport;
  chartSnapshots: ChartSnapshot[];
  excludeElectivePool: boolean;
  cohortState?: CohortDatasetState | null;
  cohortRows?: CohortComparisonRow[];
}

export function generateAcademicPdf({
  report,
  chartSnapshots,
  excludeElectivePool,
  cohortState,
  cohortRows = [],
}: PdfGenerationInput): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 16) {
      doc.addPage();
      y = margin;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 4.5;
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, margin, y);
      y += 4;
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageW - margin, y);
    y += 4.5;
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentW, 24, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('AcadMetric — Student Academic Record & Analytics Report', margin + 5, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${report.studentName}  |  ID: ${report.studentNo}  |  Programme: ${report.programme}`,
    margin + 5,
    y + 14.5
  );
  doc.setFontSize(8);
  doc.text(
    `Standing: ${report.honoursClassification}  |  Active Units: ${report.totalUnits} (${report.totalAttempts} registrations)  |  Generated: ${new Date().toISOString().slice(0, 10)}`,
    margin + 5,
    y + 20
  );
  y += 29;

  if (excludeElectivePool && report.erpAudit.unselectedElectiveCount > 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Portfolio scope note: ${report.erpAudit.unselectedElectiveCount} unselected Y5S1 elective slots (${report.erpAudit.unselectedElectiveCredits} credits) are excluded from pending load.`,
      margin,
      y
    );
    y += 5;
  }

  // KPI Strip (4 boxes)
  const kpiW = (contentW - 9) / 4;
  const kpis = [
    {
      label: 'Weighted Average',
      value: `${report.weightedAverage.toFixed(1)}%`,
      sub: `Unweighted ${report.unweightedMean.toFixed(1)}%`,
    },
    {
      label: 'Effective GPA',
      value: `${report.effectiveGpa.toFixed(2)}`,
      sub: '4.00 Scale',
    },
    {
      label: 'Graded Pass Rate',
      value: `${report.passRateOnGraded.toFixed(1)}%`,
      sub: `${report.passedCount}P / ${report.failedCount}F / ${report.incCount} INC`,
    },
    {
      label: 'Credits Cleared',
      value: `${report.earnedCredits} / ${report.totalCredits}`,
      sub: `${report.pendingCount} pending units`,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = margin + idx * (kpiW + 3);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, y, kpiW, 18, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 3, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(k.value, x + 3, y + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(k.sub, x + 3, y + 15.8);
  });
  y += 23;

  // Stage-by-Stage Academic Summary Table
  drawSectionHeading(
    'Curriculum Stage Performance Summary',
    'Credit-weighted averages, stage GPA, and unit outcomes across curriculum stages.'
  );

  const cols = [
    { label: 'Stage', x: margin + 1, align: 'left' as const },
    { label: 'Semester', x: margin + 16, align: 'left' as const },
    { label: 'Units', x: margin + 47, align: 'right' as const },
    { label: 'Pass/Fail/INC', x: margin + 74, align: 'right' as const },
    { label: 'Credits', x: margin + 98, align: 'right' as const },
    { label: 'Weighted Avg', x: margin + 124, align: 'right' as const },
    { label: 'Stage GPA', x: margin + 146, align: 'right' as const },
    { label: 'Pass Rate', x: margin + 168, align: 'right' as const },
    { label: 'Supp', x: pageW - margin - 1, align: 'right' as const },
  ];

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  cols.forEach((c) => doc.text(c.label, c.x, y + 0.5, { align: c.align }));
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  report.stageSummaries.forEach((st, idx) => {
    ensureSpace(6.5);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 3.5, contentW, 5.5, 'F');
    }
    doc.setTextColor(15, 23, 42);
    doc.text(st.stage, cols[0].x, y);
    doc.setTextColor(71, 85, 105);
    doc.text(st.semester || '—', cols[1].x, y);
    doc.text(`${st.totalUnits}`, cols[2].x, y, { align: 'right' });
    doc.text(`${st.passedUnits}/${st.failedUnits}/${st.incUnits}`, cols[3].x, y, { align: 'right' });
    doc.text(`${st.earnedCredits}/${st.totalCredits}`, cols[4].x, y, { align: 'right' });
    doc.setTextColor(15, 23, 42);
    doc.text(
      st.weightedMeanScore !== null ? `${st.weightedMeanScore.toFixed(1)}%` : 'Pending',
      cols[5].x,
      y,
      { align: 'right' }
    );
    doc.text(st.stageGpa !== null ? st.stageGpa.toFixed(2) : '—', cols[6].x, y, { align: 'right' });
    doc.text(st.passRate !== null ? `${st.passRate.toFixed(0)}%` : '—', cols[7].x, y, { align: 'right' });
    doc.text(`${st.supplementaryCount}`, cols[8].x, y, { align: 'right' });
    y += 5.5;
  });
  y += 5;

  // Domain Performance Breakdown (vector bars)
  drawSectionHeading(
    'Curriculum Domain Affinity & Grade Distribution',
    'Performance grouped by engineering domain and overall grade distribution.'
  );

  const sortedDomains = [...report.domainMetrics].sort(
    (a, b) => (b.weightedScore ?? 0) - (a.weightedScore ?? 0)
  );
  sortedDomains.forEach((d) => {
    ensureSpace(7.5);
    const score = d.weightedScore ?? 0;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(d.domain, margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${d.gradedUnits}/${d.totalUnits} graded · ${d.totalCredits} cr · Pass ${(d.passRate ?? 0).toFixed(0)}%`,
      margin + 60,
      y
    );

    const barX = margin + 126;
    const barW = 40;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, y - 2.6, barW, 2.8, 0.8, 0.8, 'F');
    if (score >= 55) doc.setFillColor(16, 185, 129);
    else if (score >= 45) doc.setFillColor(37, 99, 235);
    else doc.setFillColor(225, 29, 72);
    doc.roundedRect(barX, y - 2.6, Math.max(1.5, (Math.min(100, score) / 100) * barW), 2.8, 0.8, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(
      d.weightedScore !== null ? `${score.toFixed(1)}%` : 'Pending',
      pageW - margin,
      y,
      { align: 'right' }
    );
    y += 6.2;
  });

  // Grade Distribution Summary Strip
  ensureSpace(12);
  y += 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  const gradeStr = report.gradeDistribution
    .map((g) => `${g.grade}: ${g.count} (${g.credits} cr)`)
    .join('   |   ');
  doc.text(`Grade Breakdown:  ${gradeStr}`, margin, y);
  y += 8;

  // Embedded Analytics Charts Page
  if (chartSnapshots.length > 0) {
    doc.addPage();
    y = margin;
    drawSectionHeading(
      'Interactive Analytics & Visual Telemetry Charts',
      'Snapshot of trajectory forecasting, CAT-to-Exam correlation, stage outcomes, and cohort comparison.'
    );

    chartSnapshots.forEach((snap) => {
      const targetW = contentW;
      const targetH = Math.min(82, targetW / Math.max(1.1, snap.aspectRatio));
      ensureSpace(targetH + 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(snap.title, margin, y);
      y += 2.5;

      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, targetW, targetH);
      doc.addImage(snap.dataUrl, 'PNG', margin + 0.5, y + 0.5, targetW - 1, targetH - 1);
      y += targetH + 7;
    });
  }

  // Diagnostic Findings & Predictive Risk Page
  doc.addPage();
  y = margin;
  drawSectionHeading(
    'Automated Diagnostic Findings',
    'Statistical anomalies and risk signals extracted from the registration history.'
  );

  report.insights.forEach((ins) => {
    const lines = doc.splitTextToSize(ins.summary, contentW - 4);
    ensureSpace(8 + lines.length * 3.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${ins.title}`, margin, y);
    doc.setTextColor(37, 99, 235);
    doc.text(ins.metricLabel, pageW - margin, y, { align: 'right' });
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    doc.text(lines, margin, y);
    y += lines.length * 3.7 + 3;
  });

  // Predictive Risk Matrix (Top 16 unpassed/pending units)
  y += 2;
  drawSectionHeading(
    `Predictive Risk Matrix (${report.predictions.length} Unpassed / Pending Units)`,
    'Prerequisite-conditioned expected scores and pass probabilities.'
  );

  const pCols = [
    { label: 'Unit', x: margin + 1, align: 'left' as const },
    { label: 'Stage', x: margin + 22, align: 'left' as const },
    { label: 'Category', x: margin + 38, align: 'left' as const },
    { label: 'Pred Score', x: margin + 88, align: 'right' as const },
    { label: 'Pass Prob', x: margin + 109, align: 'right' as const },
    { label: 'Risk', x: margin + 127, align: 'left' as const },
    { label: 'Recommended Action', x: margin + 143, align: 'left' as const },
  ];

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 3.5, contentW, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(51, 65, 85);
  pCols.forEach((c) => doc.text(c.label, c.x, y + 0.5, { align: c.align }));
  y += 5.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  report.predictions.slice(0, 22).forEach((p, idx) => {
    ensureSpace(5.5);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 3.3, contentW, 5.2, 'F');
    }
    doc.setTextColor(15, 23, 42);
    doc.text(p.unit, pCols[0].x, y);
    doc.setTextColor(71, 85, 105);
    doc.text(p.stage, pCols[1].x, y);
    doc.text(p.category.slice(0, 22), pCols[2].x, y);
    doc.setTextColor(15, 23, 42);
    doc.text(`${p.predictedScore.toFixed(1)}%`, pCols[3].x, y, { align: 'right' });
    doc.text(`${p.passProbability}%`, pCols[4].x, y, { align: 'right' });
    if (p.riskLevel === 'Critical') doc.setTextColor(190, 18, 60);
    else if (p.riskLevel === 'High') doc.setTextColor(180, 83, 9);
    else if (p.riskLevel === 'Moderate') doc.setTextColor(37, 99, 235);
    else doc.setTextColor(5, 150, 105);
    doc.text(p.riskLevel, pCols[5].x, y);
    doc.setTextColor(71, 85, 105);
    const shortAction =
      p.recommendedAction.length > 34 ? `${p.recommendedAction.slice(0, 32)}...` : p.recommendedAction;
    doc.text(shortAction, pCols[6].x, y);
    y += 5.2;
  });

  // Optional Peer Comparison Table if cohort loaded
  if (cohortState && cohortRows.length > 0) {
    y += 5;
    drawSectionHeading(
      `Peer & Cohort Comparison (${cohortState.sourceLabel})`,
      'Curriculum stage comparison against cohort averages.'
    );
    cohortRows.forEach((cr) => {
      ensureSpace(5.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${cr.stage}: Student ${cr.studentMean !== null ? `${cr.studentMean.toFixed(1)}%` : 'Pending'} vs. Cohort ${
          cr.cohortMean !== null ? `${cr.cohortMean.toFixed(1)}%` : '—'
        }  |  Delta: ${
          cr.deltaScore !== null ? `${cr.deltaScore >= 0 ? '+' : ''}${cr.deltaScore.toFixed(1)}%` : '—'
        }  |  Pass Rate: ${cr.studentPassRate !== null ? `${cr.studentPassRate.toFixed(0)}%` : '—'} vs ${
          cr.cohortPassRate !== null ? `${cr.cohortPassRate.toFixed(0)}%` : '—'
        }`,
        margin,
        y
      );
      y += 5;
    });
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `AcadMetric Academic Record · ${report.studentName} (${report.studentNo}) · Page ${i} of ${totalPages}`,
      margin,
      pageH - 7
    );
  }

  const safeId = (report.studentNo || 'student').replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`AcadMetric_Report_${safeId}.pdf`);
}
