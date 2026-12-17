import { isValidTutorFee, MIN_TUTOR_FEE, PROPOSED_TUTOR_FEE_ERROR } from '../../utils/tutorProfile';

export function TutorProposedFeeField({ id, value, onChange }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const valid = isValidTutorFee(Number(value));
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-[#0F241D]">Học phí đề xuất (đ/buổi)</label>
      <input id={id} type="number" inputMode="numeric" min={MIN_TUTOR_FEE} step={1} required
        value={value} onChange={(event) => onChange(event.target.value)}
        aria-invalid={!valid} aria-describedby={id + '-help'}
        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D8DFDC] bg-white px-3 tabular-nums aria-[invalid=true]:border-[#C22E2E]" />
      <p id={id + '-help'} aria-live="polite" className={valid ? 'mt-1 text-sm text-[#51605A]' : 'mt-1 text-sm font-semibold text-[#C22E2E]'}>
        {valid ? 'Tối thiểu 50.000 đ/buổi.' : PROPOSED_TUTOR_FEE_ERROR}
      </p>
    </div>
  );
}
