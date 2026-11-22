import * as XLSX from 'xlsx';
import { ReviewPaper } from '../types';

/**
 * Format a public web anchor URL with standard PDF fragment open parameters (e.g. #page=N)
 * or fallback to canonical DOI link so external collaborators on different machines
 * can directly jump to the exact source page.
 */
export function formatPublicPaperLink(paper: { doi_link?: string; doi?: string; id?: string }, page?: number | null): string {
  const doi = (paper as any).doi || (paper.doi_link ? paper.doi_link.replace(/^https?:\/\/doi\.org\//, '') : '');
  const rawId = paper.id || '';

  // 1. ArXiv Paper: direct public PDF with #page=N
  const arxivMatch = rawId.match(/(\d{4}\.\d{4,5}(?:v\d+)?)/) || (doi && doi.match(/10\.48550\/arxiv\.(\d{4}\.\d{4,5}(?:v\d+)?)/i));
  if (arxivMatch) {
    const arxivCode = arxivMatch[1];
    return page ? `https://arxiv.org/pdf/${arxivCode}.pdf#page=${page}` : `https://arxiv.org/abs/${arxivCode}`;
  }

  // 2. OpenAlex or DOI
  if (doi) {
    return `https://doi.org/${doi}`;
  }

  // 3. Fallback to existing doi_link or OpenAlex URL
  if (paper.doi_link && paper.doi_link.startsWith('http')) {
    return paper.doi_link;
  }

  return rawId ? `https://openalex.org/${rawId.replace(/^https?:\/\/openalex\.org\//, '')}` : 'N/A';
}

export function formatPapersForExport(papers: ReviewPaper[]) {
  return papers.map((p, index) => {
    const publicUrl = formatPublicPaperLink(p);
    return {
      '#': index + 1,
      'Title': p.title,
      'Year': p.year || 'N/A',
      'Authors': p.authors.join(', '),
      'Venue / Journal': p.venue || 'N/A',
      'Relevance Score (1-5)': p.relevance_score,
      'Triage Rationale': p.triage_rationale,
      'Core Problem': p.core_problem,
      'Methodology': p.methodology,
      'Key Findings': p.key_findings,
      'Research Gaps': p.research_gaps,
      'Critical Remarks': p.critical_remarks,
      'Evidence Provenance': p.pdf_downloaded ? 'Full-Text PDF Analyzed' : 'Abstract Fallback',
      'Collaborator Public Link': publicUrl,
      'Source': p.source,
    };
  });
}

export function exportToExcel(papers: ReviewPaper[], topic: string) {
  const formatted = formatPapersForExport(papers);
  const worksheet = XLSX.utils.json_to_sheet(formatted);

  // Set column widths
  const colWidths = [
    { wch: 4 },   // #
    { wch: 35 },  // Title
    { wch: 8 },   // Year
    { wch: 25 },  // Authors
    { wch: 20 },  // Venue
    { wch: 12 },  // Relevance
    { wch: 30 },  // Triage Rationale
    { wch: 35 },  // Core Problem
    { wch: 35 },  // Methodology
    { wch: 40 },  // Key Findings
    { wch: 35 },  // Research Gaps
    { wch: 35 },  // Critical Remarks
    { wch: 22 },  // Evidence Provenance
    { wch: 40 },  // Collaborator Public Link
    { wch: 12 },  // Source
  ];
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Literature Review');

  const sanitizedTopic = topic.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
  const fileName = `LitBuddy_${sanitizedTopic || 'Review'}_${new Date().toISOString().slice(0, 10)}.xlsx`;

  try {
    // SheetJS writeFile handles browser/native WebView download triggers reliably
    XLSX.writeFile(workbook, fileName);
  } catch (err) {
    console.warn('XLSX.writeFile fallback to Blob download:', err);
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

export function exportToCSV(papers: ReviewPaper[], topic: string) {
  const formatted = formatPapersForExport(papers);
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Literature Review');

  const sanitizedTopic = topic.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
  const fileName = `LitBuddy_${sanitizedTopic || 'Review'}_${new Date().toISOString().slice(0, 10)}.csv`;

  try {
    XLSX.writeFile(workbook, fileName, { bookType: 'csv' });
  } catch (err) {
    console.warn('XLSX.writeFile CSV fallback:', err);
    const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 1000);
  }
}
