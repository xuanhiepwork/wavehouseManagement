import { useRef, useState } from 'react';
import { parseEvaluationReport, type EvaluationReport } from './evaluation-report';
const fmt = (n: number | null, percent = false) => n === null ? '—' : (n * (percent ? 100 : 1)).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + (percent ? '%' : '');
export default function EvaluationReportPanel() {
    const [report, setReport] = useState<EvaluationReport | null>(null);
    const [error, setError] = useState('');
    const [page, setPage] = useState(0);
    const request = useRef(0);
    async function load(file: File | undefined) {
        const id = ++request.current;
        setReport(null); setError(''); setPage(0);
        if (!file) return;
        try {
            if (file.size > 10 * 1024 * 1024) throw new Error('FILE_TOO_LARGE');
            const value = parseEvaluationReport(JSON.parse(await file.text()));
            if (request.current === id) setReport(value);
        } catch { if (request.current === id) setError('Báo cáo không hợp lệ hoặc vượt 10 MB. Chọn cycle-report.json từ R5.5-A.'); }
    }
    return <div className="wh-ai4-card">
        <h3>Đánh giá mô hình AI ngoại tuyến</h3>
        <p className="wh-ai4-muted">Đọc báo cáo JSON trên máy này. Không tải lên máy chủ, không xác minh chữ ký, không kích hoạt mô hình. Nhu cầu lý thuyết không phải tiêu hao vật lý.</p>
        <label>Chọn cycle-report.json <input type="file" accept=".json,application/json" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <button type="button" onClick={() => { ++request.current; setReport(null); setError(''); setPage(0); }}>Xóa báo cáo khỏi màn hình</button>
        {error && <p role="alert" className="wh-ai4-alert">{error}</p>}
        {report && <>
            <p role="status"><strong>{report.kind === 'SYNTHETIC_DEMO_ONLY' ? 'DỮ LIỆU TỔNG HỢP — DEMO' : 'AI1 do người dùng cung cấp — chưa xác thực nguồn'}</strong></p>
            <p>Ứng viên: {report.candidates} · Chuỗi cũ: {report.oldSeries} · Holdout: {report.holdout ?? 'Không đủ dữ liệu'}</p>
            <p>Phản hồi: {report.feedback} · Dòng nhập tay bị loại: {report.excluded} · Nhãn lý thuyết liên kết: {report.linked}</p>
            <p>Khuyến nghị trong file: {report.recommendation}. Không phải phê duyệt triển khai.</p>
            <div className="wh-ai4-scroll"><table className="wh-ai4-table"><thead><tr><th>Chuỗi</th><th>Train / test</th><th>MAE cũ / mới</th><th>RMSE cũ / mới</th><th>WAPE cũ / mới</th><th>Phiên bản / kết quả</th></tr></thead><tbody>{report.rows.slice(page * 20, page * 20 + 20).map(r => <tr key={r.series}><td>{r.series}</td><td>{r.trainCount} / {r.testCount}</td><td>{fmt(r.old?.mae ?? null)} / {fmt(r.candidate?.mae ?? null)}</td><td>{fmt(r.old?.rmse ?? null)} / {fmt(r.candidate?.rmse ?? null)}</td><td>{fmt(r.old?.wape ?? null,true)} / {fmt(r.candidate?.wape ?? null,true)}</td><td>{r.oldVersion ?? '—'} / {r.candidateVersion ?? '—'}<small>{r.decision}</small></td></tr>)}</tbody></table></div>
            <p><button type="button" disabled={page===0} onClick={() => setPage(p=>p-1)}>Trước</button> {report.rows.length ? page+1 : 0} / {Math.ceil(report.rows.length/20)} <button type="button" disabled={(page+1)*20>=report.rows.length} onClick={()=>setPage(p=>p+1)}>Sau</button></p>
        </>}
    </div>;
}
