<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// The first lunch break recount (2026_11_16_100000, as deployed) read a clock
// out earlier than the clock in as a night shift and gave those days about 19
// hours and 11 hours of overtime each. They are forgotten clock outs: the next
// morning's punch taken as the night's end. Back to what the clock always gave
// them: no minutes, no break, no overtime, for HR to correct by hand.
return new class extends Migration
{
    public function up(): void
    {
        DB::table('attendances')
            ->whereNotNull('time_in')
            ->whereNotNull('time_out')
            ->whereColumn('time_out', '<', 'time_in')
            ->update(['minutes' => 0, 'break_minutes' => 0, 'overtime_minutes' => 0]);
    }

    public function down(): void
    {
        // Nothing to give back: the figures this replaced were wrong.
    }
};
