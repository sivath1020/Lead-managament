export const ROSTER_PAGE_SIZE = 20;

interface RosterPaginationProps {
  page: number;
  total: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
}

export default function RosterPagination({ page, total, itemLabel, onPageChange }: RosterPaginationProps) {
  const pageCount = Math.ceil(total / ROSTER_PAGE_SIZE);
  const first = total === 0 ? 0 : (page - 1) * ROSTER_PAGE_SIZE + 1;
  const last = Math.min(page * ROSTER_PAGE_SIZE, total);
  const buttonClass = "border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50";

  return (
    <nav aria-label={`${itemLabel} pagination`} className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
      <span aria-live="polite">Showing {first}–{last} of {total} {itemLabel}</span>
      {pageCount > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={buttonClass} disabled={page === 1} onClick={() => onPageChange(page - 1)}>Previous</button>
          <span>Page {page} of {pageCount}</span>
          <button type="button" className={buttonClass} disabled={page === pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
        </div>
      )}
    </nav>
  );
}
