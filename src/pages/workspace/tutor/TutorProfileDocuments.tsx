import { parseStudentCardText } from '../../../utils/ocrFields';
import { useState, type ChangeEvent } from 'react';
import type { TutorDocument } from '../../../types/tikteach';
import { useTikTeach } from '../../../store/TikTeachContext';

const documentTypes = ['Bằng cấp', 'Chứng chỉ', 'Thẻ sinh viên', 'Bảng điểm', 'Khác'] as const;

function readAttachment(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject();
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function TutorProfileDocuments({ documents }: { documents: TutorDocument[] }) {
  const { state, uploadTutorDocument } = useTikTeach();
  const maxUploadMb = state.config.maxUploadMb || 5;
  const [docType, setDocType] = useState<TutorDocument['docType']>('Bằng cấp');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [studentCard, setStudentCard] = useState<ReturnType<typeof parseStudentCardText>>(null);
  const canScan = docType === 'Thẻ sinh viên' && file && /\.(jpe?g|png|webp)$/i.test(file.name);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const limitReached = documents.length >= 10;

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    setError('');
    setNotice('');
    setFile(null);
    setStudentCard(null);
    if (!selected) return;
    if (selected.size > maxUploadMb * 1048576 || selected.size === 0) {
      setError(`Chọn tệp có dung lượng lớn hơn 0 và tối đa ${maxUploadMb} MB.`);
      event.target.value = '';
      return;
    }
    setFile(selected);
    if (!title.trim()) setTitle(selected.name.replace(/\.[^.]+$/, '').slice(0, 160));
  };

  const scanStudentCard = async () => {
    if (!canScan || !file || scanning || uploading) return;
    setStudentCard(null);
    setError('');
    setScanning(true);
    try {
      const { readImageText } = await import('../../../utils/browserOcr');
      const result = parseStudentCardText(await readImageText(file));
      if (!result || !Object.values(result).some(Boolean)) {
        setError('Chưa đọc được thông tin thẻ sinh viên. Kiểm tra loại giấy tờ và độ rõ của ảnh, hoặc nhập tên giấy tờ rồi tải lên.');
        return;
      }
      setStudentCard(result);
      if (title === file.name.replace(/\.[^.]+$/, '').slice(0, 160) || !title.trim()) {
        setTitle(['Thẻ sinh viên', result.school || result.fullName].filter(Boolean).join(' · ').slice(0, 160));
      }
    } catch {
      setError('Chưa quét được ảnh trên thiết bị này. Em vẫn có thể tải giấy tờ để quản trị viên xem.');
    } finally {
      setScanning(false);
    }
  };

  const upload = async () => {
    if (!file || !title.trim() || uploading || scanning || limitReached) return;
    setUploading(true);
    setError('');
    setNotice('');
    try {
      const result = await uploadTutorDocument({
        docType, title: title.trim(), fileName: file.name, dataUrl: await readAttachment(file),
      });
      if (!result.ok) {
        setError(result.error || 'Chưa tải được giấy tờ. Vui lòng thử lại.');
        return;
      }
      setNotice('Đã tải giấy tờ lên hồ sơ.');
      setFile(null);
      setTitle('');
      setFileInputKey((key) => key + 1);
      setStudentCard(null);
    } catch {
      setError('Không thể đọc hoặc tải tệp. Vui lòng chọn lại tệp và thử lại.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <fieldset id="tp-documents" tabIndex={-1} className="space-y-3 rounded-lg border border-[#D8DFDC] p-4 focus-visible:outline-2 focus-visible:outline-[#235699]">
      <legend className="px-1 text-[14px] font-semibold">Bằng cấp, chứng chỉ hoặc thẻ sinh viên</legend>
      <p id="tp-document-hint" className="text-sm text-[#51605A]">
        Chọn giấy tờ và bấm Tải giấy tờ lên để lưu. Hỗ trợ PDF, JPG, PNG và WEBP, tối đa {maxUploadMb} MB mỗi tệp.
      </p>
      {documents.length > 0 && (
        <ul className="space-y-1 text-sm" aria-label="Giấy tờ đã tải">
          {documents.map((document) => (
            <li key={document.id}>
              <a href={`/api/files/${encodeURIComponent(document.id)}`} target="_blank" rel="noreferrer" className="font-semibold text-[#1B5E4A] underline">
                {document.title}
              </a>
              <span className="ml-2 text-[#51605A]">{document.docType}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">
          Loại giấy tờ
          <select disabled={uploading || scanning || limitReached} value={docType} onChange={(event) => {
            setDocType(event.target.value as TutorDocument['docType']);
            setStudentCard(null);
            setError('');
          }}
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] px-3">
            {documentTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Tên giấy tờ
          <input disabled={uploading || scanning || limitReached} value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)}
            className="min-h-[44px] rounded-lg border border-[#D8DFDC] px-3" />
        </label>
      </div>
      <input key={fileInputKey} type="file" aria-label="Chọn tệp giấy tờ" aria-describedby="tp-document-hint"
        accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={uploading || scanning || limitReached} onChange={chooseFile}
        className="block w-full text-sm file:mr-2 file:rounded-md file:border file:border-[#D8DFDC] file:bg-white file:px-3 file:py-2 file:font-semibold" />
      {docType === 'Thẻ sinh viên' && (
        <div className="space-y-2">
          <button type="button" onClick={() => void scanStudentCard()}
            disabled={!canScan || scanning || uploading || limitReached}
            className="min-h-[44px] rounded-lg bg-[#0F241D] px-4 text-sm font-semibold text-white disabled:opacity-50">
            {scanning ? 'Đang quét thẻ sinh viên…' : 'Quét thẻ sinh viên'}
          </button>
          {studentCard && (
            <dl aria-live="polite" className="grid gap-2 rounded-lg border border-[#D8DFDC] p-3 text-sm sm:grid-cols-3">
              <div><dt className="font-semibold">Họ và tên</dt><dd>{studentCard.fullName || 'Không đọc được'}</dd></div>
              <div><dt className="font-semibold">Mã sinh viên</dt><dd>{studentCard.studentId || 'Không đọc được'}</dd></div>
              <div><dt className="font-semibold">Trường</dt><dd>{studentCard.school || 'Không đọc được'}</dd></div>
            </dl>
          )}
          <p className="text-sm text-[#51605A]">Dùng ảnh JPG, PNG hoặc WEBP để quét. Kết quả xem trước, ảnh gốc được quản trị viên kiểm tra sau khi em tải lên.</p>
        </div>
      )}
      <button type="button" onClick={() => void upload()} disabled={!file || !title.trim() || uploading || scanning || limitReached}
        className="min-h-[44px] rounded-lg border border-[#1B5E4A] px-4 text-sm font-semibold text-[#1B5E4A] hover:bg-[#E8F2EE] disabled:opacity-50">
        {uploading ? 'Đang tải giấy tờ…' : 'Tải giấy tờ lên'}
      </button>
      {limitReached && <p className="text-sm">Hồ sơ đã có tối đa 10 tệp giấy tờ.</p>}
      {error && <p role="alert" className="text-sm text-[#C22E2E]">{error}</p>}
      {notice && <p role="status" className="text-sm text-[#1B5E4A]">{notice}</p>}
    </fieldset>
  );
}
