<?php

namespace App\Notifications;

use App\Models\Appointment;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Notification as Notifier;
use Throwable;

use function Illuminate\Support\defer;

/**
 * One clinic email in the branded layout (resources/views/mail/clinic.blade.php):
 * a heading, a few lines, an optional table of details and an optional button.
 * Sent after the response, so a slow or broken mail server never holds up (or
 * fails) the booking, sale or save that triggered it; a failure is logged.
 * Never put a password in one: access goes out as a set-password link.
 */
class ClinicMail extends Notification
{
    /**
     * @param  list<string>  $lines  before the details and the button
     * @param  array<string, string>  $details  label => value, shown as a table
     * @param  list<string>  $after  after the button
     */
    public function __construct(
        public readonly string $subject,
        public readonly array $lines,
        public readonly ?string $action = null,
        public readonly ?string $url = null,
        public readonly ?string $greeting = null,
        public readonly array $details = [],
        public readonly array $after = [],
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)->subject($this->subject)->greeting($this->greeting ?? 'Hello,');
        foreach ($this->lines as $line) {
            $mail->line($line);
        }
        if ($this->action && $this->url) {
            $mail->action($this->action, $this->url);
        }

        return $mail->salutation('Warm regards, '.config('clinic.name'))
            ->markdown('mail.clinic', [
                'heading' => $this->subject,
                'details' => $this->details,
                'after' => $this->after,
                // The inbox preview shows this, not the logo's alt text.
                'preheader' => $this->lines[0] ?? $this->subject,
            ]);
    }

    /**
     * @param  array<int, string>  $lines
     * @param  array<string, string>  $details
     * @param  array<int, string>  $after
     */
    public static function send(?string $email, string $subject, array $lines, ?string $action = null, ?string $url = null, ?string $name = null, array $details = [], array $after = []): void
    {
        if (blank($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return;
        }

        $mail = new self($subject, array_values($lines), $action, $url, filled($name) ? "Hello {$name}," : null, $details, array_values($after));
        // defer(): runs once after the response is sent, then is forgotten.
        defer(function () use ($email, $mail) {
            try {
                Notifier::route('mail', $email)->notifyNow($mail);
            } catch (Throwable $e) {
                report($e);
            }
        });
    }

    /** A booking email to the client: the visit as a table, and directions when the branch has a map link. */
    public static function booking(Appointment $a, string $subject, string $intro, ?string $action = null, ?string $url = null): void
    {
        $a->loadMissing(['lead', 'branch', 'treatment:id,name']);
        $branch = $a->branch;
        $map = filter_var($branch?->map_url, FILTER_VALIDATE_URL) ? $branch?->map_url : null;

        self::send(
            $a->lead?->email,
            $subject,
            [$intro],
            $action ?? ($map ? 'Get directions' : null),
            $url ?? $map,
            $a->lead?->first_name,
            array_filter([
                'Treatment' => $a->service_name ?? $a->treatment?->name ?? 'Consultation',
                'When' => $a->starts_at->format('l j F Y, g:i A'),
                'Where' => collect([$branch?->name, $branch?->address])->filter()->implode(', '),
                'Reference' => $a->reference,
            ]),
            $branch?->phone ? ["To change or cancel, call or text us on {$branch->phone}."] : [],
        );
    }
}
