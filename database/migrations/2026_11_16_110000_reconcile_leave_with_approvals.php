<?php

use App\Models\LeaveRequest;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Time off and Approvals are two views of one queue: every pending leave has
// exactly one pending approval, and nothing waits in Approvals for a leave
// that was already decided. Leave filed before the two were joined (or by a
// seeder) is brought into Approvals; nobody recorded who keyed it in, so it
// is asked for by the person on leave when they have a sign-in, else nobody.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('approvals', function (Blueprint $table) {
            $table->unsignedBigInteger('requested_by')->nullable()->change();
        });

        $this->reconcile();
    }

    /** Brings the two into line; safe to run again, it changes nothing the second time. */
    public function reconcile(): void
    {
        $leaves = DB::table('leave_requests')->get()->keyBy('id');
        $open = DB::table('approvals')->where('type', 'leave')->where('status', 'pending')->orderBy('id')->get();
        $kept = [];

        // An approval still waiting for a leave that is gone, already decided,
        // or already asked about is closed to match.
        foreach ($open as $approval) {
            $leave = $leaves->get($approval->subject_id);
            $close = match (true) {
                $leave === null => ['rejected', null, null, 'Closed: the leave request no longer exists.'],
                $leave->status !== 'pending' => [
                    $leave->status === 'approved' ? 'approved' : 'rejected',
                    $leave->reviewed_by,
                    $leave->reviewed_at,
                    'Matched to Time off: leave '.$leave->status.'.',
                ],
                isset($kept[$leave->id]) => ['rejected', null, null, 'Closed: the same leave was already waiting as approval #'.$kept[$leave->id].'.'],
                default => null,
            };

            if ($close === null) {
                $kept[$leave->id] = $approval->id;

                continue;
            }

            DB::table('approvals')->where('id', $approval->id)->update([
                'status' => $close[0],
                'decided_by' => $close[1],
                'decided_at' => $close[2] ?? now(),
                'outcome' => $close[3],
                'updated_at' => now(),
            ]);
        }

        foreach ($leaves->where('status', 'pending') as $leave) {
            if (isset($kept[$leave->id])) {
                continue;
            }

            // Decided in Approvals but the leave never heard: the decision stands.
            $decided = DB::table('approvals')->where('type', 'leave')->where('subject_type', LeaveRequest::class)
                ->where('subject_id', $leave->id)->whereIn('status', ['approved', 'rejected'])->latest('decided_at')->first();
            if ($decided) {
                DB::table('leave_requests')->where('id', $leave->id)->update([
                    'status' => $decided->status === 'approved' ? 'approved' : 'declined',
                    'reviewed_by' => $decided->decided_by,
                    'reviewed_at' => $decided->decided_at,
                    'review_note' => $decided->decision_note,
                    'updated_at' => now(),
                ]);

                continue;
            }

            $employee = DB::table('employees')->where('id', $leave->employee_id)->first(['name', 'user_id']);
            DB::table('approvals')->insert([
                'organization_id' => $leave->organization_id,
                'type' => 'leave',
                'status' => 'pending',
                'subject_type' => LeaveRequest::class,
                'subject_id' => $leave->id,
                'summary' => sprintf('%s: %s, %s to %s (%s days)', $employee->name ?? 'Staff', LeaveRequest::TYPES[$leave->type] ?? $leave->type,
                    substr((string) $leave->from_date, 0, 10), substr((string) $leave->to_date, 0, 10), (string) (float) $leave->days),
                'requested_by' => $employee->user_id ?? null,
                'created_at' => $leave->created_at ?? now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Only the approvals made above have nobody behind them.
        DB::table('approvals')->whereNull('requested_by')->delete();

        Schema::table('approvals', function (Blueprint $table) {
            $table->unsignedBigInteger('requested_by')->nullable(false)->change();
        });
    }
};
