import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Inbox, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';

function getResponsiveColumnClass(col) {
  if (!col) return '';
  if (col.hideBelow === 'sm') return 'hidden sm:table-cell';
  if (col.hideBelow === 'md') return 'hidden md:table-cell';
  if (col.hideBelow === 'lg') return 'hidden lg:table-cell';
  if (col.hideBelow === 'xl') return 'hidden xl:table-cell';
  if (col.hiddenOnMobile) return 'hidden md:table-cell';
  return '';
}

export default function DataTable({
  columns = [],
  data = [],
  keyField = "id",
  pageSize = 100,
  emptyMessage = "No records found.",
  onRowClick,
  selectable = false,
  selectedKeys = new Set(),
  onToggleSelect,
  onToggleSelectAll,
  stickyFirstColumn = false,
  totalRecords,
  page,
  onPageChange,
  sortBy,
  onSortChange,
  size = "sm"
}) {
  const isMedium = size === "md";
  const [internalPage, setInternalPage] = useState(1);
  const isServerPaginated = typeof totalRecords === 'number';
  const rawPage = isServerPaginated && typeof page === 'number' ? page : internalPage;

  const totalCount = isServerPaginated ? totalRecords : data.length;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const currentPage = Math.min(Math.max(1, rawPage), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const currentData = isServerPaginated ? data : data.slice(startIndex, startIndex + pageSize);

  // Keep internalPage clamped when filtering shrinks totalPages
  useEffect(() => {
    if (!isServerPaginated && internalPage > totalPages) {
      setInternalPage(1);
    }
  }, [isServerPaginated, internalPage, totalPages]);

  const handleSortClick = (col) => {
    if (!col?.sortKey || !onSortChange) return;
    if (col.sortKey === 'price') {
      onSortChange(sortBy === 'price_desc' ? 'price_asc' : 'price_desc');
    } else if (col.sortKey === 'title') {
      onSortChange(sortBy === 'title_asc' ? 'title_desc' : 'title_asc');
    } else if (col.sortKey === 'date') {
      onSortChange(sortBy === 'newest' ? 'oldest' : 'newest');
    }
  };

  const getSortIcon = (sortKey) => {
    if (sortKey === 'price') {
      if (sortBy === 'price_desc') return <ArrowDown className="size-3.5 text-[#0F766E]" />;
      if (sortBy === 'price_asc') return <ArrowUp className="size-3.5 text-[#0F766E]" />;
    } else if (sortKey === 'title') {
      if (sortBy === 'title_asc') return <ArrowUp className="size-3.5 text-[#0F766E]" />;
      if (sortBy === 'title_desc') return <ArrowDown className="size-3.5 text-[#0F766E]" />;
    } else if (sortKey === 'date') {
      if (sortBy === 'newest') return <ArrowDown className="size-3.5 text-[#0F766E]" />;
      if (sortBy === 'oldest') return <ArrowUp className="size-3.5 text-[#0F766E]" />;
    }
    return <ArrowUpDown className="size-3.5 text-slate-400" />;
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    if (isServerPaginated && onPageChange) {
      onPageChange(newPage);
    } else {
      setInternalPage(newPage);
    }
  };

  const isAllSelected = currentData.length > 0 && currentData.every(row => selectedKeys.has(row[keyField]));
  const isSomeSelected = currentData.some(row => selectedKeys.has(row[keyField])) && !isAllSelected;

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  };

  return (
    <div className="bg-white rounded-lg border border-[#E2E8F0] shadow-2xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto custom-scrollbar">
        <Table className="w-full text-left border-collapse">
          <TableHeader>
            <TableRow className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              {selectable && (
                <TableHead className={cn(
                  isMedium ? "w-12 px-4 py-4 text-center shrink-0" : "w-10 px-3 py-3.5 text-center shrink-0",
                  stickyFirstColumn && "sticky left-0 z-20 bg-[#F8FAFC]"
                )}>
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={el => { if (el) el.indeterminate = isSomeSelected; }}
                    onChange={() => onToggleSelectAll && onToggleSelectAll(currentData.map(r => r[keyField]))}
                    className={cn(
                      "rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E] cursor-pointer",
                      isMedium ? "size-4.5" : "w-4 h-4"
                    )}
                  />
                </TableHead>
              )}
              {columns.map((col, idx) => (
                <TableHead
                  key={idx}
                  className={cn(
                    isMedium ? "px-4 py-4 text-xs font-semibold text-[#1E293B]" : "px-3 py-3.5 text-xs font-semibold text-[#1E293B]",
                    stickyFirstColumn && idx === 0 && cn(
                      selectable ? (isMedium ? "sticky left-12 z-20 bg-[#F8FAFC]" : "sticky left-10 z-20 bg-[#F8FAFC]") : "sticky left-0 z-20 bg-[#F8FAFC]",
                      "shadow-[1px_0_0_#E2E8F0]"
                    ),
                    getResponsiveColumnClass(col),
                    col.className
                  )}
                >
                  {col.sortKey && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => handleSortClick(col)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E293B] hover:text-[#0F766E] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20 cursor-pointer"
                    >
                      <span>{col.header}</span>
                      {getSortIcon(col.sortKey)}
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className={cn("divide-y divide-[#E2E8F0]", isMedium ? "text-sm" : "text-xs")}>
            {currentData.length > 0 ? (
              currentData.map((row, rowIdx) => {
                const rowKey = row[keyField] || rowIdx;
                const isSelected = selectedKeys.has(rowKey);

                return (
                  <TableRow
                    key={rowKey}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={cn(
                      "group transition-colors",
                      isSelected ? "bg-[#0F766E]/5" : "hover:bg-[#F8FAFC]/80",
                      onRowClick && "cursor-pointer"
                    )}
                  >
                    {selectable && (
                      <TableCell 
                        className={cn(
                          isMedium ? "w-12 px-4 py-4 text-center shrink-0" : "w-10 px-3 py-3.5 text-center shrink-0",
                          stickyFirstColumn && cn(
                            "sticky left-0 z-10",
                            isSelected ? "bg-[#F3F8F8]" : "bg-white group-hover:bg-[#F8FAFC]"
                          )
                        )}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect && onToggleSelect(rowKey)}
                          className={cn(
                            "rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E] cursor-pointer",
                            isMedium ? "size-4.5" : "w-4 h-4"
                          )}
                        />
                      </TableCell>
                    )}
                    {columns.map((col, colIdx) => (
                      <TableCell
                        key={colIdx}
                        className={cn(
                          isMedium ? "px-4 py-4 text-[#1E293B] align-middle" : "px-3 py-3.5 text-[#1E293B] align-middle",
                          stickyFirstColumn && colIdx === 0 && cn(
                            selectable ? (isMedium ? "sticky left-12 z-10" : "sticky left-10 z-10") : "sticky left-0 z-10",
                            "shadow-[1px_0_0_#E2E8F0]",
                            isSelected ? "bg-[#F3F8F8]" : "bg-white group-hover:bg-[#F8FAFC]"
                          ),
                          getResponsiveColumnClass(col),
                          col.className
                        )}
                      >
                        {col.render ? col.render(row) : row[col.accessor]}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-6 py-12 text-center text-slate-400"
                >
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <Inbox className={cn("text-slate-300 stroke-[1.5]", isMedium ? "size-10" : "w-8 h-8")} />
                    <p className={cn("font-medium", isMedium ? "text-sm" : "text-xs")}>{emptyMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Numbered Pagination Controls */}
      <div className={cn(
        "border-t border-[#E2E8F0] bg-white flex flex-wrap items-center justify-between gap-2 text-[#64748B]",
        isMedium ? "px-4 py-4 text-sm" : "px-4 py-3 text-xs"
      )}>
        <div className="tabular-nums">
          Showing <span className="font-semibold text-[#1E293B]">{totalCount > 0 ? startIndex + 1 : 0}</span> to{" "}
          <span className="font-semibold text-[#1E293B]">
            {Math.min(startIndex + (isServerPaginated ? data.length : pageSize), totalCount)}
          </span>{" "}
          of <span className="font-semibold text-[#1E293B]">{totalCount}</span> results
        </div>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className={cn(
                "rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-slate-600 cursor-pointer focus-visible:outline-none focus-visible:border-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E]/20",
                isMedium ? "min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 size-10" : "min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 size-9"
              )}
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronLeft className={isMedium ? "size-5" : "size-4"} />
            </button>

            {getPageNumbers().map((num, i) =>
              num === '...' ? (
                <span key={`dots-${i}`} className={cn("flex items-center justify-center text-slate-400", isMedium ? "size-10" : "size-9")}>
                  ...
                </span>
              ) : (
                <button
                  type="button"
                  key={`page-${num}`}
                  onClick={() => handlePageChange(num)}
                  className={cn(
                    "rounded-lg font-medium tabular-nums flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20",
                    isMedium ? "min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 size-10 text-sm" : "min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 size-9 text-xs",
                    currentPage === num
                      ? "bg-[#0F766E] text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  )}
                  aria-label={`Page ${num}`}
                >
                  {num}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={cn(
                "rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center text-slate-600 cursor-pointer focus-visible:outline-none focus-visible:border-[#0F766E] focus-visible:ring-2 focus-visible:ring-[#0F766E]/20",
                isMedium ? "min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 size-10" : "min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 size-9"
              )}
              title="Next page"
              aria-label="Next page"
            >
              <ChevronRight className={isMedium ? "size-5" : "size-4"} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
