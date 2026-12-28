export default function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'items',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers = [];
  const windowStart = Math.max(1, safePage - 2);
  const windowEnd = Math.min(totalPages, safePage + 2);
  for (let i = windowStart; i <= windowEnd; i += 1) pageNumbers.push(i);

  return (
    <div className="sb-pagination" role="navigation" aria-label="Pagination">
      <span className="sb-muted">
        Showing <b>{start}–{end}</b> of <b>{totalItems}</b> {itemLabel}
      </span>
      <div className="sb-pagination-btns">
        <button
          type="button"
          className="sb-page-btn"
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          ← Prev
        </button>
        {windowStart > 1 && (
          <>
            <button type="button" className="sb-page-btn" onClick={() => onPageChange(1)}>1</button>
            {windowStart > 2 && <span className="sb-page-ellipsis">…</span>}
          </>
        )}
        {pageNumbers.map(n => (
          <button
            key={n}
            type="button"
            className={'sb-page-btn' + (n === safePage ? ' active' : '')}
            aria-current={n === safePage ? 'page' : undefined}
            onClick={() => onPageChange(n)}
          >
            {n}
          </button>
        ))}
        {windowEnd < totalPages && (
          <>
            {windowEnd < totalPages - 1 && <span className="sb-page-ellipsis">…</span>}
            <button type="button" className="sb-page-btn" onClick={() => onPageChange(totalPages)}>{totalPages}</button>
          </>
        )}
        <button
          type="button"
          className="sb-page-btn"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
