import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useTikTeach } from '../store/TikTeachContext';
import { formatVnd } from '../utils/format';
import { HANOI_GEO_POINTS } from '../utils/hanoiMap';

interface TuitionAnalyticsChartsProps {
  onSelectSubject?: (subject: string) => void;
  onSelectDistrict?: (district: string) => void;
  defaultScope?: 'both' | 'classes' | 'tutors';
  compact?: boolean;
}

type MetricScope = 'both' | 'classes' | 'tutors';

interface SubjectChartRow {
  name: string;
  avgClassFee: number;
  avgTutorFee: number;
  classCount: number;
  tutorCount: number;
}

interface DistrictChartRow {
  name: string;
  avgClassFee: number;
  avgTutorFee: number;
  benchmarkFee: number;
  classCount: number;
  tutorCount: number;
  hasLiveData: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: SubjectChartRow & DistrictChartRow;
  }>;
  label?: string;
  kind: 'subject' | 'district';
}

const TuitionTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, kind }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-[#D8DFDC] bg-white px-3.5 py-3 text-[13px] shadow-md">
      <p className="font-display font-bold text-[#0F241D]">
        {kind === 'district' ? `Quận ${label}` : `Môn ${label}`}
      </p>
      <div className="mt-2 space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[#51605A]">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: entry.color || '#1B5E4A' }}
                aria-hidden="true"
              />
              <span>{entry.name}:</span>
            </span>
            <span className="font-mono-tabular font-bold text-[#0F241D]">
              {entry.value && entry.value > 0 ? `${formatVnd(entry.value)}/buổi` : 'Chưa có lớp'}
            </span>
          </div>
        ))}
      </div>
      {row && (
        <p className="mt-2 border-t border-[#ECEFED] pt-1.5 font-mono-tabular text-[12px] text-[#51605A]">
          {row.classCount} lớp mở · {row.tutorCount} gia sư
        </p>
      )}
    </div>
  );
};

function formatKAxis(val: number): string {
  if (!val) return '0';
  return `${Math.round(val / 1000)}k`;
}

