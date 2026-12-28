import { useMemo, useState } from 'react';
import { formatMoney } from './dashboard.logic';
import { revenueColumnLayout, type RevenueBars } from './revenue-column.logic';
import './RevenueColumnChart.css';

const axisFormat = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });
const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

export default function RevenueColumnChart({ rows }: { rows: RevenueBars }) {
    const { columns, ticks, zeroY } = useMemo(() => revenueColumnLayout(rows), [rows]);
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const selected = columns.find(row => row.date === selectedDate)
        ?? columns.find(row => row.kind !== 'missing') ?? columns[0];
    const describe = (row: typeof columns[number]) => `${row.date}: ${row.kind === 'missing'
        ? 'Chưa có bản duyệt hoặc thiếu dữ liệu doanh thu' : formatMoney(row.netExpected)} · ${row.approvedReports} báo cáo đã duyệt`;
    if (!columns.length) return <p className="w6-empty">Chưa có dữ liệu theo ngày.</p>;
    return <div className="wh-revenue-columns">
        <div className="wh-revenue-columns-info">
            <span>Doanh thu (VNĐ)</span>
            <strong>{selected ? describe(selected) : 'Chọn một ngày để xem chi tiết.'}</strong>
        </div>
        <div className="wh-revenue-columns-scroll" tabIndex={0} aria-label="Cuộn ngang biểu đồ doanh thu theo ngày">
            <div className="wh-revenue-columns-frame" style={{ minWidth: Math.max(360, 100 + columns.length * 46) }}>
                <div className="wh-revenue-columns-axis" aria-hidden="true">
                    {ticks.map(tick => <span key={tick.value} style={{ top: `${tick.y}%` }} title={formatMoney(tick.value)}>{axisFormat.format(BigInt(tick.value))}</span>)}
                </div>
                <div className="wh-revenue-columns-plot" role="group" aria-label="Biểu đồ cột doanh thu kỳ vọng theo ngày"
                    style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
                    {ticks.map(tick => <div key={tick.value} aria-hidden="true" className={`wh-revenue-columns-line${tick.value === '0' ? ' is-zero' : ''}`} style={{ top: `${tick.y}%` }} />)}
                    {columns.map(row => <button key={row.date} type="button" className="wh-revenue-columns-day" title={describe(row)} aria-label={describe(row)}
                        aria-pressed={selected?.date === row.date} onMouseEnter={() => setSelectedDate(row.date)} onFocus={() => setSelectedDate(row.date)} onClick={() => setSelectedDate(row.date)}>
                        {row.kind === 'missing' ? <span aria-hidden="true" className="wh-revenue-columns-marker is-missing" style={{ top: `${zeroY}%` }}>—</span>
                            : row.kind === 'zero' ? <span aria-hidden="true" className="wh-revenue-columns-marker is-zero" style={{ top: `${zeroY}%` }} />
                            : <span aria-hidden="true" className={`wh-revenue-columns-bar is-${row.kind}`} style={{ top: `${row.top}%`, height: `${row.height}%` }} />}
                        <span className="wh-revenue-columns-date" aria-hidden="true">{shortDate(row.date)}</span>
                    </button>)}
                </div>
            </div>
        </div>
        <div className="wh-revenue-columns-legend">
            <span><i className="is-positive" /> Doanh thu dương</span>
            <span><i className="is-negative" /> Doanh thu âm</span>
            <span><i className="is-zero" /> Doanh thu bằng 0</span>
            <span>— Chưa có bản duyệt / thiếu dữ liệu</span>
        </div>
        <details className="wh-revenue-columns-details"><summary>Xem số liệu từng ngày</summary>
            <div className="w6-table-scroll"><table className="w6-table"><thead><tr><th>Ngày</th><th>Doanh thu kỳ vọng</th><th>Báo cáo đã duyệt</th></tr></thead>
                <tbody>{columns.map(row => <tr key={row.date}><td>{row.date}</td><td>{row.kind === 'missing' ? 'Chưa có bản duyệt / thiếu dữ liệu' : formatMoney(row.netExpected)}</td><td>{row.approvedReports}</td></tr>)}</tbody>
            </table></div>
        </details>
    </div>;
}
