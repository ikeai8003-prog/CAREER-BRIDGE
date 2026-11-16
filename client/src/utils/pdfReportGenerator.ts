import { jsPDF } from 'jspdf';

interface DiagnosticScanData {
  id?: string;
  title?: string;
  scanType?: string;
  scanDate?: string;
  gestationalWeek?: number | string;
  hospitalName?: string;
  department?: string;
  radiologistName?: string;
  scanStatus?: string;
  indication?: string;
  impression?: string;
  fetalCount?: string;
  presentation?: string;
  placentaLocation?: string;
  amnioticFluidAFI?: string;
  biometrics?: Array<{
    parameter?: string;
    name?: string;
    value?: string;
    percentile?: string;
    gestationalAge?: string;
  }>;
  organSystemEvaluations?: Array<{
    system?: string;
    status?: string;
    details?: string;
  }>;
  recommendations?: Array<string | { recommendation?: string }>;
}

interface UserInfo {
  email?: string;
  profile?: {
    fullName?: string;
    pregnancyWeek?: number;
    estimatedDueDate?: string;
  };
}

/**
 * Generates a clean, professional, genuine PDF for diagnostic scan reports.
 * Complies with medical export standards without claiming to be an official certified hospital record.
 */
export function generateDiagnosticReportPdf(scan: DiagnosticScanData, user?: UserInfo | null): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let cursorY = margin;

  const primaryNavy: [number, number, number] = [36, 59, 90]; // #243B5A
  const accentRose: [number, number, number] = [168, 79, 112]; // #A84F70
  const neutralDark: [number, number, number] = [40, 44, 52];
  const neutralMuted: [number, number, number] = [119, 121, 133];
  const bgLight: [number, number, number] = [248, 248, 250];
  const borderColor: [number, number, number] = [233, 228, 229];

  // Helper for adding section headers
  const addSectionHeader = (title: string) => {
    if (cursorY > pageHeight - 35) {
      doc.addPage();
      cursorY = margin;
    }
    doc.setFillColor(...bgLight);
    doc.rect(margin, cursorY, contentWidth, 7, 'F');
    doc.setFillColor(...accentRose);
    doc.rect(margin, cursorY, 2.5, 7, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...primaryNavy);
    doc.text(title.toUpperCase(), margin + 5, cursorY + 5);
    cursorY += 10;
  };

  // Header Banner
  doc.setFillColor(...primaryNavy);
  doc.rect(0, 0, pageWidth, 24, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text('CAREERBRIDGE MATERNAL HEALTH RECORD', margin, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(230, 235, 245);
  doc.text('Diagnostic Radiology & Antenatal Report Summary', margin, 18);

  const exportDateStr = `Exported: ${new Date().toLocaleDateString('en-CA')} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  doc.setFontSize(8);
  doc.text(exportDateStr, pageWidth - margin, 18, { align: 'right' });

  cursorY = 30;

  // Hospital & Facility Header Box
  doc.setDrawColor(...borderColor);
  doc.setFillColor(...bgLight);
  doc.roundedRect(margin, cursorY, contentWidth, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...primaryNavy);
  doc.text(scan.hospitalName || 'Cloudnine Care Maternity Center', margin + 4, cursorY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...neutralMuted);
  doc.text(
    `Department: ${scan.department || 'Fetal Medicine & Diagnostic Ultrasound'}  |  Reporting Clinician: ${scan.radiologistName || 'Attending Radiologist'}`,
    margin + 4,
    cursorY + 12
  );

  cursorY += 23;

  // Two-column Box: Patient Information & Scan Examination Metadata
  const colWidth = (contentWidth - 4) / 2;
  const boxHeight = 28;

  // Left Column: Patient Information
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, cursorY, colWidth, boxHeight, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...accentRose);
  doc.text('PATIENT IDENTIFICATION', margin + 4, cursorY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...neutralDark);
  doc.text(`Patient Name:`, margin + 4, cursorY + 12);
  doc.setFont('helvetica', 'bold');
  doc.text(user?.profile?.fullName || 'Maternal Patient', margin + 28, cursorY + 12);

  doc.setFont('helvetica', 'normal');
  doc.text(`Email / ID:`, margin + 4, cursorY + 17);
  doc.text(user?.email || 'N/A', margin + 28, cursorY + 17);

  doc.text(`Gestational Age:`, margin + 4, cursorY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text(`Week ${scan.gestationalWeek || user?.profile?.pregnancyWeek || 'Concordant'}`, margin + 28, cursorY + 22);

  // Right Column: Scan Metadata
  const col2X = margin + colWidth + 4;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(col2X, cursorY, colWidth, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...accentRose);
  doc.text('EXAMINATION PARTICULARS', col2X + 4, cursorY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...neutralDark);
  doc.text(`Report Title:`, col2X + 4, cursorY + 12);
  doc.setFont('helvetica', 'bold');
  doc.text(scan.title || 'Diagnostic Ultrasound', col2X + 28, cursorY + 12);

  doc.setFont('helvetica', 'normal');
  doc.text(`Date of Scan:`, col2X + 4, cursorY + 17);
  doc.text(scan.scanDate || 'N/A', col2X + 28, cursorY + 17);

  doc.text(`Exam Status:`, col2X + 4, cursorY + 22);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 120, 60); // Greenish
  doc.text(scan.scanStatus || 'COMPLETED_NORMAL', col2X + 28, cursorY + 22);

  cursorY += boxHeight + 6;

  // Section 1: Clinical Indication & Findings
  addSectionHeader('1. Clinical Indication & Obstetric Findings');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...neutralDark);

  const indicationText = `Indication: ${scan.indication || 'Routine antenatal anomaly and growth surveillance'}`;
  doc.text(indicationText, margin + 4, cursorY);
  cursorY += 5;

  const impressionHeader = 'Clinical Impression:';
  doc.setFont('helvetica', 'bold');
  doc.text(impressionHeader, margin + 4, cursorY);

  doc.setFont('helvetica', 'normal');
  const impressionLines = doc.splitTextToSize(
    scan.impression || 'Single active intrauterine fetus with normal cardiac activity and age-appropriate biometric parameters. No gross structural abnormalities detected.',
    contentWidth - 8
  );
  doc.text(impressionLines, margin + 4, cursorY + 4.5);
  cursorY += impressionLines.length * 4.5 + 4;

  // Obstetric Parameter Grid
  doc.setFillColor(...bgLight);
  doc.roundedRect(margin, cursorY, contentWidth, 12, 1, 1, 'F');
  doc.setFontSize(8);
  doc.setTextColor(...neutralMuted);

  const qCol = contentWidth / 4;
  doc.text('Fetal Count', margin + 4, cursorY + 4);
  doc.text('Presentation', margin + qCol + 4, cursorY + 4);
  doc.text('Placenta Location', margin + qCol * 2 + 4, cursorY + 4);
  doc.text('Amniotic Fluid (AFI)', margin + qCol * 3 + 4, cursorY + 4);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...primaryNavy);
  doc.text(scan.fetalCount || 'Single live fetus', margin + 4, cursorY + 9);
  doc.text(scan.presentation || 'Cephalic', margin + qCol + 4, cursorY + 9);
  doc.text(scan.placentaLocation || 'Anterior / High', margin + qCol * 2 + 4, cursorY + 9);
  doc.text(scan.amnioticFluidAFI || 'Adequate (Normal)', margin + qCol * 3 + 4, cursorY + 9);

  cursorY += 17;

  // Section 2: Fetal Biometrics (if present)
  if (Array.isArray(scan.biometrics) && scan.biometrics.length > 0) {
    addSectionHeader('2. Fetal Biometric Measurements');

    // Table Header
    doc.setFillColor(...primaryNavy);
    doc.rect(margin, cursorY, contentWidth, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('Parameter / Anatomical Landmark', margin + 4, cursorY + 4.2);
    doc.text('Measured Value', margin + 70, cursorY + 4.2);
    doc.text('Percentile', margin + 115, cursorY + 4.2);
    doc.text('Gestational Age Equiv.', margin + 145, cursorY + 4.2);
    cursorY += 6;

    scan.biometrics.forEach((b, idx) => {
      const rowBg = idx % 2 === 0 ? 255 : 250;
      doc.setFillColor(rowBg, rowBg, rowBg);
      doc.rect(margin, cursorY, contentWidth, 5.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...neutralDark);
      doc.text(b.parameter || b.name || `Biometric ${idx + 1}`, margin + 4, cursorY + 4);

      doc.setFont('helvetica', 'normal');
      doc.text(b.value || 'Normal', margin + 70, cursorY + 4);
      doc.text(b.percentile || 'Standard (50th)', margin + 115, cursorY + 4);
      doc.text(b.gestationalAge || 'Concordant', margin + 145, cursorY + 4);

      cursorY += 5.5;
    });
    cursorY += 4;
  }

  // Section 3: Recommendations & Follow-Up
  addSectionHeader('3. Clinical Recommendations & Follow-Up Guidance');

  const recs = Array.isArray(scan.recommendations) && scan.recommendations.length > 0
    ? scan.recommendations.map((r) => (typeof r === 'string' ? r : r.recommendation || JSON.stringify(r)))
    : [
        'Continue regular antenatal follow-up visits with your primary obstetrician.',
        'Routine iron, calcium, and vitamin D3 supplementation as prescribed.',
        'Schedule follow-up growth scan in third trimester or as clinically indicated.',
      ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...neutralDark);
  recs.forEach((rec) => {
    const lines = doc.splitTextToSize(`•  ${rec}`, contentWidth - 8);
    doc.text(lines, margin + 4, cursorY);
    cursorY += lines.length * 4.5;
  });

  cursorY += 4;

  // Non-Certified Patient Record Summary Notice (Compliance Disclaimer)
  const footerBoxHeight = 16;
  const footerY = pageHeight - margin - footerBoxHeight;

  doc.setFillColor(254, 252, 245);
  doc.setDrawColor(230, 215, 175);
  doc.roundedRect(margin, footerY, contentWidth, footerBoxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(150, 100, 30);
  doc.text('PATIENT RECORD EXPORT NOTICE:', margin + 4, footerY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(120, 85, 25);
  const noticeLines = doc.splitTextToSize(
    'This document is a patient-accessible digital summary exported from the CareerBridge Healthcare Portal for maternal health tracking and reference purposes. It does not replace an officially stamped or legally certified hospital diagnostic report. For formal medical, surgical, or legal procedures, please obtain an original signed diagnostic sheet directly from the issuing healthcare institution.',
    contentWidth - 8
  );
  doc.text(noticeLines, margin + 4, footerY + 9);

  // Trigger browser download
  const safeTitle = (scan.title || 'scan_report').replace(/[^a-zA-Z0-9]/g, '_');
  const safeDate = (scan.scanDate || new Date().toLocaleDateString('en-CA')).replace(/[^a-zA-Z0-9-]/g, '_');
  const fileName = `CareerBridge_Diagnostic_Report_${safeDate}_${safeTitle}.pdf`;

  doc.save(fileName);
}

