
function SubjectBlock({ schedule, examinationId }) {
  const color = getSubjectColor(schedule.subjectColor);
  const isCancelled =
    String(schedule.status || "").toLowerCase() === "cancelled";

  return (
    <div
      className="rounded-lg border p-2.5 text-left"
      style={{
        borderColor: `${color}45`,
        backgroundColor: `${color}12`,
      }}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />

        <div className="min-w-0 flex-1">
          <p className="break-words text-xs font-bold" style={{ color }}>
            {schedule.subjectName}
          </p>

          <p className="mt-1 text-[10px] font-medium text-slate-500">
            {schedule.subjectCode || "Subject"}
          </p>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-slate-600">
        <Clock size={11} />
        <span>
          {formatTime(schedule.startTime)} – {formatTime(schedule.endTime)}
        </span>
      </div>

      <div className="mt-2">
        <ScheduleStatus status={schedule.status} />
      </div>

      {isCancelled ? (
        <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-[10px] font-semibold text-slate-400">
          Marks unavailable
        </div>
      ) : (
        <Link
          href={`/admin/examinations/${encodeURIComponent(
            examinationId
          )}/marks/${encodeURIComponent(schedule.id)}`}
          className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-blue-700"
        >
          <ClipboardList size={13} />
          Enter Marks
        </Link>
      )}
    </div>
  );
}