export const TuitionAnalyticsCharts: React.FC<TuitionAnalyticsChartsProps> = ({
  onSelectSubject,
  onSelectDistrict,
  defaultScope = 'both',
  compact = false,
}) => {
  const { state } = useTikTeach();
  const [scope, setScope] = useState<MetricScope>(defaultScope);
  const [selectedSubjectForDistrict, setSelectedSubjectForDistrict] = useState<string>('Tất cả');
  const [viewMode, setViewMode] = useState<'charts' | 'table'>('charts');

  const activeClasses = useMemo(
    () => state.classes.filter((c) => c.status !== 'Đã hủy'),
    [state.classes]
  );

  const allSubjects = useMemo(() => {
    const set = new Set<string>();
    activeClasses.forEach((c) => set.add(c.subject));
    state.tutors.forEach((t) => t.subjects.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [activeClasses, state.tutors]);

  const subjectData = useMemo<SubjectChartRow[]>(() => {
    return allSubjects
      .map((subj) => {
        const clsList = activeClasses.filter((c) => c.subject === subj);
        const tutList = state.tutors.filter((t) => t.subjects.includes(subj));
        const avgClassFee = clsList.length
          ? Math.round(clsList.reduce((acc, c) => acc + c.feePerSession, 0) / clsList.length)
          : 0;
        const avgTutorFee = tutList.length
          ? Math.round(tutList.reduce((acc, t) => acc + t.expectedFee, 0) / tutList.length)
          : 0;
        return {
          name: subj,
          avgClassFee,
          avgTutorFee,
          classCount: clsList.length,
          tutorCount: tutList.length,
        };
      })
      .sort((a, b) => Math.max(b.avgClassFee, b.avgTutorFee) - Math.max(a.avgClassFee, a.avgTutorFee));
  }, [allSubjects, activeClasses, state.tutors]);

  const districtData = useMemo<DistrictChartRow[]>(() => {
    return HANOI_GEO_POINTS.map((pt) => {
      const clsList = activeClasses.filter(
        (c) =>
          c.district === pt.id &&
          (selectedSubjectForDistrict === 'Tất cả' || c.subject === selectedSubjectForDistrict)
      );
      const tutList = state.tutors.filter(
        (t) =>
          (t.districts.includes(pt.id) || t.homeDistrict === pt.id) &&
          (selectedSubjectForDistrict === 'Tất cả' || t.subjects.includes(selectedSubjectForDistrict))
      );
      const liveClassAvg = clsList.length
        ? Math.round(clsList.reduce((acc, c) => acc + c.feePerSession, 0) / clsList.length)
        : 0;
      const liveTutorAvg = tutList.length
        ? Math.round(tutList.reduce((acc, t) => acc + t.expectedFee, 0) / tutList.length)
        : 0;

      return {
        name: pt.id,
        avgClassFee: liveClassAvg || (selectedSubjectForDistrict === 'Tất cả' ? pt.avgFee : 0),
        avgTutorFee: liveTutorAvg,
        benchmarkFee: pt.avgFee,
        classCount: clsList.length,
        tutorCount: tutList.length,
        hasLiveData: clsList.length > 0 || tutList.length > 0,
      };
    });
  }, [activeClasses, state.tutors, selectedSubjectForDistrict]);

  const summaryStats = useMemo(() => {
    const overallClassAvg = activeClasses.length
      ? Math.round(activeClasses.reduce((s, c) => s + c.feePerSession, 0) / activeClasses.length)
      : 0;
    const overallTutorAvg = state.tutors.length
      ? Math.round(state.tutors.reduce((s, t) => s + t.expectedFee, 0) / state.tutors.length)
      : 0;
    const topSubject = subjectData[0];
    const topDistrict = [...districtData].sort((a, b) => b.avgClassFee - a.avgClassFee)[0];
    return { overallClassAvg, overallTutorAvg, topSubject, topDistrict };
  }, [activeClasses, state.tutors, subjectData, districtData]);

  return (
    <section
      aria-label="Biểu đồ thống kê mức học phí trung bình theo môn học và khu vực"
      className="rounded-xl border border-[#D8DFDC] bg-white p-5 shadow-[var(--shadow-surface)] sm:p-6"
    >
      {/* Header & Interactive Controls */}
      <div className="flex flex-col gap-4 border-b border-[#D8DFDC] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-2.5">
          <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-[#C84B28]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-[21px] font-bold leading-snug text-[#0F241D]">
              Thống kê mức học phí trung bình theo môn học và khu vực
            </h2>
            <p className="mt-0.5 text-[14px] text-[#51605A]">
              Tổng hợp theo lớp đang mở ({activeClasses.length} lớp) và đề xuất của gia sư ({state.tutors.length} hồ sơ)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-1" role="group" aria-label="Nguồn dữ liệu biểu đồ">
            {(
              [
                { id: 'both', label: 'So sánh 2 nguồn' },
                { id: 'classes', label: 'Theo lớp học' },
                { id: 'tutors', label: 'Theo gia sư' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`tt-press whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-semibold ${
                  scope === opt.id
                    ? 'bg-[#0F241D] text-white'
                    : 'text-[#51605A] hover:text-[#0F241D]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] p-1" role="group" aria-label="Chế độ hiển thị">
            <button
              type="button"
              onClick={() => setViewMode('charts')}
              className={`tt-press whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-semibold ${
                viewMode === 'charts' ? 'bg-white text-[#0F241D] shadow-xs' : 'text-[#51605A]'
              }`}
            >
              Biểu đồ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`tt-press whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-semibold ${
                viewMode === 'table' ? 'bg-white text-[#0F241D] shadow-xs' : 'text-[#51605A]'
              }`}
            >
              Bảng số liệu
            </button>
          </div>
        </div>
      </div>

      {/* Quick KPI Summary Strip */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3">
          <p className="text-[12px] font-semibold text-[#51605A]">TB học phí lớp mở</p>
          <p className="mt-1 font-mono-tabular text-[20px] font-bold text-[#1B5E4A]">
            {formatVnd(summaryStats.overallClassAvg)}/buổi
          </p>
        </div>
        <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3">
          <p className="text-[12px] font-semibold text-[#51605A]">TB đề xuất gia sư</p>
          <p className="mt-1 font-mono-tabular text-[20px] font-bold text-[#C84B28]">
            {formatVnd(summaryStats.overallTutorAvg)}/buổi
          </p>
        </div>
        <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3">
          <p className="text-[12px] font-semibold text-[#51605A]">Môn có mức phí cao nhất</p>
          <p className="mt-1 font-mono-tabular text-[16px] font-bold text-[#0F241D]">
            {summaryStats.topSubject ? `${summaryStats.topSubject.name} · ${formatVnd(Math.max(summaryStats.topSubject.avgClassFee, summaryStats.topSubject.avgTutorFee))}` : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-[#D8DFDC] bg-[#F6F8F7] px-4 py-3">
          <p className="text-[12px] font-semibold text-[#51605A]">Khu vực mức phí cao nhất</p>
          <p className="mt-1 font-mono-tabular text-[16px] font-bold text-[#0F241D]">
            {summaryStats.topDistrict ? `${summaryStats.topDistrict.name} · ${formatVnd(summaryStats.topDistrict.avgClassFee)}` : '—'}
          </p>
        </div>
      </div>

      {viewMode === 'charts' ? (
        <div className={`mt-6 grid gap-6 ${compact ? 'lg:grid-cols-2' : 'xl:grid-cols-2'}`}>
          {/* Chart 1: Average Tuition by Subject */}
          <div className="min-w-0 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]/60 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[17px] font-bold text-[#0F241D]">
                  Học phí trung bình theo Môn học
                </h3>
                {onSelectSubject && (
                  <p className="text-[12px] text-[#51605A]">Nhấn vào cột môn để lọc nhanh danh sách</p>
                )}
              </div>
              <span className="font-mono-tabular text-[12px] font-semibold text-[#51605A]">
                Đơn vị: VNĐ/buổi
              </span>
            </div>

            <div className="h-[300px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={subjectData}
                  margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
                  onClick={(stateInfo) => {
                    if (onSelectSubject && stateInfo && typeof stateInfo.activeLabel === 'string') {
                      onSelectSubject(stateInfo.activeLabel);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8DFDC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#0F241D', fontSize: 12, fontWeight: 600 }}
                    axisLine={{ stroke: '#AEB9B4' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatKAxis}
                    tick={{ fill: '#51605A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip content={<TuitionTooltip kind="subject" />} cursor={{ fill: 'rgba(27, 94, 74, 0.08)' }} />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  {(scope === 'both' || scope === 'classes') && (
                    <Bar
                      dataKey="avgClassFee"
                      name="TB lớp mở"
                      fill="#1B5E4A"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={34}
                      className={onSelectSubject ? 'cursor-pointer' : undefined}
                    />
                  )}
                  {(scope === 'both' || scope === 'tutors') && (
                    <Bar
                      dataKey="avgTutorFee"
                      name="TB đề xuất gia sư"
                      fill="#C84B28"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={34}
                      className={onSelectSubject ? 'cursor-pointer' : undefined}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Average Tuition by District */}
          <div className="min-w-0 rounded-xl border border-[#D8DFDC] bg-[#F6F8F7]/60 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[17px] font-bold text-[#0F241D]">
                  Học phí trung bình theo Khu vực Hà Nội
                </h3>
                {onSelectDistrict && (
                  <p className="text-[12px] text-[#51605A]">Nhấn vào cột quận để lọc nhanh danh sách</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="chart-district-subj" className="text-[12px] font-semibold text-[#51605A]">
                  Môn:
                </label>
                <select
                  id="chart-district-subj"
                  value={selectedSubjectForDistrict}
                  onChange={(e) => setSelectedSubjectForDistrict(e.target.value)}
                  className="min-h-[34px] rounded-lg border border-[#D8DFDC] bg-white px-2.5 text-[12px] font-semibold text-[#0F241D]"
                >
                  <option value="Tất cả">Tất cả môn</option>
                  {allSubjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-[300px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={districtData}
                  margin={{ top: 12, right: 12, left: 0, bottom: 26 }}
                  onClick={(stateInfo) => {
                    if (onSelectDistrict && stateInfo && typeof stateInfo.activeLabel === 'string') {
                      onSelectDistrict(stateInfo.activeLabel);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8DFDC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={52}
                    tick={{ fill: '#0F241D', fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: '#AEB9B4' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatKAxis}
                    tick={{ fill: '#51605A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip content={<TuitionTooltip kind="district" />} cursor={{ fill: 'rgba(35, 86, 153, 0.08)' }} />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
                  {(scope === 'both' || scope === 'classes') && (
                    <Bar
                      dataKey="avgClassFee"
                      name="TB lớp / tham chiếu"
                      fill="#235699"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                      className={onSelectDistrict ? 'cursor-pointer' : undefined}
                    />
                  )}
                  {(scope === 'both' || scope === 'tutors') && (
                    <Bar
                      dataKey="avgTutorFee"
                      name="TB đề xuất gia sư"
                      fill="#C84B28"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                      className={onSelectDistrict ? 'cursor-pointer' : undefined}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        /* Accessible Tabular Equivalent */
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <th className="px-3.5 py-2.5 font-bold text-[#0F241D]">Môn học</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">TB lớp mở</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">TB gia sư</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">Quy mô</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {subjectData.map((row) => (
                  <tr key={row.name} className="hover:bg-[#F6F8F7]">
                    <td className="px-3.5 py-2.5 font-semibold text-[#0F241D]">{row.name}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#1B5E4A]">
                      {row.avgClassFee ? formatVnd(row.avgClassFee) : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#C84B28]">
                      {row.avgTutorFee ? formatVnd(row.avgTutorFee) : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular text-[#51605A]">
                      {row.classCount} lớp · {row.tutorCount} GS
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#D8DFDC]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="border-b border-[#D8DFDC] bg-[#ECEFED]">
                <tr>
                  <th className="px-3.5 py-2.5 font-bold text-[#0F241D]">Khu vực</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">TB lớp / chuẩn</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">TB gia sư</th>
                  <th className="px-3.5 py-2.5 text-right font-bold text-[#0F241D]">Quy mô</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8DFDC]">
                {districtData.map((row) => (
                  <tr key={row.name} className="hover:bg-[#F6F8F7]">
                    <td className="px-3.5 py-2.5 font-semibold text-[#0F241D]">{row.name}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#235699]">
                      {row.avgClassFee ? formatVnd(row.avgClassFee) : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#C84B28]">
                      {row.avgTutorFee ? formatVnd(row.avgTutorFee) : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono-tabular text-[#51605A]">
                      {row.classCount} lớp · {row.tutorCount} GS
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
