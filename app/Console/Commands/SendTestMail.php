<?php

namespace App\Console\Commands;

use App\Notifications\ClinicMail;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Notification;

/** Sends one sample booking email straight away, to check the mail settings and the branded layout. */
class SendTestMail extends Command
{
    protected $signature = 'clinic:mail-test {email : Where to send the sample}';

    protected $description = 'Send a sample booking email now, to check the mail settings and the layout';

    public function handle(): int
    {
        $email = (string) $this->argument('email');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error("{$email} is not an email address.");

            return self::FAILURE;
        }

        // Sent now, not after a response: a wrong mail setting shows here as an error.
        Notification::route('mail', $email)->notifyNow(new ClinicMail(
            'Your booking is confirmed',
            ['This is a sample of the booking email your clients receive. Nothing was booked.'],
            'Visit our website',
            url('/'),
            'Hello,',
            [
                'Treatment' => 'Hydrafacial',
                'When' => now()->addDays(2)->setTime(10, 0)->format('l j F Y, g:i A'),
                'Where' => (string) config('clinic.contact.address'),
                'Reference' => 'PT-SAMPLE',
            ],
            ['To change or cancel, call or text us on '.config('clinic.contact.phone').'.'],
        ));

        $this->info("Sent to {$email} with the \"".config('mail.default').'" mailer, from '.config('mail.from.address').'.');

        return self::SUCCESS;
    }
}
